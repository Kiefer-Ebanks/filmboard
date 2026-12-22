// File: sync.ts
// Keeps the on-device database and the cloud copy in step.
//
// One sync run does two things:
//   1. PUSH: send every record waiting in the outbox to the cloud, then clear
//      those outbox entries.
//   2. PULL: ask the cloud for every record changed since our last sync
//      (by any device) and save them on this device, unless this device has a
//      newer edit of the same record.
//
// Deleting: a delete is first saved as deleted = 1 (a "deletion marker"), so
// it can travel to the cloud and your other devices like any other change.
// Once the marker has been sent, this device removes the row for good
// (purgeSynced below). When a marker arrives from the cloud, the row is removed
// here too. The cloud keeps its markers for 30 days, so a device that was
// offline still hears about the delete, then a daily job removes them (see the
// purge migration in supabase/migrations/).
//
// Conflicts: if the same record was changed on two devices while both were
// offline, the one with the later updatedAt wins ("last write wins"). For one
// writer using a phone and a laptop that is rare; later phases keep a snapshot
// of the losing version for scripts and drafts so no writing is lost.
//
// This file doesn't know which cloud service is used. It talks to a
// RemoteStore (below), so the backend can be swapped without touching it.

import { db, SYNCED_TABLES, syncedTable, type SyncedRecord, type SyncedTableName } from "./db.ts";

// What sync needs from the cloud. The real one talks to the backend;
// tests use a fake in-memory one.
export interface RemoteStore {
  // Save these records in the cloud (insert new ones, overwrite existing ones).
  push(table: SyncedTableName, records: SyncedRecord[]): Promise<void>;
  // Return the records in this table changed after `since` (ISO time), or all
  // of them when since is null. The cloud sets each record's "syncedAt" time
  // when it receives it, so this catches every device's changes.
  pull(table: SyncedTableName, since: string | null): Promise<{ records: SyncedRecord[]; latest: string | null }>;
}

// The name under which we remember the last pull time, per table, in db.meta.
function lastPullKey(table: SyncedTableName) {
  return `lastPull:${table}`;
}

// Step 1: send the outbox.
async function pushOutbox(remote: RemoteStore): Promise<number> {
  const entries = await db.outbox.orderBy("seq").toArray();
  let sent = 0;

  for (const table of SYNCED_TABLES) {
    const forTable = entries.filter((entry) => entry.table === table);
    if (forTable.length === 0) continue;

    // Look up the latest saved version of each changed record.
    const records = (await syncedTable(table).bulkGet(forTable.map((entry) => entry.recordId))).filter(
      (record): record is SyncedRecord => record !== undefined,
    );

    await remote.push(table, records);

    // Only clear the entries we just sent. If you edited a record again while
    // the push was in flight, its updatedAt is newer than what we sent, so we
    // keep its entry and it goes out on the next run.
    const sentVersion = new Map(records.map((record) => [record.id, record.updatedAt]));
    await db.transaction("rw", [db.outbox, syncedTable(table)], async () => {
      for (const entry of forTable) {
        const current = await syncedTable(table).get(entry.recordId);
        if (!current || current.updatedAt === sentVersion.get(entry.recordId)) {
          await db.outbox.delete(entry.seq!);
        }
      }
    });
    sent += records.length;
  }
  return sent;
}

// Step 2: fetch changes from the cloud.
async function pullChanges(remote: RemoteStore): Promise<number> {
  let received = 0;

  for (const table of SYNCED_TABLES) {
    const since = (await db.meta.get(lastPullKey(table)))?.value ?? null;
    const { records, latest } = await remote.pull(table, since);

    await db.transaction("rw", [syncedTable(table), db.meta], async () => {
      for (const incoming of records) {
        const local = await syncedTable(table).get(incoming.id);
        // Keep the local copy if it's newer (an edit not yet pushed).
        if (local && local.updatedAt > incoming.updatedAt) continue;
        if (incoming.deleted === 1) {
          // A deletion from another device: remove our copy (if we have one)
          // instead of storing the marker.
          if (local) await syncedTable(table).delete(incoming.id);
        } else {
          await syncedTable(table).put(incoming);
        }
        received += 1;
      }
      if (latest) await db.meta.put({ key: lastPullKey(table), value: latest });
    });
  }
  return received;
}

// Run one full sync: push first (so the cloud has our edits), then pull.
// Remove rows marked deleted whose deletion has already been sent (they no
// longer have an outbox entry), so the device database doesn't keep growing.
// Returns how many rows were removed.
export async function purgeSynced(): Promise<number> {
  let removed = 0;
  for (const table of SYNCED_TABLES) {
    await db.transaction("rw", [syncedTable(table), db.outbox], async () => {
      // (A full scan is fine: one writer's tables stay small.)
      const deleted = await syncedTable(table).filter((record) => record.deleted === 1).toArray();
      for (const record of deleted) {
        const waiting = await db.outbox.where("[table+recordId]").equals([table, record.id]).count();
        if (waiting === 0) {
          await syncedTable(table).delete(record.id);
          removed += 1;
        }
      }
    });
  }
  return removed;
}

export async function syncOnce(remote: RemoteStore): Promise<{ sent: number; received: number }> {
  const sent = await pushOutbox(remote);
  await purgeSynced(); // deletions that just reached the cloud can go from this device
  const received = await pullChanges(remote);
  await db.meta.put({ key: "lastSyncAt", value: new Date().toISOString() });
  return { sent, received };
}

// How many changes are waiting to be sent. Shown in the sync status badge.
export function pendingCount(): Promise<number> {
  return db.outbox.count();
}
