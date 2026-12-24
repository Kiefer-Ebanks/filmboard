// File: scenes.test.ts
// Tests for scenes: telling order, headings, flashbacks and beat counts.

import { beforeEach, describe, expect, it } from "vitest";
import { addBeat } from "./beats.ts";
import { db } from "./db.ts";
import { addEvent, eventsOf } from "./events.ts";
import { createIdea, duplicateIdea } from "./ideas.ts";
import {
  createLocation,
  createScene,
  createThread,
  moveScene,
  sceneHeading,
  updateScene,
  scenesOf,
  scenesPerBeat,
  storyVsTelling,
  toggled,
} from "./scenes.ts";

beforeEach(async () => {
  await Promise.all(db.tables.map((table) => table.clear()));
});

describe("scenes", () => {
  it("keeps scenes in telling order and moves them", async () => {
    const idea = await createIdea({ title: "T" });
    for (const title of ["A", "B", "C"]) await createScene(idea.id, { title });
    const [a] = await scenesOf(idea.id);
    await moveScene(idea.id, a.id, 2);
    expect((await scenesOf(idea.id)).map((s) => s.title)).toEqual(["B", "C", "A"]);
    await createScene(idea.id, { title: "Cold open", atIndex: 0 });
    expect((await scenesOf(idea.id))[0].title).toBe("Cold open");
  });

  it("writes screenplay scene headings", async () => {
    const idea = await createIdea({ title: "T" });
    const tower = await createLocation(idea.id, "Lifeguard tower", "EXT");
    expect(sceneHeading({ timeOfDay: "day" }, tower)).toBe("EXT. LIFEGUARD TOWER - DAY");
    expect(sceneHeading({ timeOfDay: "" }, tower)).toBe("EXT. LIFEGUARD TOWER");
    expect(sceneHeading({ timeOfDay: "DAY" }, undefined)).toBe("");
  });

  it("spots flashbacks: a scene showing something earlier than what's already been shown", async () => {
    const idea = await createIdea({ title: "T" });
    for (const title of ["Drowning", "Tryouts", "Rescue"]) await addEvent(idea.id, { title });
    const [drowning, tryouts, rescue] = await eventsOf(idea.id);
    await createScene(idea.id, { title: "Open on tryouts", eventIds: [tryouts.id] });
    await createScene(idea.id, { title: "Memory", eventIds: [drowning.id] });
    await createScene(idea.id, { title: "Rescue", eventIds: [rescue.id] });
    await createScene(idea.id, { title: "No events" });
    const rows = storyVsTelling(await scenesOf(idea.id), await eventsOf(idea.id));
    expect(rows.map((row) => [row.scene.title, row.eventIndexes, row.flashback])).toEqual([
      ["Open on tryouts", [1], false],
      ["Memory", [0], true],
      ["Rescue", [2], false],
      ["No events", [], false],
    ]);
  });

  it("counts scenes per beat, and gives threads their own colours", async () => {
    const idea = await createIdea({ title: "T" });
    const one = await addBeat(idea.id, { title: "Setup", act: "Act 1" });
    const two = await addBeat(idea.id, { title: "Midpoint", act: "Act 2" });
    await createScene(idea.id, { title: "x", beatId: one.id });
    await createScene(idea.id, { title: "y", beatId: one.id });
    const counts = scenesPerBeat([one, two], await scenesOf(idea.id));
    expect([counts.get(one.id), counts.get(two.id)]).toEqual([2, 0]);
    const a = await createThread(idea.id, "A-story");
    const b = await createThread(idea.id, "Romance");
    expect(a.color).not.toBe(b.color);
    expect(a.color).not.toBe("#5b5bd6");
    expect(toggled(["x"], "y")).toEqual(["x", "y"]);
    expect(toggled(["x", "y"], "x")).toEqual(["y"]);
  });

  it("copies scenes with an idea, pointing at the copied beat, events and threads", async () => {
    const idea = await createIdea({ title: "T" });
    const beat = await addBeat(idea.id, { title: "Setup", act: "Act 1" });
    const event = await addEvent(idea.id, { title: "Rescue" });
    const thread = await createThread(idea.id, "A-story");
    const scene = await createScene(idea.id, { title: "S", beatId: beat.id, eventIds: [event.id] });
    await db.scenes.update(scene.id, { threadIds: [thread.id] });
    const copy = (await duplicateIdea(idea.id))!;
    const [copied] = await scenesOf(copy.id);
    const [copiedEvent] = await eventsOf(copy.id);
    const copiedBeat = (await db.beats.where("ideaId").equals(copy.id).toArray())[0];
    const copiedThread = (await db.threads.where("ideaId").equals(copy.id).toArray())[0];
    expect(copied.beatId).toBe(copiedBeat.id);
    expect(copied.eventIds).toEqual([copiedEvent.id]);
    expect(copied.threadIds).toEqual([copiedThread.id]);
    expect(copied.id).not.toBe(scene.id);
  });

  it("keeps both of two quick changes to the same scene", async () => {
    const idea = await createIdea({ title: "T" });
    const scene = await createScene(idea.id, { title: "S" });
    // Not awaited one by one: both start before either finishes, like two fast taps.
    await Promise.all([updateScene(scene.id, { status: "drafted" }), updateScene(scene.id, { timeOfDay: "DAY" })]);
    const [saved] = await scenesOf(idea.id);
    expect([saved.status, saved.timeOfDay]).toEqual(["drafted", "DAY"]);
  });
});
