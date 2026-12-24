// File: relationships.test.ts
// Tests for the relationship board: one line per pair, how a line looks at
// a point in the story, and which pairs the board suggests.

import { beforeEach, describe, expect, it } from "vitest";
import { addParticipant, createCharacter, participantsOf } from "./characters.ts";
import { db } from "./db.ts";
import { addEvent, eventsOf } from "./events.ts";
import { createIdea } from "./ideas.ts";
import {
  addRelationshipChange,
  createRelationship,
  relationshipAt,
  sharedEvents,
  styleOf,
  suggestedPairs,
} from "./relationships.ts";

beforeEach(async () => {
  await Promise.all(db.tables.map((table) => table.clear()));
});

async function story() {
  const idea = await createIdea({ title: "T" });
  const jess = await createCharacter(idea.id, { name: "Jess" });
  const theo = await createCharacter(idea.id, { name: "Theo" });
  const mum = await createCharacter(idea.id, { name: "Mum" });
  for (const title of ["Meet", "Fight", "Rescue"]) await addEvent(idea.id, { title });
  const events = await eventsOf(idea.id);
  return { idea, jess, theo, mum, events };
}

describe("relationships", () => {
  it("keeps one line per pair, whichever way it's drawn", async () => {
    const { idea, jess, theo } = await story();
    const first = await createRelationship(idea.id, jess.id, theo.id, "rivals");
    const again = await createRelationship(idea.id, theo.id, jess.id);
    expect(again.id).toBe(first.id);
  });

  it("shows each line as it was at a point in the story", async () => {
    const { idea, jess, theo, events } = await story();
    const line = await createRelationship(idea.id, jess.id, theo.id, "rivals");
    const change = await addRelationshipChange(idea.id, line.id, events[2].id, "friends", "after the rescue");
    expect(relationshipAt(line, [change], events, 0).type).toBe("rivals");
    expect(relationshipAt(line, [change], events, 2)).toEqual({
      type: "friends",
      note: "after the rescue",
      changedHere: true,
    });
    expect(relationshipAt(line, [change], events, null).type).toBe("friends");
  });

  it("suggests pairs who keep meeting and finds their shared events", async () => {
    const { idea, jess, theo, mum, events } = await story();
    await addParticipant(idea.id, events[0].id, jess.id);
    await addParticipant(idea.id, events[0].id, theo.id);
    await addParticipant(idea.id, events[2].id, jess.id);
    await addParticipant(idea.id, events[2].id, theo.id);
    await addParticipant(idea.id, events[1].id, mum.id);
    const links = await participantsOf(idea.id);
    expect(sharedEvents(jess.id, theo.id, events, links).map((e) => e.title)).toEqual(["Meet", "Rescue"]);
    const ids = [jess.id, theo.id, mum.id];
    expect(suggestedPairs(ids, events, links, [])).toEqual([{ a: jess.id, b: theo.id, count: 2 }]);
    const line = await createRelationship(idea.id, jess.id, theo.id);
    expect(suggestedPairs(ids, events, links, [line])).toEqual([]);
  });

  it("draws secret lines dashed and your own types plainly", () => {
    expect(styleOf("Secret").dash).toBeTruthy();
    expect(styleOf("cousins").dash).toBeUndefined();
  });
});
