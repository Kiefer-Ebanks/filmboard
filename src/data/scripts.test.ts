// File: scripts.test.ts
// Tests for scene drafts and the screenplay editor's rules.

import { beforeEach, describe, expect, it } from "vitest";
import { db } from "./db.ts";
import { createIdea, duplicateIdea } from "./ideas.ts";
import { createScene, scenesOf, updateScene } from "./scenes.ts";
import {
  chosenScript,
  copyScript,
  createScript,
  cycleType,
  newLine,
  NEXT_TYPE,
  suggestSpeaker,
  wordCount,
} from "./scripts.ts";

beforeEach(async () => {
  await Promise.all(db.tables.map((table) => table.clear()));
});

describe("screenplay rules", () => {
  it("knows what comes after each kind of line", () => {
    expect(NEXT_TYPE.character).toBe("dialogue");
    expect(NEXT_TYPE.dialogue).toBe("character");
    expect(NEXT_TYPE.heading).toBe("action");
    expect(cycleType("action")).toBe("character");
    expect(cycleType("action", true)).toBe("note");
    expect(cycleType("note")).toBe("action");
  });

  it("suggests the other person in a back-and-forth", () => {
    const lines = [
      newLine("character", "JESS", "jess"),
      newLine("dialogue", "Get out of the water."),
      newLine("character", "THEO", "theo"),
      newLine("dialogue", "Make me."),
    ];
    expect(suggestSpeaker(lines, 4)).toBe("jess");
    expect(suggestSpeaker(lines.slice(0, 2), 2)).toBeNull(); // only one speaker so far
    expect(wordCount("  The tide   turned. ")).toBe(3);
    expect(wordCount("")).toBe(0);
  });
});

describe("drafts", () => {
  it("numbers drafts, starts with the scene heading, and copies", async () => {
    const idea = await createIdea({ title: "T" });
    const scene = await createScene(idea.id, { title: "S" });
    const first = await createScript(scene, { heading: "EXT. BEACH - DAY" });
    expect(first.title).toBe("Draft 1");
    expect(first.lines.map((l) => [l.type, l.text])).toEqual([
      ["heading", "EXT. BEACH - DAY"],
      ["action", ""],
    ]);
    const copy = await copyScript(scene, first);
    expect(copy.title).toBe("Draft 1 (copy)");
    expect(copy.lines[0].id).not.toBe(first.lines[0].id);
    // The first draft counts until another is chosen.
    expect(chosenScript(scene, [first, copy])?.id).toBe(first.id);
    expect(chosenScript({ ...scene, scriptId: copy.id }, [first, copy])?.id).toBe(copy.id);
  });

  it("copies drafts with an idea, keeping which one counts", async () => {
    const idea = await createIdea({ title: "T" });
    const scene = await createScene(idea.id, { title: "S" });
    await createScript(scene);
    const second = await createScript(scene);
    await updateScene(scene.id, { scriptId: second.id });
    const copy = (await duplicateIdea(idea.id))!;
    const [copiedScene] = await scenesOf(copy.id);
    const copiedScripts = await db.scripts.where("ideaId").equals(copy.id).toArray();
    expect(copiedScripts).toHaveLength(2);
    expect(copiedScripts.every((s) => s.sceneId === copiedScene.id)).toBe(true);
    expect(copiedScripts.find((s) => s.id === copiedScene.scriptId)?.title).toBe("Draft 2");
  });
});

describe("looksLikeHeading", () => {
  it("spots INT. and EXT. at the start", async () => {
    const { looksLikeHeading } = await import("./scripts.ts");
    expect(looksLikeHeading("ext. beach")).toBe(true);
    expect(looksLikeHeading("INT/EXT. CAR")).toBe(true);
    expect(looksLikeHeading("Interesting.")).toBe(false);
  });
});
