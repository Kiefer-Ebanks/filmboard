// File: ideas.ts
// Everything the screens need to read and change ideas.
// Screens should use these functions rather than talking to the database directly.

import { useLiveQuery } from "dexie-react-hooks";
import { db, type Idea, type IdeaFormat, type IdeaStage, type SyncedRecord, type SyncedTableName } from "./db.ts";
import { deleteRecord, newId, now, saveRecord, updateRecord } from "./records.ts";

// Labels shown to the writer for each format.
export const FORMAT_LABELS: Record<IdeaFormat, string> = {
  short_film: "Short film",
  feature_film: "Feature film",
  short_story: "Short story",
};

// The writer's stages in order, with the label shown on cards and the overview.
export const STAGE_LABELS: Record<IdeaStage, string> = {
  capture: "Capture",
  premise: "Premise",
  roadmap: "Roadmap",
  timeline: "Timeline",
  cast: "Cast and arcs",
  scenes: "Scenes",
  script: "Writing",
  revise: "Revising",
};

// Make a new idea and return it. Only the title is required.
export async function createIdea(input: { title: string; logline?: string; format?: IdeaFormat }): Promise<Idea> {
  const time = now();
  return saveRecord<Idea>("ideas", {
    id: newId(),
    createdAt: time,
    updatedAt: time,
    deleted: 0,
    title: input.title.trim(),
    logline: input.logline?.trim() ?? "",
    format: input.format ?? "short_film",
    stage: "capture", // every idea starts at the first stage
    theme: "",
    genre: "",
    centralQuestion: "",
    pinned: 0,
    archived: 0,
    templateId: "",
  });
}

export function updateIdea(id: string, changes: Partial<Omit<Idea, "id" | "createdAt">>) {
  return updateRecord<Idea>("ideas", id, changes);
}

export function deleteIdea(id: string) {
  return deleteRecord("ideas", id);
}

// Copy an idea and its roadmap beats, so you can try a different take on it.
// Every copy gets new ids; notes stay with the original.
export async function duplicateIdea(id: string): Promise<Idea | undefined> {
  const original = await db.ideas.get(id);
  if (!original) return undefined;
  const time = now();
  const copy = await saveRecord<Idea>("ideas", {
    ...original,
    id: newId(),
    createdAt: time,
    title: `${original.title} (copy)`,
    pinned: 0,
    archived: 0,
  });
  // Everything in the idea comes along too. Each copy gets a new id; newIds
  // remembers old id -> new id, so links between records (who's in which
  // event, a scene's beat, relationship lines) can point at the copies.
  const newIds = new Map<string, string>();
  const copyAll = async <T extends SyncedRecord & { ideaId: string }>(
    table: SyncedTableName,
    records: T[],
    links: (record: T) => Partial<T> = () => ({}),
  ) => {
    for (const record of records) if (!newIds.has(record.id)) newIds.set(record.id, newId());
    for (const record of records) {
      await saveRecord(table, {
        ...record,
        ...links(record),
        id: newIds.get(record.id)!,
        ideaId: copy.id,
        createdAt: time,
      });
    }
  };
  const live = <T extends SyncedRecord>(records: T[]) => records.filter((record) => record.deleted === 0);
  const relink = (oldId: string) => newIds.get(oldId) ?? oldId;
  // For a link to a record that's copied later: picks its new id early.
  const relinkAhead = (oldId: string) => {
    if (!newIds.has(oldId)) newIds.set(oldId, newId());
    return newIds.get(oldId)!;
  };

  // Order matters: a record is copied after the ones it points at.
  await copyAll("beats", live(await db.beats.where("ideaId").equals(id).toArray()));
  await copyAll("threads", live(await db.threads.where("ideaId").equals(id).toArray()));
  await copyAll("locations", live(await db.locations.where("ideaId").equals(id).toArray()));
  await copyAll("props", live(await db.props.where("ideaId").equals(id).toArray()));
  await copyAll("events", live(await db.events.where("ideaId").equals(id).toArray()), (event) => ({
    threadIds: (event.threadIds ?? []).map(relink),
  }));
  await copyAll("characters", live(await db.characters.where("ideaId").equals(id).toArray()));
  await copyAll(
    "event_participants",
    live(await db.event_participants.where("ideaId").equals(id).toArray()),
    (link) => ({
      eventId: relink(link.eventId),
      characterId: relink(link.characterId),
    }),
  );
  await copyAll("relationships", live(await db.relationships.where("ideaId").equals(id).toArray()), (line) => ({
    fromId: relink(line.fromId),
    toId: relink(line.toId),
  }));
  await copyAll(
    "relationship_changes",
    live(await db.relationship_changes.where("ideaId").equals(id).toArray()),
    (change) => ({ relationshipId: relink(change.relationshipId), eventId: relink(change.eventId) }),
  );
  // Scenes and their pictures. A scene's lists of characters, events and
  // threads point at the copies too.
  await copyAll("scenes", live(await db.scenes.where("ideaId").equals(id).toArray()), (scene) => ({
    beatId: scene.beatId ? relink(scene.beatId) : null,
    locationId: scene.locationId ? relink(scene.locationId) : null,
    characterIds: scene.characterIds.map(relink),
    eventIds: scene.eventIds.map(relink),
    threadIds: scene.threadIds.map(relink),
    propIds: (scene.propIds ?? []).map(relink),
    // The chosen draft is copied below, so it gets its new id from newIds
    // (picked now, before the drafts are saved).
    scriptId: scene.scriptId ? relinkAhead(scene.scriptId) : null,
  }));
  await copyAll("scripts", live(await db.scripts.where("ideaId").equals(id).toArray()), (script) => ({
    sceneId: relink(script.sceneId),
  }));
  // Shots, with who's in each.
  await copyAll("shots", live(await db.shots.where("ideaId").equals(id).toArray()), (shot) => ({
    sceneId: relink(shot.sceneId),
    characterIds: shot.characterIds.map(relink),
  }));
  // Revision notes come along (their lines keep the same ids inside the
  // copied drafts). Snapshots stay with the original: they're its history.
  await copyAll(
    "revision_notes",
    live(await db.revision_notes.where("ideaId").equals(id).toArray()),
    (note) => ({
      sceneId: note.sceneId ? relink(note.sceneId) : null,
      scriptId: note.scriptId ? relink(note.scriptId) : null,
    }),
  );
  await copyAll("scene_pictures", live(await db.scene_pictures.where("ideaId").equals(id).toArray()), (picture) => ({
    sceneId: relink(picture.sceneId),
  }));
  // And the mood board with its pictures. The board's id is always its idea's id.
  const board = await db.moodboards.get(id);
  if (board && board.deleted === 0) {
    await saveRecord("moodboards", { ...board, id: copy.id, ideaId: copy.id, createdAt: time });
    const files = await db.moodboard_files
      .where("ideaId")
      .equals(id)
      .filter((file) => file.deleted === 0)
      .toArray();
    for (const file of files) {
      await saveRecord("moodboard_files", { ...file, id: newId(), ideaId: copy.id, createdAt: time });
    }
  }
  return copy;
}

// Sort order for the home screen: pinned ideas first, then most recently changed.
function byPinnedThenRecent(a: Idea, b: Idea) {
  if (a.pinned !== b.pinned) return b.pinned - a.pinned;
  return b.updatedAt.localeCompare(a.updatedAt);
}

// React hook: your ideas for the home screen.
// showArchived false = only active ideas; true = only archived ones.
// useLiveQuery re-runs the query whenever the ideas table changes, so the
// screen updates by itself after an edit or a sync. It returns undefined
// for a moment while the first read is loading.
export function useIdeas(showArchived = false): Idea[] | undefined {
  return useLiveQuery(async () => {
    const all = await db.ideas.toArray();
    return all.filter((idea) => idea.deleted === 0 && (idea.archived === 1) === showArchived).sort(byPinnedThenRecent);
  }, [showArchived]);
}

// React hook: one idea by id. Returns undefined while loading, and null if
// there is no such idea (or it was deleted).
export function useIdea(id: string | undefined): Idea | null | undefined {
  return useLiveQuery(async () => {
    if (!id) return null;
    const idea = await db.ideas.get(id);
    return idea && idea.deleted === 0 ? idea : null;
  }, [id]);
}
