// File: characters.test.ts
// Tests for the cast: colours, who's in which event, and that deleting or
// duplicating keeps the links between records tidy.

import { beforeEach, describe, expect, it } from "vitest";
import {
  addParticipant,
  CHARACTER_COLORS,
  charactersOf,
  createCharacter,
  deleteCharacter,
  participantsOf,
  removeParticipant,
} from "./characters.ts";
import { db } from "./db.ts";
import { addEvent, deleteEvent } from "./events.ts";
import { createIdea, duplicateIdea } from "./ideas.ts";
import { saveRecord } from "./records.ts";

beforeEach(async () => {
  await Promise.all(db.tables.map((table) => table.clear()));
});

describe("cast", () => {
  it("adds characters in order, each with the next colour", async () => {
    const idea = await createIdea({ title: "T" });
    await createCharacter(idea.id, { name: "Jess" });
    await createCharacter(idea.id, { name: "Theo", role: "Ally" });
    const cast = await charactersOf(idea.id);
    expect(cast.map((c) => [c.name, c.color, c.role])).toEqual([
      ["Jess", CHARACTER_COLORS[0], ""],
      ["Theo", CHARACTER_COLORS[1], "Ally"],
    ]);
  });

  it("puts a character on an event once, and takes them off again", async () => {
    const idea = await createIdea({ title: "T" });
    const jess = await createCharacter(idea.id, { name: "Jess" });
    const event = await addEvent(idea.id, { title: "Rescue" });
    await addParticipant(idea.id, event.id, jess.id);
    await addParticipant(idea.id, event.id, jess.id);
    expect(await participantsOf(idea.id)).toHaveLength(1);
    await removeParticipant(event.id, jess.id);
    expect(await participantsOf(idea.id)).toHaveLength(0);
  });

  it("shows a character once on an event even if two devices both added them", async () => {
    const idea = await createIdea({ title: "T" });
    const jess = await createCharacter(idea.id, { name: "Jess" });
    const event = await addEvent(idea.id, { title: "Rescue" });
    for (const id of ["a", "b"]) {
      const time = new Date().toISOString();
      await saveRecord("event_participants", {
        id,
        createdAt: time,
        updatedAt: time,
        deleted: 0,
        ideaId: idea.id,
        eventId: event.id,
        characterId: jess.id,
        arcNote: "",
        emotion: null,
      });
    }
    expect(await participantsOf(idea.id)).toHaveLength(1);
  });

  it("removes a deleted character's event links and relationship lines", async () => {
    const idea = await createIdea({ title: "T" });
    const jess = await createCharacter(idea.id, { name: "Jess" });
    const theo = await createCharacter(idea.id, { name: "Theo" });
    const event = await addEvent(idea.id, { title: "Rescue" });
    await addParticipant(idea.id, event.id, jess.id);
    const time = new Date().toISOString();
    await saveRecord("relationships", {
      id: "r1",
      createdAt: time,
      updatedAt: time,
      deleted: 0,
      ideaId: idea.id,
      fromId: jess.id,
      toId: theo.id,
      type: "friends",
      note: "",
    });
    await deleteCharacter(jess.id);
    expect(await participantsOf(idea.id)).toHaveLength(0);
    expect((await db.relationships.get("r1"))!.deleted).toBe(1);
  });

  it("removes a deleted event's links", async () => {
    const idea = await createIdea({ title: "T" });
    const jess = await createCharacter(idea.id, { name: "Jess" });
    const event = await addEvent(idea.id, { title: "Rescue" });
    await addParticipant(idea.id, event.id, jess.id);
    await deleteEvent(event.id);
    expect(await participantsOf(idea.id)).toHaveLength(0);
  });

  it("duplicates the cast with links pointing at the copies", async () => {
    const idea = await createIdea({ title: "T" });
    const jess = await createCharacter(idea.id, { name: "Jess" });
    const event = await addEvent(idea.id, { title: "Rescue" });
    await addParticipant(idea.id, event.id, jess.id);

    const copy = (await duplicateIdea(idea.id))!;
    const [copiedJess] = await charactersOf(copy.id);
    const [copiedLink] = await participantsOf(copy.id);
    const copiedEvent = (await db.events.where("ideaId").equals(copy.id).toArray())[0];
    expect(copiedJess.id).not.toBe(jess.id);
    expect(copiedLink).toMatchObject({ characterId: copiedJess.id, eventId: copiedEvent.id });
  });
});
