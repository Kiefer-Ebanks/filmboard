// File: ideas.ts
// Everything the screens need to read and change ideas.
// Screens should use these functions rather than talking to the database directly.

import { useLiveQuery } from "dexie-react-hooks";
import { db, type Idea, type IdeaFormat } from "./db.ts";
import { deleteRecord, newId, now, saveRecord, updateRecord } from "./records.ts";

// Labels shown to the writer for each format.
export const FORMAT_LABELS: Record<IdeaFormat, string> = {
  short_film: "Short film",
  feature_film: "Feature film",
  short_story: "Short story",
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
  });
}

export function updateIdea(id: string, changes: Partial<Omit<Idea, "id" | "createdAt">>) {
  return updateRecord<Idea>("ideas", id, changes);
}

export function deleteIdea(id: string) {
  return deleteRecord("ideas", id);
}

// React hook: the list of ideas, newest change first.
// useLiveQuery re-runs the query whenever the ideas table changes, so the
// screen updates by itself after an edit or a sync. It returns undefined
// for a moment while the first read is loading.
export function useIdeas(): Idea[] | undefined {
  return useLiveQuery(async () => {
    const all = await db.ideas.orderBy("updatedAt").reverse().toArray();
    return all.filter((idea) => idea.deleted === 0);
  });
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
