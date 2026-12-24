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

// One thing that happens in the story world (phase 2, the timeline). Events are
// kept in chronological order, the order things really happen, which can
// differ from the order the audience sees them in scenes (flashbacks etc.).
// Later phases put characters on events (the arc timeline) and link scenes.
export type StoryEvent = SyncedRecord & {
  ideaId: string;
  position: number; // chronological order within the idea (same scheme as beats)
  title: string;
  summary: string;
  storyTime: string; // a free label for when it happens: "Day 3", "Ten years earlier", "1994"
  offscreen: 0 | 1; // 1 = it happens but the audience never sees it (backstory)
  side: EventSide; // which side of the line its card sits on (desktop timeline)
  threadIds: string[]; // the threads (subplots) it belongs to (phase 4)
};

// Above or below the timeline's line. Cards on opposite sides can overlap
// sideways, so a busy timeline takes less room.
export type EventSide = "above" | "below";

// An idea's mood board: one Excalidraw canvas per idea. Its id is the idea's
// id, so two devices that both start a board offline end up with the same
// board rather than two.
export type MoodBoard = SyncedRecord & {
  ideaId: string;
  elements: unknown[]; // the shapes, text and image boxes, as Excalidraw saves them
  background: string; // canvas colour
};

// One picture pasted onto a mood board. Pictures are stored apart from the
// board, so moving a box around doesn't re-send every picture when it syncs.
// fileId is Excalidraw's own name for the picture (the image box points at it).
export type MoodBoardFile = SyncedRecord & {
  ideaId: string;
  fileId: string;
  mimeType: string;
  dataUrl: string; // the picture itself, as "data:image/jpeg;base64,..."
};

// One person in the story (phase 3, the cast).
export type Character = SyncedRecord & {
  ideaId: string;
  position: number; // order in the cast list (same scheme as beats)
  name: string;
  role: string; // protagonist, antagonist, mentor... or your own word
  color: string; // their colour on the arc timeline and relationship board, e.g. "#5b5bd6"
  description: string;
  // The profile fields writers lean on most.
  want: string; // what they're after
  need: string; // what they actually need (often what they don't know they need)
  flaw: string; // flaw or wound
  secret: string;
  voice: string; // how they talk
  arcStart: string; // who they are at the start, in a line
  arcEnd: string; // who they are by the end
  // Their portrait: a small picture ("data:image/..."), drawn or a photo.
  // If drawn, portraitStrokes keeps the strokes so the drawing stays editable.
  portrait: string;
  portraitStrokes: unknown[];
  // Where their portrait sits on the relationship board (null = not placed yet).
  boardX: number | null;
  boardY: number | null;
};

// A character taking part in a timeline event. An event with two or more
// participants is an interaction between them on the arc timeline.
export type EventParticipant = SyncedRecord & {
  ideaId: string;
  eventId: string;
  characterId: string;
  arcNote: string; // how this moment changes them, e.g. "trusts her", "breaks"
  emotion: number | null; // optional, -5 (lowest) to 5 (highest); draws the arc's rise and fall
};

// A line between two characters on the relationship board.
export type Relationship = SyncedRecord & {
  ideaId: string;
  fromId: string; // character ids; the order doesn't matter
  toId: string;
  type: string; // family, love, friends, allies, rivals, enemies, mentor, secret, or your own
  note: string; // one line, e.g. "sisters who haven't spoken in years"
};

// A turning point in a relationship, pinned to a timeline event:
// from that event on, the relationship has a new type (and note).
export type RelationshipChange = SyncedRecord & {
  ideaId: string;
  relationshipId: string;
  eventId: string;
  type: string;
  note: string;
};

// ---------------------------------------------------------------------------
// Phase 4: scenes and structure
// ---------------------------------------------------------------------------

// How far along a scene is, from first thought to final.
export type SceneStatus = "idea" | "outlined" | "drafted" | "revised" | "locked";

// One scene, in TELLING order (the order the audience sees things), which
// can differ from the timeline's story order: that gap is where flashbacks
// and reveals live.
//
// Who's in it, which events it shows and which threads it belongs to are
// kept as lists of ids on the scene itself. If one of those is deleted
// later, the screens simply skip ids they can't find.
export type Scene = SyncedRecord & {
  ideaId: string;
  position: number; // telling order (same scheme as beats)
  title: string;
  summary: string; // what happens
  whyItMatters: string; // how it connects to the wider story
  status: SceneStatus;
  beatId: string | null; // the roadmap beat it's filed under
  locationId: string | null; // where it happens
  timeOfDay: string; // DAY, NIGHT, CONTINUOUS... or your own word ("" = not set)
  characterIds: string[]; // who's in it
  eventIds: string[]; // the timeline events it shows
  threadIds: string[]; // the threads (subplots) it belongs to
  scriptId: string | null; // which of its drafts counts (phase 5); null = the first one
  propIds: string[]; // the props it needs (phase 7)
};

// Inside, outside, or both: the first part of a screenplay scene heading.
export type LocationSetting = "INT" | "EXT" | "INT/EXT";

// A place scenes happen. Gives scene headings ("INT. LIFEGUARD TOWER - DAY")
// and, later, a list of places to shoot.
export type Location = SyncedRecord & {
  ideaId: string;
  position: number;
  name: string;
  setting: LocationSetting;
  description: string; // what it's like, and notes
  photo: string; // a reference picture, "data:image/jpeg;base64,..." ("" = none)
};

// A thread is a subplot (A-story, B-story, the romance...). Scenes and events
// can be tagged with threads, and any view can be filtered by one.
export type Thread = SyncedRecord & {
  ideaId: string;
  position: number;
  name: string;
  color: string;
};

// A reference picture on a scene: a sketch from the sketch pad or a photo.
// Stored apart from the scene (like mood board pictures) so editing the
// scene's words doesn't re-send its pictures.
export type ScenePicture = SyncedRecord & {
  ideaId: string;
  sceneId: string;
  position: number;
  image: string; // "data:image/jpeg;base64,..."
  strokes: unknown[]; // a sketch's strokes, so it stays editable ([] for photos)
  caption: string;
};

// ---------------------------------------------------------------------------
// Phase 5: scripts and drafts
// ---------------------------------------------------------------------------

// The kinds of screenplay line, as screenwriting apps name them.
export type ScriptLineType = "heading" | "action" | "character" | "parenthetical" | "dialogue" | "transition" | "note";

// One line of a screenplay. A "character" line names who speaks the
// dialogue under it: characterId points at a member of the cast, and text
// keeps their name as it was typed (so a line still reads right if the
// character is later deleted).
export type ScriptLine = {
  id: string; // made on the device, so the editor can keep track of each line
  type: ScriptLineType;
  text: string;
  characterId: string | null; // only on "character" lines
};

// One draft of a scene's writing. Films use `lines` (a screenplay); short
// stories use `prose` (plain paragraphs). A scene can have several drafts
// side by side; the scene's scriptId says which one counts.
//
// The lines are stored inside the draft rather than as records of their
// own, so a whole draft saves and syncs as one piece.
export type Script = SyncedRecord & {
  ideaId: string;
  sceneId: string;
  position: number; // order of the drafts on the scene
  title: string; // e.g. "Draft 1", "Shorter version"
  lines: ScriptLine[];
  prose: string;
};

// A saved copy of a draft, taken before a big rewrite (phase 6). It never
// changes after it's made (only its name can), so you can compare the draft
// with it, or roll the draft back to it.
export type Snapshot = SyncedRecord & {
  ideaId: string;
  sceneId: string;
  scriptId: string; // the draft it was taken from
  name: string; // e.g. "Before cutting the argument"
  lines: ScriptLine[]; // the draft's screenplay at the time
  prose: string; // or its prose
};

// A note to yourself about something to fix (phase 6), e.g. "punch this up".
// It can be about the whole idea, a scene, or one line of a draft. All of
// them are listed together in the revision queue until you tick them off.
export type RevisionNote = SyncedRecord & {
  ideaId: string;
  sceneId: string | null; // null = about the idea as a whole
  scriptId: string | null; // set when the note is on a line of a draft
  lineId: string | null; // which line
  quote: string; // the words the note is on, kept so the queue can show them
  text: string;
  done: 0 | 1; // 1 = dealt with
};

// One shot in a scene's shot list (phase 7, films). Shots are numbered by
// their order in the scene, 1, 2, 3..., unless you name them. Each can have a
// storyboard frame, drawn on the sketch pad or a photo.
export type Shot = SyncedRecord & {
  ideaId: string;
  sceneId: string;
  position: number; // order within the scene
  label: string; // your own name for the shot, e.g. "2" or "3B" ("" = numbered for you: 1, 2, 3...)
  size: string; // shot size: "WS" wide, "MS" medium, "CU" close-up... or your own word
  angle: string; // eye level, high, low, overhead...
  movement: string; // static, pan, dolly, handheld...
  lens: string; // e.g. "35mm" ("" = not set)
  description: string; // what we see
  characterIds: string[]; // who's in the shot
  image: string; // the storyboard frame, "data:image/jpeg;base64,..." ("" = none yet)
  strokes: unknown[]; // the frame's sketch strokes, to keep drawing on (empty for a photo)
  done: 0 | 1; // 1 = filmed
};

// A prop the story needs (phase 7): a thing someone uses or that matters
// on screen. Scenes list the props they need, for the breakdown.
export type Prop = SyncedRecord & {
  ideaId: string;
  position: number;
  name: string;
  notes: string; // where it comes from, what it looks like...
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
// ideas must reach the cloud before beats, and beats before notes. Events and
// mood boards only point at ideas. (Table names are the database's names.)
export const SYNCED_TABLES = [
  "ideas",
  "beats",
  "notes",
  "events",
  "moodboards",
  "moodboard_files",
  "characters",
  "event_participants", // after events and characters, which they point at
  "relationships",
  "relationship_changes",
  "locations", // phase 4; scenes point at locations, so these go first
  "threads",
  "scenes",
  "scene_pictures", // after scenes, which they point at
  "scripts", // phase 5; also after scenes
  "snapshots", // phase 6; after scenes
  "revision_notes",
  "props", // phase 7; scenes point at props, but only through a list, so order doesn't matter
  "shots", // after scenes
] as const;
export type SyncedTableName = (typeof SYNCED_TABLES)[number];

// The database class: lists the tables and their indexes.
class FilmBoardDB extends Dexie {
  ideas!: EntityTable<Idea, "id">;
  beats!: EntityTable<Beat, "id">;
  notes!: EntityTable<Note, "id">;
  events!: EntityTable<StoryEvent, "id">;
  moodboards!: EntityTable<MoodBoard, "id">;
  moodboard_files!: EntityTable<MoodBoardFile, "id">;
  characters!: EntityTable<Character, "id">;
  event_participants!: EntityTable<EventParticipant, "id">;
  relationships!: EntityTable<Relationship, "id">;
  relationship_changes!: EntityTable<RelationshipChange, "id">;
  locations!: EntityTable<Location, "id">;
  threads!: EntityTable<Thread, "id">;
  scenes!: EntityTable<Scene, "id">;
  scene_pictures!: EntityTable<ScenePicture, "id">;
  scripts!: EntityTable<Script, "id">;
  snapshots!: EntityTable<Snapshot, "id">;
  revision_notes!: EntityTable<RevisionNote, "id">;
  props!: EntityTable<Prop, "id">;
  shots!: EntityTable<Shot, "id">;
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

    // Schema version 4 (phase 2): the story timeline's events and mood boards.
    this.version(4).stores({
      events: "id, ideaId, updatedAt",
      moodboards: "id, ideaId, updatedAt",
      moodboard_files: "id, ideaId, updatedAt",
    });

    // Schema version 5: events remember which side of the line they sit on.
    // Events saved before alternate, so an existing timeline spreads out.
    this.version(5)
      .stores({})
      .upgrade(async (tx) => {
        const events = await tx.table("events").toArray();
        const byIdea = new Map<string, { id: string; position: number; side?: string }[]>();
        for (const event of events) byIdea.set(event.ideaId, [...(byIdea.get(event.ideaId) ?? []), event]);
        for (const list of byIdea.values()) {
          list.sort((a, b) => a.position - b.position);
          for (const [index, event] of list.entries()) {
            if (!event.side) await tx.table("events").update(event.id, { side: index % 2 ? "below" : "above" });
          }
        }
      });

    // Schema version 6 (phase 3): the cast, who's in each event, and relationships.
    this.version(6).stores({
      characters: "id, ideaId, updatedAt",
      event_participants: "id, ideaId, eventId, characterId, updatedAt",
      relationships: "id, ideaId, updatedAt",
      relationship_changes: "id, ideaId, relationshipId, updatedAt",
    });

    // Schema version 7 (phase 4): scenes, locations, threads and scene
    // pictures. Events saved before get an empty list of threads.
    this.version(7)
      .stores({
        locations: "id, ideaId, updatedAt",
        threads: "id, ideaId, updatedAt",
        scenes: "id, ideaId, updatedAt",
        scene_pictures: "id, ideaId, sceneId, updatedAt",
      })
      .upgrade((tx) =>
        tx
          .table("events")
          .toCollection()
          .modify((event) => {
            event.threadIds ??= [];
          }),
      );

    // Schema version 8 (phase 5): scripts and drafts. Scenes saved before
    // get no chosen draft (so their first draft counts).
    this.version(8)
      .stores({ scripts: "id, ideaId, sceneId, updatedAt" })
      .upgrade((tx) =>
        tx
          .table("scenes")
          .toCollection()
          .modify((scene) => {
            scene.scriptId ??= null;
          }),
      );

    // Schema version 9 (phase 6): snapshots of drafts, and revision notes.
    this.version(9).stores({
      snapshots: "id, ideaId, scriptId, updatedAt",
      revision_notes: "id, ideaId, sceneId, updatedAt",
    });

    // Schema version 10 (phase 7): shot lists and props. Scenes get an
    // empty list of props.
    this.version(10)
      .stores({
        shots: "id, ideaId, sceneId, updatedAt",
        props: "id, ideaId, updatedAt",
      })
      .upgrade((tx) =>
        tx
          .table("scenes")
          .toCollection()
          .modify((scene) => {
            scene.propIds ??= [];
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
