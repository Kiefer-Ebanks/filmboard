// Tests for the production pack: shot numbers, shots and breakdowns.
import { beforeEach, describe, expect, it } from "vitest";
import { db, type Character, type Scene } from "./db.ts";
import { createShot, moveShot, numberRuns, scenesFor, shotName, shotNumber } from "./production.ts";

describe("shotNumber", () => {
  it("numbers shots by scene, then letter", () => {
    expect(shotNumber(0, 0)).toBe("1A");
    expect(shotNumber(2, 1)).toBe("3B");
    expect(shotNumber(0, 25)).toBe("1Z");
    expect(shotNumber(0, 26)).toBe("1AA");
  });
});

describe("shotName", () => {
  it("uses your own name, or else the automatic number", () => {
    expect(shotName({ label: "2" }, 0, 1)).toBe("2");
    expect(shotName({ label: " " }, 0, 1)).toBe("1B");
  });
});

describe("numberRuns", () => {
  it("shortens runs of scene numbers", () => {
    expect(numberRuns([1, 3, 4, 5, 9])).toBe("1, 3-5, 9");
    expect(numberRuns([])).toBe("");
  });
});

describe("scenesFor", () => {
  it("lists the scenes each person is in", () => {
    const scenes = [{ characterIds: ["j"] }, { characterIds: [] }, { characterIds: ["j"] }] as unknown as Scene[];
    const cast = [{ id: "j" }, { id: "t" }] as Character[];
    const rows = scenesFor(cast, scenes, (scene, c) => scene.characterIds.includes(c.id));
    expect(rows.map((row) => row.numbers)).toEqual([[1, 3], []]);
  });
});

describe("shots", () => {
  beforeEach(async () => {
    await db.delete();
    await db.open();
  });

  it("start with the scene's cast and can be reordered", async () => {
    const scene = { id: "s", ideaId: "i", characterIds: ["j"] } as Scene;
    const a = await createShot(scene, { size: "WS" });
    const b = await createShot(scene, { size: "CU" });
    expect(a.characterIds).toEqual(["j"]);
    await moveShot("s", b.id, 0);
    const order = (await db.shots.toArray()).sort((x, y) => x.position - y.position).map((shot) => shot.size);
    expect(order).toEqual(["CU", "WS"]);
  });
});
