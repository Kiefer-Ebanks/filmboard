// File: records.ts
// Shared helpers for creating, changing and deleting any synced record.
// Every write goes through here so that it always:
//   1. stamps the record's updatedAt time,
//   2. saves it on the device, and
//   3. adds an outbox entry so sync sends it to the cloud later.
// Steps 2 and 3 happen in one transaction: either both are saved or neither is.

import { db, syncedTable, type SyncedRecord, type SyncedTableName } from "./db.ts";

// The current time as ISO text, e.g. "2026-12-20T21:50:00.000Z".
// Kept in one place so tests can see a single source of time.
export function now(): string {
  return new Date().toISOString();
}

// A new random id. crypto.randomUUID() is built into modern browsers.
export function newId(): string {
  return crypto.randomUUID();
}

// Save a whole record (new or changed) and queue it for sync.
export async function saveRecord<T extends SyncedRecord>(table: SyncedTableName, record: T): Promise<T> {
  const stamped = { ...record, updatedAt: now() };
  await db.transaction("rw", [syncedTable(table), db.outbox], async () => {
    await syncedTable(table).put(stamped);
    // If this record already has a waiting outbox entry, we don't need a second
    // one: sync always sends the latest saved version of the record.
    const waiting = await db.outbox.where("[table+recordId]").equals([table, record.id]).count();
    if (waiting === 0) {
      await db.outbox.add({ table, recordId: record.id, queuedAt: stamped.updatedAt });
    }
  });
  return stamped;
}

// Change some fields of an existing record. Returns the updated record,
// or undefined if no record has that id.
export async function updateRecord<T extends SyncedRecord>(
  table: SyncedTableName,
  id: string,
  changes: Partial<Omit<T, "id" | "createdAt">>,
): Promise<T | undefined> {
  // Read and write in ONE transaction. Otherwise two quick changes to the
  // same record (tapping two chips in a row) could both read the old record,
  // and the second save would undo the first. Inside a transaction the
  // database runs them one after the other. (saveRecord's own transaction
  // joins this one.)
  return db.transaction("rw", [syncedTable(table), db.outbox], async () => {
    const existing = (await syncedTable(table).get(id)) as T | undefined;
    if (!existing) return undefined;
    return saveRecord(table, { ...existing, ...changes });
  });
}

// "Delete" a record by marking it deleted (a soft delete), so the deletion
// also reaches your other devices when it syncs.
export async function deleteRecord(table: SyncedTableName, id: string): Promise<void> {
  await updateRecord(table, id, { deleted: 1 });
}
