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

// One idea: a film or short story you're planning.
export type Idea = SyncedRecord & {
  title: string;
  logline: string; // one sentence: who wants what, and what's in the way
  format: IdeaFormat;
  stage: IdeaStage;
  // The premise (phase 1), pinned at the top of the idea.
  theme: string; // what the story is really about
  genre: string;
  centralQuestion: string; // the question the ending answers
  pinned: 0 | 1; // 1 = shown first on the home screen
  archived: 0 | 1; // 1 = hidden unless "Show archived" is on
  templateId: string; // the roadmap template in use, e.g. "save-the-cat" ("" = blank or unknown)
};

// How far along a beat is.
export type BeatStatus = "planned" | "drafting" | "done";

// One turning point on an idea's roadmap (e.g. "Inciting incident").
export type Beat = SyncedRecord & {
  ideaId: string; // the idea this beat belongs to
  act: string; // the group it sits in, e.g. "Act 1" or "Departure"
  position: number; // sort order within the idea (see beats.ts for how it's picked)
  title: string;
  summary: string;
  prompt: string; // guidance from the template, shown as a hint
  status: BeatStatus;
};

// A quick note from the + button. ideaId null means it's waiting in the Inbox.
export type Note = SyncedRecord & {
  ideaId: string | null;
  beatId: string | null; // optional: filed to one beat of the idea
  body: string;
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
// get added here in later phases. Order matters: a beat points at its idea, so
// ideas must reach the cloud before beats, and beats before notes.
export const SYNCED_TABLES = ["ideas", "beats", "notes"] as const;
export type SyncedTableName = (typeof SYNCED_TABLES)[number];

// The database class: lists the tables and their indexes.
class FilmBoardDB extends Dexie {
  ideas!: EntityTable<Idea, "id">;
  beats!: EntityTable<Beat, "id">;
  notes!: EntityTable<Note, "id">;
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

    // Schema version 2 (phase 1): adds beats and notes, and fills in the new
    // idea fields on ideas saved before this version existed.
    this.version(2)
      .stores({
        beats: "id, ideaId, updatedAt",
        notes: "id, ideaId, updatedAt",
      })
      .upgrade((tx) =>
        tx
          .table("ideas")
          .toCollection()
          .modify((idea) => {
            idea.theme ??= "";
            idea.genre ??= "";
            idea.centralQuestion ??= "";
            idea.pinned ??= 0;
            idea.archived ??= 0;
          }),
      );

    // Schema version 3: ideas remember their roadmap template. No new indexes,
    // just fill in the new field on ideas saved before.
    this.version(3)
      .stores({})
      .upgrade((tx) =>
        tx
          .table("ideas")
          .toCollection()
          .modify((idea) => {
            idea.templateId ??= "";
          }),
      );
  }
}

// One shared database for the whole app.
export const db = new FilmBoardDB();

// Look up a synced table by its name. Used by the sync code, which loops over
// all synced tables without knowing their exact types.
export function syncedTable(name: SyncedTableName) {
  return db.table<SyncedRecord, string>(name);
}
