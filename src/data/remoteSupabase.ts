// File: remoteSupabase.ts
// The real RemoteStore (see sync.ts): sends and fetches records from Supabase.
//
// The app and the database name things differently:
//   app (TypeScript):  updatedAt, ideaId, deleted: 0 | 1
//   database (SQL):    updated_at, idea_id, deleted: true | false
// so this file translates in both directions.

import { supabase } from "../lib/supabase.ts";
import type { SyncedRecord, SyncedTableName } from "./db.ts";
import type { RemoteStore } from "./sync.ts";

// How many rows to send or fetch per request (keeps each request small).
const PAGE_SIZE = 500;

// Pictures can be a megabyte or more each, so their tables (and shots, which
// carry storyboard frames) move a few at a time.
function pageSize(table: SyncedTableName): number {
  return table === "moodboard_files" || table === "scene_pictures" || table === "shots" ? 10 : PAGE_SIZE;
}

// When pulling, look back this far before the last sync time. Two saves that
// land at almost the same moment can finish in a different order than they
// started; the overlap makes sure neither is missed. Fetching a row twice is
// harmless, because sync keeps whichever copy is newer.
const PULL_OVERLAP_MS = 5_000;

// "updatedAt" -> "updated_at"
function toSnake(key: string): string {
  return key.replace(/[A-Z]/g, (letter) => `_${letter.toLowerCase()}`);
}

// "updated_at" -> "updatedAt"
function toCamel(key: string): string {
  return key.replace(/_([a-z])/g, (_match, letter: string) => letter.toUpperCase());
}

// Yes/no fields. The app stores them as 1/0 (IndexedDB can't index true/false),
// the database as true/false.
const FLAG_FIELDS = ["deleted", "pinned", "archived", "offscreen", "done"];

// App record -> database row.
function toRow(record: SyncedRecord): Record<string, unknown> {
  const row: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(record)) {
    row[toSnake(key)] = FLAG_FIELDS.includes(key) ? value === 1 : value;
  }
  return row;
}

// Database row -> app record. Drops the columns that only exist on the server.
function toRecord(row: Record<string, unknown>): SyncedRecord {
  const record: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(row)) {
    if (key === "user_id" || key === "synced_at") continue;
    record[toCamel(key)] = FLAG_FIELDS.includes(key) ? (value ? 1 : 0) : value;
  }
  // Postgres returns times like "2026-12-20T21:00:00.123+00:00". Turn them back
  // into the app's format ("...Z") so time comparisons in sync.ts stay correct.
  record.createdAt = new Date(row.created_at as string).toISOString();
  record.updatedAt = new Date(row.updated_at as string).toISOString();
  return record as SyncedRecord;
}

export const supabaseRemote: RemoteStore = {
  async push(table: SyncedTableName, records: SyncedRecord[]) {
    const size = pageSize(table);
    for (let start = 0; start < records.length; start += size) {
      const page = records.slice(start, start + size).map(toRow);
      // upsert = insert new rows, or overwrite rows with the same id.
      // The database trigger refuses to overwrite a newer row with an older one.
      const { error } = await supabase.from(table).upsert(page, { onConflict: "id" });
      if (error) throw new Error(`Couldn't send ${table}: ${error.message}`);
    }
  },

  async pull(table: SyncedTableName, since: string | null) {
    const records: SyncedRecord[] = [];
    let latest = since;
    // Start a few seconds before the last sync (see PULL_OVERLAP_MS).
    let cursor = since ? new Date(new Date(since).getTime() - PULL_OVERLAP_MS).toISOString() : null;

    // Fetch page after page, oldest change first, until a short page says we're done.
    for (;;) {
      let query = supabase.from(table).select("*").order("synced_at", { ascending: true }).limit(pageSize(table));
      if (cursor) query = query.gt("synced_at", cursor);
      // No need to filter by user: the security rules only return your own rows.
      const { data, error } = await query;
      if (error) throw new Error(`Couldn't fetch ${table}: ${error.message}`);

      for (const row of data) records.push(toRecord(row));
      if (data.length > 0) {
        // Keep the server's exact time text (it has microseconds, which a JS Date
        // would round off), so the next page starts exactly after this one.
        const last = data[data.length - 1].synced_at as string;
        latest = last;
        cursor = last;
      }
      if (data.length < pageSize(table)) break;
    }

    return { records, latest };
  },
};
