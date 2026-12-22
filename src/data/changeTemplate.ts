// File: changeTemplate.ts
// Switching an idea's roadmap to a different template without losing work.
//
// The rules, beat by beat:
//   1. A beat with the SAME NAME as one in the new template (e.g. "Midpoint")
//      moves into that slot. Your summary, status and notes come with it.
//   2. Any other beat you've worked on is KEPT, in an act called
//      "From your old roadmap" at the end, so you can drag it where it fits.
//      "Worked on" means: you wrote a summary, changed its status, filed a
//      note to it, or added it yourself (it didn't come from a template).
//   3. Template beats you never touched are removed, since the new template
//      replaces them.
//
// planTemplateChange() only works out what would happen (so the screen can
// show "3 kept, 6 replaced" before you confirm); applyTemplateChange() does it.

import { db, type Beat, type Idea } from "./db.ts";
import { deleteRecord, newId, now, saveRecord, updateRecord } from "./records.ts";
import type { RoadmapTemplate } from "./templates.ts";

// The act that holds kept beats which have no place in the new template.
export const KEPT_ACT = "From your old roadmap";

export type TemplatePlan = {
  templateId: string; // the template being switched to
  // Each slot of the new template, filled either by an existing beat or a new one.
  slots: { act: string; title: string; prompt: string; reuse?: Beat }[];
  kept: Beat[]; // worked-on beats with no matching slot (go to KEPT_ACT)
  removed: Beat[]; // untouched template beats that will be removed
};

// Compare names loosely: "Midpoint", " midpoint " and "MIDPOINT" all match.
function sameName(a: string, b: string) {
  return a.trim().toLowerCase() === b.trim().toLowerCase();
}

// Has the writer put any work into this beat? (See rule 2 above.)
export function isWorkedOn(beat: Beat, beatIdsWithNotes: Set<string>): boolean {
  return (
    beat.summary.trim() !== "" ||
    beat.status !== "planned" ||
    beatIdsWithNotes.has(beat.id) ||
    beat.prompt === "" // no template hint = you added it yourself
  );
}

// Work out what switching to `template` would do. Pure: changes nothing.
export function planTemplateChange(beats: Beat[], beatIdsWithNotes: Set<string>, template: RoadmapTemplate): TemplatePlan {
  const pool = [...beats]; // existing beats not yet given a slot
  const slots: TemplatePlan["slots"] = [];

  for (const act of template.acts) {
    for (const beat of act.beats) {
      // Rule 1: reuse an existing beat with the same name, if there is one.
      const index = pool.findIndex((existing) => sameName(existing.title, beat.title));
      const reuse = index >= 0 ? pool.splice(index, 1)[0] : undefined;
      slots.push({ act: act.name, title: beat.title, prompt: beat.prompt, reuse });
    }
  }

  // Rules 2 and 3 for whatever is left.
  return {
    templateId: template.id,
    slots,
    kept: pool.filter((beat) => isWorkedOn(beat, beatIdsWithNotes)),
    removed: pool.filter((beat) => !isWorkedOn(beat, beatIdsWithNotes)),
  };
}

// The ids of an idea's beats that have at least one note filed to them.
export async function beatIdsWithNotes(ideaId: string): Promise<Set<string>> {
  const notes = await db.notes.where("ideaId").equals(ideaId).toArray();
  return new Set(notes.filter((note) => note.deleted === 0 && note.beatId).map((note) => note.beatId!));
}

// Carry out a plan made by planTemplateChange.
export async function applyTemplateChange(ideaId: string, plan: TemplatePlan): Promise<void> {
  const time = now();
  let position = 1;

  // The new template's shape, in order.
  for (const slot of plan.slots) {
    if (slot.reuse) {
      // Keep the writer's beat (title, summary, status, notes); move it into the
      // slot and give it the new template's hint.
      await updateRecord<Beat>("beats", slot.reuse.id, { act: slot.act, position: position++, prompt: slot.prompt });
    } else {
      await saveRecord<Beat>("beats", {
        id: newId(),
        createdAt: time,
        updatedAt: time,
        deleted: 0,
        ideaId,
        act: slot.act,
        position: position++,
        title: slot.title,
        summary: "",
        prompt: slot.prompt,
        status: "planned",
      });
    }
  }

  // Kept beats go at the end, in the order they were in before.
  for (const beat of plan.kept) {
    await updateRecord<Beat>("beats", beat.id, { act: KEPT_ACT, position: position++ });
  }

  // Untouched template beats are removed (soft delete, like everything else).
  for (const beat of plan.removed) {
    await deleteRecord("beats", beat.id);
  }

  // Remember the new template on the idea.
  await updateRecord<Idea>("ideas", ideaId, { templateId: plan.templateId });
}

// For roadmaps made before ideas remembered their template: guess it from the
// beats. The template with the most beat names still on the roadmap wins, as
// long as at least half of its beats are there. Returns "" if nothing fits.
export function guessTemplateId(beats: Beat[], templates: RoadmapTemplate[]): string {
  const names = new Set(beats.map((beat) => beat.title.trim().toLowerCase()));
  let best = { id: "", score: 0 };
  for (const template of templates) {
    const titles = template.acts.flatMap((act) => act.beats.map((beat) => beat.title.toLowerCase()));
    const found = titles.filter((title) => names.has(title)).length;
    const score = found / titles.length; // share of this template's beats present
    if (score >= 0.5 && score > best.score) best = { id: template.id, score };
  }
  return best.id;
}
