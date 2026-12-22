// File: beats.test.ts
// Tests for the roadmap: templates, adding, ordering and moving beats between acts.

import { beforeEach, describe, expect, it } from "vitest";
import { addBeat, applyTemplate, groupByAct, moveBeat, positionBetween } from "./beats.ts";
import { db } from "./db.ts";
import { createIdea, duplicateIdea } from "./ideas.ts";
import { ROADMAP_TEMPLATES } from "./templates.ts";

beforeEach(async () => {
  await Promise.all(db.tables.map((table) => table.clear()));
});

// The idea's beats in roadmap order, as "act: title" text, which is easy to compare.
async function roadmap(ideaId: string) {
  const beats = await db.beats.where("ideaId").equals(ideaId).toArray();
  return beats.sort((a, b) => a.position - b.position).map((beat) => `${beat.act}: ${beat.title}`);
}

describe("roadmap beats", () => {
  it("picks positions between neighbours", () => {
    expect(positionBetween(undefined, undefined)).toBe(1);
    expect(positionBetween(2, 3)).toBe(2.5);
    expect(positionBetween(undefined, 1)).toBe(0);
    expect(positionBetween(4, undefined)).toBe(5);
  });

  it("fills a roadmap from a template, in order and grouped by act", async () => {
    const idea = await createIdea({ title: "T" });
    const threeAct = ROADMAP_TEMPLATES.find((template) => template.id === "three-act")!;
    await applyTemplate(idea.id, threeAct);

    const beats = await db.beats.where("ideaId").equals(idea.id).sortBy("position");
    expect(beats).toHaveLength(9);
    expect(groupByAct(beats).map((group) => group.act)).toEqual(["Act 1", "Act 2", "Act 3"]);
    expect(beats[1].prompt).toContain("knocks their world");
  });

  it("adds a new beat at the end of its own act, not the end of the roadmap", async () => {
    const idea = await createIdea({ title: "T" });
    await addBeat(idea.id, { act: "Act 1", title: "A" });
    await addBeat(idea.id, { act: "Act 2", title: "B" });
    await addBeat(idea.id, { act: "Act 1", title: "C" });

    expect(await roadmap(idea.id)).toEqual(["Act 1: A", "Act 1: C", "Act 2: B"]);
  });

  it("moves a beat into another act when dragged there", async () => {
    const idea = await createIdea({ title: "T" });
    const a = await addBeat(idea.id, { act: "Act 1", title: "A" });
    await addBeat(idea.id, { act: "Act 2", title: "B" });
    await addBeat(idea.id, { act: "Act 2", title: "C" });

    // Drag A to the end (index 2 of the other two beats).
    await moveBeat(idea.id, a.id, 2);

    expect(await roadmap(idea.id)).toEqual(["Act 2: B", "Act 2: C", "Act 2: A"]);
  });

  it("copies the beats when an idea is duplicated", async () => {
    const idea = await createIdea({ title: "Original" });
    await addBeat(idea.id, { act: "Act 1", title: "A" });

    const copy = await duplicateIdea(idea.id);

    expect(copy!.title).toBe("Original (copy)");
    expect(await roadmap(copy!.id)).toEqual(["Act 1: A"]);
  });
});
