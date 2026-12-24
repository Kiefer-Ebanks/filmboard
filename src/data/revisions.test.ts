// Tests for the revision tools: comparing versions, snapshots and notes.
import { beforeEach, describe, expect, it } from "vitest";
import { db, type Scene } from "./db.ts";
import { compareLines, paragraphs, restoreSnapshot, takeSnapshot } from "./revisions.ts";
import { createScript, newLine, updateScript } from "./scripts.ts";

describe("compareLines", () => {
  it("finds what was removed and added, in order", () => {
    const changes = compareLines(["a", "b", "c", "d"], ["a", "c", "x", "d"], (s) => s);
    expect(changes.map((c) => `${c.kind[0]}${c.item}`)).toEqual(["sa", "rb", "sc", "ax", "sd"]);
  });

  it("puts removed lines before the ones that replaced them", () => {
    const changes = compareLines(["a", "old", "z"], ["a", "new", "z"], (s) => s);
    expect(changes.map((c) => `${c.kind[0]}${c.item}`)).toEqual(["sa", "rold", "anew", "sz"]);
  });

  it("handles empty sides", () => {
    expect(compareLines([], ["a"], (s) => s)).toEqual([{ kind: "added", item: "a" }]);
    expect(compareLines(["a"], [], (s) => s)).toEqual([{ kind: "removed", item: "a" }]);
  });

  it("splits prose into paragraphs", () => {
    expect(paragraphs("One.\n\nTwo.\n")).toEqual(["One.", "Two."]);
  });
});

describe("snapshots", () => {
  beforeEach(async () => {
    await db.delete();
    await db.open();
  });

  it("rolls a draft back, keeping what it said as another snapshot", async () => {
    const scene = { id: "s1", ideaId: "i1" } as Scene;
    const draft = await createScript(scene, { lines: [newLine("action", "First version.")] });
    const saved = await takeSnapshot(draft, "Before the rewrite");
    await updateScript(draft.id, { lines: [newLine("action", "Second version.")] });

    await restoreSnapshot(saved, scene);
    const now = await db.scripts.get(draft.id);
    expect(now?.lines.map((line) => line.text)).toEqual(["First version."]);
    const snapshots = await db.snapshots.where("scriptId").equals(draft.id).toArray();
    expect(snapshots.map((s) => s.lines[0].text).sort()).toEqual(["First version.", "Second version."]);
  });

  it("brings a deleted draft back as a new one", async () => {
    const scene = { id: "s2", ideaId: "i1" } as Scene;
    const draft = await createScript(scene, { prose: "Kept." });
    const saved = await takeSnapshot(draft, "Keep");
    await db.scripts.delete(draft.id);
    const id = await restoreSnapshot(saved, scene);
    expect(id).not.toBe(draft.id);
    expect((await db.scripts.get(id))?.prose).toBe("Kept.");
  });
});
