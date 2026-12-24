// File: search.test.ts
// Tests for "search everything".

import { beforeEach, describe, expect, it } from "vitest";
import { createCharacter, updateCharacter } from "./characters.ts";
import { db } from "./db.ts";
import { addEvent } from "./events.ts";
import { createIdea, deleteIdea } from "./ideas.ts";
import { searchEverything } from "./search.ts";

beforeEach(async () => {
  await Promise.all(db.tables.map((table) => table.clear()));
});

describe("search everything", () => {
  it("finds ideas, characters and events, ignoring case and accents", async () => {
    const idea = await createIdea({ title: "Riptide" });
    const jess = await createCharacter(idea.id, { name: "Jess" });
    await updateCharacter(jess.id, { secret: "She can't swim since the Café fire" });
    await addEvent(idea.id, { title: "Kid caught in the rip" });
    const kinds = (await searchEverything("RIP")).map((r) => [r.kind, r.title]);
    expect(kinds).toEqual([
      ["idea", "Riptide"],
      ["event", "Kid caught in the rip"],
    ]);
    const [hit] = await searchEverything("cafe swim");
    expect(hit.kind).toBe("character");
    expect(hit.to).toBe(`/ideas/${idea.id}/cast/c/${jess.id}`);
    expect(hit.detail).toContain("Café");
  });

  it("leaves out things in deleted ideas", async () => {
    const idea = await createIdea({ title: "Gone" });
    await addEvent(idea.id, { title: "Gone fishing" });
    await deleteIdea(idea.id);
    expect(await searchEverything("gone")).toEqual([]);
  });
});
