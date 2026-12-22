// File: records.test.ts
// Tests for the on-device database helpers. Run with `npm test`.

import { beforeEach, describe, expect, it } from "vitest";
import { db } from "./db.ts";
import { createIdea, deleteIdea, updateIdea } from "./ideas.ts";

// Start every test with empty tables.
beforeEach(async () => {
  await Promise.all(db.tables.map((table) => table.clear()));
});

describe("saving ideas on the device", () => {
  it("saves a new idea and queues it for sync", async () => {
    const idea = await createIdea({ title: "  The Last Ferry  " });

    expect(idea.title).toBe("The Last Ferry"); // spaces trimmed
    expect(await db.ideas.get(idea.id)).toMatchObject({ title: "The Last Ferry", deleted: 0 });
    const outbox = await db.outbox.toArray();
    expect(outbox).toHaveLength(1);
    expect(outbox[0]).toMatchObject({ table: "ideas", recordId: idea.id });
  });

  it("keeps one outbox entry per record however many times it changes", async () => {
    const idea = await createIdea({ title: "Draft" });
    await updateIdea(idea.id, { title: "Second draft" });
    await updateIdea(idea.id, { logline: "A pilot's last crossing." });

    expect(await db.outbox.count()).toBe(1);
    expect(await db.ideas.get(idea.id)).toMatchObject({ title: "Second draft", logline: "A pilot's last crossing." });
  });

  it("marks a deleted idea instead of removing it, so the delete can sync", async () => {
    const idea = await createIdea({ title: "Cut this" });
    await deleteIdea(idea.id);

    expect((await db.ideas.get(idea.id))?.deleted).toBe(1);
  });

  it("moves updatedAt forward on every change", async () => {
    const idea = await createIdea({ title: "Clock" });
    await new Promise((resolve) => setTimeout(resolve, 5));
    const changed = await updateIdea(idea.id, { title: "Clock 2" });

    expect(changed!.updatedAt > idea.updatedAt).toBe(true);
  });
});
