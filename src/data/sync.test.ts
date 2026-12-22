// File: sync.test.ts
// Tests for the sync logic, using a fake cloud that lives in memory.
// Each test pretends to be one device talking to that shared cloud.

import { beforeEach, describe, expect, it } from "vitest";
import { db, type Idea, type SyncedRecord, type SyncedTableName } from "./db.ts";
import { createIdea, updateIdea } from "./ideas.ts";
import { syncOnce, type RemoteStore } from "./sync.ts";

// A fake cloud: a map of records per table. Like the real one, it stamps a
// syncedAt time on every record it receives, and pull() filters by it.
class FakeRemote implements RemoteStore {
  // One map of rows per table, like separate tables in the real database.
  tables = new Map<SyncedTableName, Map<string, SyncedRecord & { syncedAt: string }>>();
  private clock = 0;

  // The "ideas" table, which most tests look at.
  get rows() {
    return this.table("ideas");
  }

  table(name: SyncedTableName) {
    if (!this.tables.has(name)) this.tables.set(name, new Map());
    return this.tables.get(name)!;
  }

  async push(table: SyncedTableName, records: SyncedRecord[]) {
    for (const record of records) {
      this.clock += 1;
      this.table(table).set(record.id, { ...record, syncedAt: String(this.clock).padStart(6, "0") });
    }
  }

  async pull(table: SyncedTableName, since: string | null) {
    const changed = [...this.table(table).values()].filter((row) => since === null || row.syncedAt > since);
    const latest = changed.reduce<string | null>((max, row) => (max === null || row.syncedAt > max ? row.syncedAt : max), since);
    // Strip syncedAt, which only exists in the cloud.
    return { records: changed.map(({ syncedAt: _syncedAt, ...record }) => record), latest };
  }
}

beforeEach(async () => {
  await Promise.all(db.tables.map((table) => table.clear()));
});

describe("syncing with the cloud", () => {
  it("sends new ideas and empties the outbox", async () => {
    const remote = new FakeRemote();
    const idea = await createIdea({ title: "The Last Ferry" });

    const result = await syncOnce(remote);

    expect(result.sent).toBe(1);
    expect(remote.rows.get(idea.id)).toMatchObject({ title: "The Last Ferry" });
    expect(await db.outbox.count()).toBe(0);
  });

  it("does nothing harmful when offline and keeps the outbox for later", async () => {
    const offline: RemoteStore = {
      push: () => Promise.reject(new Error("offline")),
      pull: () => Promise.reject(new Error("offline")),
    };
    await createIdea({ title: "Written on the train" });

    await expect(syncOnce(offline)).rejects.toThrow("offline");
    expect(await db.outbox.count()).toBe(1); // still waiting
    expect(await db.ideas.count()).toBe(1); // still saved on the device
  });

  it("receives ideas made on another device", async () => {
    const remote = new FakeRemote();
    const fromLaptop: Idea = {
      id: "laptop-idea",
      createdAt: "2026-12-20T10:00:00.000Z",
      updatedAt: "2026-12-20T10:00:00.000Z",
      deleted: 0,
      title: "Made on the laptop",
      logline: "",
      format: "feature_film",
      stage: "capture",
      theme: "",
      genre: "",
      centralQuestion: "",
      pinned: 0,
      archived: 0,
      templateId: "",
    };
    await remote.push("ideas", [fromLaptop]);

    const result = await syncOnce(remote);

    expect(result.received).toBe(1);
    expect(await db.ideas.get("laptop-idea")).toMatchObject({ title: "Made on the laptop" });
  });

  it("keeps the newer edit when both devices changed the same idea", async () => {
    const remote = new FakeRemote();
    const idea = await createIdea({ title: "Original" });
    await syncOnce(remote);

    // Another device saved an older edit to the cloud...
    await remote.push("ideas", [{ ...idea, title: "Older edit elsewhere", updatedAt: "2000-01-01T00:00:00.000Z" } as Idea]);
    // ...while this device has a newer one waiting.
    await updateIdea(idea.id, { title: "Newer edit here" });

    await syncOnce(remote);

    expect((await db.ideas.get(idea.id))?.title).toBe("Newer edit here");
    expect((remote.rows.get(idea.id) as unknown as Idea).title).toBe("Newer edit here");
  });

  it("only pulls changes since the last sync", async () => {
    const remote = new FakeRemote();
    await createIdea({ title: "One" });
    await syncOnce(remote);

    const second = await syncOnce(remote);

    expect(second).toEqual({ sent: 0, received: 0 });
  });
});

describe("cleaning up deleted records", () => {
  it("removes a deleted record from the device once the delete has synced", async () => {
    const remote = new FakeRemote();
    const idea = await createIdea({ title: "Cut this" });
    await syncOnce(remote);
    await updateIdea(idea.id, { deleted: 1 });

    expect(await db.ideas.get(idea.id)).toBeDefined(); // still here until it syncs
    await syncOnce(remote);

    expect(await db.ideas.get(idea.id)).toBeUndefined(); // gone from the device
    expect(remote.rows.get(idea.id)?.deleted).toBe(1); // the cloud keeps the marker for other devices
  });

  it("keeps a deleted record while its delete is still waiting to be sent", async () => {
    const offline: RemoteStore = {
      push: () => Promise.reject(new Error("offline")),
      pull: () => Promise.reject(new Error("offline")),
    };
    const idea = await createIdea({ title: "Cut offline" });
    await updateIdea(idea.id, { deleted: 1 });

    await expect(syncOnce(offline)).rejects.toThrow();

    expect((await db.ideas.get(idea.id))?.deleted).toBe(1);
  });

  it("removes this device's copy when another device deleted it", async () => {
    const remote = new FakeRemote();
    const idea = await createIdea({ title: "Shared" });
    await syncOnce(remote);

    // The laptop deletes it, later than our copy.
    await remote.push("ideas", [{ ...idea, deleted: 1, updatedAt: "2999-01-01T00:00:00.000Z" }]);
    await syncOnce(remote);

    expect(await db.ideas.get(idea.id)).toBeUndefined();
  });

  it("doesn't store deletion markers for records this device never had", async () => {
    const remote = new FakeRemote();
    await remote.push("ideas", [
      { id: "old", createdAt: "2026-01-01T00:00:00.000Z", updatedAt: "2026-01-01T00:00:00.000Z", deleted: 1 },
    ]);

    await syncOnce(remote);

    expect(await db.ideas.count()).toBe(0);
  });
});
