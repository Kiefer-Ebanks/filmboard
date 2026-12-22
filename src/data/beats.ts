// File: beats.ts
// Reading and changing the beats on an idea's roadmap.
//
// Ordering: each beat has a "position" number and the roadmap is sorted by it.
// A new beat goes at the end (biggest position + 1). When you drag a beat
// between two others, it gets the number halfway between theirs (e.g. 2.5
// between 2 and 3), so only the moved beat changes and only it needs to sync.

import { useLiveQuery } from "dexie-react-hooks";
import { db, type Beat, type BeatStatus, type Idea } from "./db.ts";
import { deleteRecord, newId, now, saveRecord, updateRecord } from "./records.ts";
import type { RoadmapTemplate } from "./templates.ts";

export const STATUS_LABELS: Record<BeatStatus, string> = {
  planned: "Planned",
  drafting: "Drafting",
  done: "Done",
};

// The order a status button cycles through when tapped.
export const NEXT_STATUS: Record<BeatStatus, BeatStatus> = {
  planned: "drafting",
  drafting: "done",
  done: "planned",
};

// All live (not deleted) beats of an idea, in roadmap order.
async function beatsOf(ideaId: string): Promise<Beat[]> {
  const beats = await db.beats.where("ideaId").equals(ideaId).toArray();
  return beats.filter((beat) => beat.deleted === 0).sort((a, b) => a.position - b.position);
}

// React hook: the roadmap for one idea (undefined while loading).
export function useBeats(ideaId: string | undefined): Beat[] | undefined {
  return useLiveQuery(async () => (ideaId ? beatsOf(ideaId) : []), [ideaId]);
}

// Add a beat to the end of an act (or the end of the roadmap if the act is new).
export async function addBeat(ideaId: string, input: { act: string; title: string }): Promise<Beat> {
  const beats = await beatsOf(ideaId);
  // Put it right after the last beat of the same act, so it stays in that group.
  const inAct = beats.filter((beat) => beat.act === input.act);
  const after = inAct.at(-1) ?? beats.at(-1);
  const next = after ? beats[beats.indexOf(after) + 1] : undefined;
  const time = now();
  return saveRecord<Beat>("beats", {
    id: newId(),
    createdAt: time,
    updatedAt: time,
    deleted: 0,
    ideaId,
    act: input.act,
    position: positionBetween(after?.position, next?.position),
    title: input.title.trim(),
    summary: "",
    prompt: "",
    status: "planned",
  });
}

// Fill an empty roadmap from a template (three-act, Save the Cat, ...).
export async function applyTemplate(ideaId: string, template: RoadmapTemplate): Promise<void> {
  const existing = await beatsOf(ideaId);
  let position = (existing.at(-1)?.position ?? 0) + 1;
  const time = now();
  for (const act of template.acts) {
    for (const beat of act.beats) {
      await saveRecord<Beat>("beats", {
        id: newId(),
        createdAt: time,
        updatedAt: time,
        deleted: 0,
        ideaId,
        act: act.name,
        position: position++,
        title: beat.title,
        summary: "",
        prompt: beat.prompt,
        status: "planned",
      });
    }
  }
  // Remember the template, so "Change template" can show which one is in use.
  await updateRecord<Idea>("ideas", ideaId, { templateId: template.id });
}

export function updateBeat(id: string, changes: Partial<Omit<Beat, "id" | "createdAt" | "ideaId">>) {
  return updateRecord<Beat>("beats", id, changes);
}

export function deleteBeat(id: string) {
  return deleteRecord("beats", id);
}

// A position number between two neighbours. Either side can be missing
// (dropping at the very top or the very bottom).
export function positionBetween(before: number | undefined, after: number | undefined): number {
  if (before === undefined && after === undefined) return 1;
  if (before === undefined) return after! - 1;
  if (after === undefined) return before + 1;
  return (before + after) / 2;
}

// Move a beat to sit at index `toIndex` of the roadmap (after a drag).
// It also joins the act of the beat it lands after (or before, at the top),
// so dragging a beat into another act's group moves it into that act.
export async function moveBeat(ideaId: string, beatId: string, toIndex: number): Promise<void> {
  const beats = await beatsOf(ideaId);
  const moving = beats.find((beat) => beat.id === beatId);
  if (!moving) return;
  const others = beats.filter((beat) => beat.id !== beatId);
  const before = others[toIndex - 1];
  const after = others[toIndex];
  await updateBeat(beatId, {
    position: positionBetween(before?.position, after?.position),
    act: (before ?? after)?.act ?? moving.act,
  });
}

// Group a sorted list of beats into acts, keeping the roadmap order.
// [{act: "Act 1", beats: [...]}, {act: "Act 2", beats: [...]}]
export function groupByAct(beats: Beat[]): { act: string; beats: Beat[] }[] {
  const groups: { act: string; beats: Beat[] }[] = [];
  for (const beat of beats) {
    const last = groups.at(-1);
    if (last && last.act === beat.act) last.beats.push(beat);
    else groups.push({ act: beat.act, beats: [beat] });
  }
  return groups;
}
