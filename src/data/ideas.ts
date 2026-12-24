// File: ideas.ts
// Everything the screens need to read and change ideas.
// Screens should use these functions rather than talking to the database directly.

import { useLiveQuery } from "dexie-react-hooks";
import { db, type Idea, type IdeaFormat, type IdeaStage } from "./db.ts";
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
  const beats = await db.beats.where("ideaId").equals(id).filter((beat) => beat.deleted === 0).toArray();
  for (const beat of beats) {
    await saveRecord("beats", { ...beat, id: newId(), ideaId: copy.id, createdAt: time });
  }
  // The timeline's events come along too.
  const events = await db.events.where("ideaId").equals(id).filter((event) => event.deleted === 0).toArray();
  for (const event of events) {
    await saveRecord("events", { ...event, id: newId(), ideaId: copy.id, createdAt: time });
  }
  // And the mood board with its pictures. The board's id is always its idea's id.
  const board = await db.moodboards.get(id);
  if (board && board.deleted === 0) {
    await saveRecord("moodboards", { ...board, id: copy.id, ideaId: copy.id, createdAt: time });
    const files = await db.moodboard_files.where("ideaId").equals(id).filter((file) => file.deleted === 0).toArray();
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
    return all
      .filter((idea) => idea.deleted === 0 && (idea.archived === 1) === showArchived)
      .sort(byPinnedThenRecent);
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
