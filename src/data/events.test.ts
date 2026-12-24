// File: events.test.ts
// Tests for the story timeline: adding events in gaps, reordering, and
// grouping by story time.

import { beforeEach, describe, expect, it } from "vitest";
import { db } from "./db.ts";
import { addEvent, eventsOf, groupByStoryTime, moveEvent } from "./events.ts";
import { createIdea, duplicateIdea } from "./ideas.ts";

beforeEach(async () => {
  await Promise.all(db.tables.map((table) => table.clear()));
});

// The idea's events in story order, as titles.
async function titles(ideaId: string) {
  return (await eventsOf(ideaId)).map((event) => event.title);
}

describe("timeline events", () => {
  it("adds events at the end, or into a gap", async () => {
    const idea = await createIdea({ title: "T" });
    await addEvent(idea.id, { title: "Wedding" });
    await addEvent(idea.id, { title: "Funeral" });
    await addEvent(idea.id, { title: "Engagement", atIndex: 0 });
    await addEvent(idea.id, { title: "Argument", atIndex: 2 });
    expect(await titles(idea.id)).toEqual(["Engagement", "Wedding", "Argument", "Funeral"]);
  });

  it("gives a new event the time label of the event before it", async () => {
    const idea = await createIdea({ title: "T" });
    await addEvent(idea.id, { title: "Wake up", storyTime: "Day 1" });
    const next = await addEvent(idea.id, { title: "Breakfast" });
    expect(next.storyTime).toBe("Day 1");
  });

  it("moves an event and only changes that event", async () => {
    const idea = await createIdea({ title: "T" });
    const a = await addEvent(idea.id, { title: "A" });
    const b = await addEvent(idea.id, { title: "B" });
    const c = await addEvent(idea.id, { title: "C" });
    await db.outbox.clear();

    await moveEvent(idea.id, c.id, 0);
    expect(await titles(idea.id)).toEqual(["C", "A", "B"]);
    // Only C was queued for sync.
    expect((await db.outbox.toArray()).map((entry) => entry.recordId)).toEqual([c.id]);
    expect((await db.events.get(a.id))!.position).toBe(1);
    expect((await db.events.get(b.id))!.position).toBe(2);
  });

  it("alternates new events above and below the line, unless a side is picked", async () => {
    const idea = await createIdea({ title: "T" });
    await addEvent(idea.id, { title: "A" });
    await addEvent(idea.id, { title: "B" });
    await addEvent(idea.id, { title: "C", side: "below" });
    expect((await eventsOf(idea.id)).map((event) => event.side)).toEqual(["above", "below", "below"]);
  });

  it("can move an event to the other side of the line without changing its order", async () => {
    const idea = await createIdea({ title: "T" });
    await addEvent(idea.id, { title: "A" });
    const b = await addEvent(idea.id, { title: "B" });
    await moveEvent(idea.id, b.id, 1, "above");
    const events = await eventsOf(idea.id);
    expect(events.map((event) => event.title)).toEqual(["A", "B"]);
    expect(events[1]).toMatchObject({ side: "above", position: b.position });
  });

  it("groups neighbouring events that share a time label", async () => {
    const idea = await createIdea({ title: "T" });
    await addEvent(idea.id, { title: "Backstory", storyTime: "Ten years earlier" });
    await addEvent(idea.id, { title: "Wake up", storyTime: "Day 1" });
    await addEvent(idea.id, { title: "Breakfast", storyTime: "" });
    await addEvent(idea.id, { title: "Night", storyTime: "Day 2" });
    const groups = groupByStoryTime(await eventsOf(idea.id));
    expect(groups.map((group) => [group.storyTime, group.events.length])).toEqual([
      ["Ten years earlier", 1],
      ["Day 1", 2],
      ["Day 2", 1],
    ]);
  });

  it("copies events and the mood board when an idea is duplicated", async () => {
    const idea = await createIdea({ title: "T" });
    await addEvent(idea.id, { title: "A" });
    const time = new Date().toISOString();
    await db.moodboards.put({
      id: idea.id,
      ideaId: idea.id,
      createdAt: time,
      updatedAt: time,
      deleted: 0,
      elements: [{ id: "x" }],
      background: "#fff",
    });
    await db.moodboard_files.put({
      id: "f1",
      ideaId: idea.id,
      fileId: "abc",
      mimeType: "image/png",
      dataUrl: "data:,",
      createdAt: time,
      updatedAt: time,
      deleted: 0,
    });

    const copy = (await duplicateIdea(idea.id))!;
    expect(await titles(copy.id)).toEqual(["A"]);
    expect((await db.moodboards.get(copy.id))!.elements).toEqual([{ id: "x" }]);
    expect(await db.moodboard_files.where("ideaId").equals(copy.id).count()).toBe(1);
  });
});
