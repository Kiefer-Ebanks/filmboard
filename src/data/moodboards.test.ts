// File: moodboards.test.ts
// Tests for saving mood boards: erased shapes aren't stored, pictures are
// stored once and removed when they leave the board.

import { beforeEach, describe, expect, it } from "vitest";
import { db } from "./db.ts";
import { createIdea } from "./ideas.ts";
import { picturesOf, saveMoodBoard } from "./moodboards.ts";

beforeEach(async () => {
  await Promise.all(db.tables.map((table) => table.clear()));
});

const picture = { id: "pic1", mimeType: "image/png", dataURL: "data:image/png;base64,AAAA" };

describe("mood boards", () => {
  it("stores the board under the idea's id, without erased shapes", async () => {
    const idea = await createIdea({ title: "T" });
    await saveMoodBoard(idea.id, [{ id: "a" }, { id: "b", isDeleted: true }], "#ffffff", {});
    const board = await db.moodboards.get(idea.id);
    expect(board!.elements).toEqual([{ id: "a" }]);
  });

  it("doesn't re-save a board that hasn't changed", async () => {
    const idea = await createIdea({ title: "T" });
    await saveMoodBoard(idea.id, [{ id: "a" }], "#ffffff", {});
    expect(await saveMoodBoard(idea.id, [{ id: "a" }], "#ffffff", {})).toBe(false);
    expect(await saveMoodBoard(idea.id, [{ id: "a" }], "#fff3bf", {})).toBe(true);
  });

  it("stores a picture once, and removes it when its box is erased", async () => {
    const idea = await createIdea({ title: "T" });
    const box = { id: "img", type: "image", fileId: "pic1" };
    await saveMoodBoard(idea.id, [box], "#ffffff", { pic1: picture });
    await saveMoodBoard(idea.id, [box, { id: "c" }], "#ffffff", { pic1: picture });
    expect((await picturesOf(idea.id)).map((file) => file.dataUrl)).toEqual([picture.dataURL]);

    await saveMoodBoard(idea.id, [{ ...box, isDeleted: true }], "#ffffff", { pic1: picture });
    expect(await picturesOf(idea.id)).toEqual([]);

    // Undo brings the box back: the picture is stored again.
    await saveMoodBoard(idea.id, [box], "#ffffff", { pic1: picture });
    expect(await picturesOf(idea.id)).toHaveLength(1);
  });
});
