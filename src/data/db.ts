// File: db.ts
// The on-device database. FilmBoard is "local-first": every screen reads and
// writes here, never straight to the internet, so the app works with no signal.
// A separate sync step (sync.ts) copies changes to and from the cloud.
//
// The database is IndexedDB, which every browser has built in. Dexie is a small
// library that makes IndexedDB much easier to use (tables, queries, live updates).

import Dexie, { type EntityTable } from "dexie";

// ---------------------------------------------------------------------------
// Fields every synced record has. They are what makes offline editing safe:
//   id        - made on the device (a random UUID), so records created offline
//               never clash with records made on another device.
//   createdAt - when the record was first made (ISO date text).
//   updatedAt - when it last changed. If two devices edit the same record,
//               the later updatedAt wins.
//   deleted   - we never truly delete; we mark deleted = 1 so the deletion
//               can sync to your other devices too. (1/0 rather than true/false
//               because IndexedDB can't index booleans.)
// ---------------------------------------------------------------------------
export type SyncedRecord = {
  id: string;
  createdAt: string;
  updatedAt: string;
  deleted: 0 | 1;
};

// The story formats an idea can have (see the overhaul plan, "Film or short story").
export type IdeaFormat = "short_film" | "feature_film" | "short_story";

// The writer's stages, in order. An idea shows which one it's in.
export type IdeaStage = "capture" | "premise" | "roadmap" | "timeline" | "cast" | "scenes" | "script" | "revise";

// One idea: a film or short story you're planning. Phase 1 adds more fields.
export type Idea = SyncedRecord & {
  title: string;
  logline: string;
  format: IdeaFormat;
  stage: IdeaStage;
};

// One waiting change in the outbox. When you edit something we save the record
// AND add an entry here. Sync sends everything in the outbox to the cloud, then
// clears it. If you're offline the entries simply wait.
export type OutboxEntry = {
  seq?: number; // auto-numbered by the database, keeps changes in order
  table: SyncedTableName; // which table the change is in, e.g. "ideas"
  recordId: string; // which record changed
  queuedAt: string; // when the change was made
};

// Small key/value settings, e.g. the time of the last successful sync.
export type MetaEntry = { key: string; value: string };

// The names of tables that sync to the cloud. New tables (characters, scenes...)
// get added here in later phases.
export const SYNCED_TABLES = ["ideas"] as const;
export type SyncedTableName = (typeof SYNCED_TABLES)[number];

// The database class: lists the tables and their indexes.
class FilmBoardDB extends Dexie {
  ideas!: EntityTable<Idea, "id">;
  outbox!: EntityTable<OutboxEntry, "seq">;
  meta!: EntityTable<MetaEntry, "key">;

  constructor() {
    super("filmboard");
    // Schema version 1. The first name in each string is the primary key; the
    // rest are indexes (fields we can search or sort by quickly). "++seq" means
    // an auto-incrementing number. Other fields are stored but not indexed.
    // To change the schema later, add this.version(2).stores({...}) below;
    // never edit an existing version, or installed copies of the app break.
    this.version(1).stores({
      ideas: "id, updatedAt, deleted",
      outbox: "++seq, [table+recordId]",
      meta: "key",
    });
  }
}

// One shared database for the whole app.
export const db = new FilmBoardDB();

// Look up a synced table by its name. Used by the sync code, which loops over
// all synced tables without knowing their exact types.
export function syncedTable(name: SyncedTableName) {
  return db.table<SyncedRecord, string>(name);
}
