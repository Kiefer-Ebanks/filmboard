// File: changeTemplate.test.ts
// Tests for switching a roadmap to another template without losing work.

import { beforeEach, describe, expect, it } from "vitest";
import { addBeat, applyTemplate, updateBeat } from "./beats.ts";
import { applyTemplateChange, beatIdsWithNotes, guessTemplateId, KEPT_ACT, planTemplateChange } from "./changeTemplate.ts";
import { db } from "./db.ts";
import { createIdea } from "./ideas.ts";
import { createNote } from "./notes.ts";
import { ROADMAP_TEMPLATES } from "./templates.ts";

const template = (id: string) => ROADMAP_TEMPLATES.find((t) => t.id === id)!;

beforeEach(async () => {
  await Promise.all(db.tables.map((table) => table.clear()));
});

// Live beats in roadmap order.
async function liveBeats(ideaId: string) {
  const beats = await db.beats.where("ideaId").equals(ideaId).toArray();
  return beats.filter((beat) => beat.deleted === 0).sort((a, b) => a.position - b.position);
}

// Switch templates the way the screen does: plan, then apply.
async function switchTo(ideaId: string, templateId: string) {
  const plan = planTemplateChange(await liveBeats(ideaId), await beatIdsWithNotes(ideaId), template(templateId));
  await applyTemplateChange(ideaId, plan);
  return plan;
}

describe("changing a roadmap's template", () => {
  it("replaces untouched beats with the new template", async () => {
    const idea = await createIdea({ title: "T" });
    await applyTemplate(idea.id, template("three-act"));

    await switchTo(idea.id, "short-story");

    expect((await liveBeats(idea.id)).map((b) => b.title)).toEqual(["Situation", "Complication", "Turn", "Resolution"]);
  });

  it("moves a worked-on beat into the slot with the same name", async () => {
    const idea = await createIdea({ title: "T" });
    await applyTemplate(idea.id, template("three-act"));
    const midpoint = (await liveBeats(idea.id)).find((b) => b.title === "Midpoint")!;
    await updateBeat(midpoint.id, { summary: "She finds the letter." });

    await switchTo(idea.id, "save-the-cat");

    const after = await liveBeats(idea.id);
    const moved = after.find((b) => b.id === midpoint.id)!; // same beat, same id
    expect(moved).toMatchObject({ act: "Act 2", summary: "She finds the letter." });
    expect(after.map((b) => b.title).indexOf("Midpoint")).toBe(8); // its place in Save the Cat
    expect(after).toHaveLength(15); // no duplicate Midpoint
  });

  it("keeps worked-on beats with no match in a 'From your old roadmap' act", async () => {
    const idea = await createIdea({ title: "T" });
    await applyTemplate(idea.id, template("three-act"));
    const beats = await liveBeats(idea.id);
    const setup = beats.find((b) => b.title === "Setup")!;
    const crisis = beats.find((b) => b.title === "Crisis")!;
    await updateBeat(setup.id, { status: "done" }); // changed status
    await createNote("open on fog", idea.id, crisis.id); // note filed to it
    const mine = await addBeat(idea.id, { act: "Act 3", title: "My own beat" }); // added by hand

    const plan = await switchTo(idea.id, "kishotenketsu");

    expect(plan.kept.map((b) => b.title)).toEqual(["Setup", "Crisis", "My own beat"]);
    const after = await liveBeats(idea.id);
    expect(after.filter((b) => b.act === KEPT_ACT).map((b) => b.id)).toEqual([setup.id, crisis.id, mine.id]);
    // The note still points at its beat.
    expect((await db.notes.toArray())[0].beatId).toBe(crisis.id);
  });
});

describe("remembering the current template", () => {
  it("records the template when it's applied and when it's changed", async () => {
    const idea = await createIdea({ title: "T" });
    await applyTemplate(idea.id, template("three-act"));
    expect((await db.ideas.get(idea.id))?.templateId).toBe("three-act");

    await switchTo(idea.id, "story-circle");
    expect((await db.ideas.get(idea.id))?.templateId).toBe("story-circle");
  });

  it("guesses the template of an older roadmap from its beat names", async () => {
    const idea = await createIdea({ title: "T" });
    await applyTemplate(idea.id, template("save-the-cat"));

    expect(guessTemplateId(await liveBeats(idea.id), ROADMAP_TEMPLATES)).toBe("save-the-cat");
    expect(guessTemplateId([], ROADMAP_TEMPLATES)).toBe("");
  });
});
