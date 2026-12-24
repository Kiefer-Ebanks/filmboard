// Tests for the continuity checks.
import { describe, expect, it } from "vitest";
import { continuityChecks } from "./continuity.ts";
import type { Beat, Character, Scene, Script, StoryEvent, Thread } from "./db.ts";

const character = (id: string, name: string) => ({ id, name }) as Character;
const scene = (id: string, characterIds: string[], extra: Partial<Scene> = {}) =>
  ({ id, title: id, characterIds, eventIds: [], threadIds: [], beatId: null, scriptId: null, ...extra }) as Scene;

function run(input: Partial<Parameters<typeof continuityChecks>[0]>) {
  return continuityChecks({
    ideaId: "i",
    scenes: [],
    scripts: [],
    cast: [],
    beats: [],
    events: [],
    threads: [],
    ...input,
  }).map((check) => check.text);
}

describe("continuityChecks", () => {
  it("spots a speaker who isn't in the scene, or isn't in the cast", () => {
    const cast = [character("j", "Jess")];
    const scripts = [
      {
        id: "d",
        sceneId: "s1",
        lines: [
          { id: "1", type: "character", text: "Jess", characterId: "j" },
          { id: "2", type: "character", text: "Bob", characterId: null },
        ],
      } as Script,
    ];
    expect(run({ cast, scripts, scenes: [scene("s1", [])] })).toEqual([
      "Jess speaks in scene 1 (s1) but isn't listed in that scene.",
      "“BOB” speaks in scene 1 (s1) but isn't in the cast.",
    ]);
  });

  it("spots beats with no scenes and unshown events", () => {
    const beats = [
      { id: "b1", title: "Midpoint" },
      { id: "b2", title: "Finale" },
    ] as Beat[];
    const events = [
      { id: "e1", title: "Storm", offscreen: 0 },
      { id: "e2", title: "Backstory", offscreen: 1 },
    ] as StoryEvent[];
    expect(run({ beats, events, scenes: [scene("s1", [], { beatId: "b1" })] })).toEqual([
      "The beat “Finale” has no scenes yet.",
      "1 timeline event isn't in any scene: “Storm”. (Mark an event off-screen if that's on purpose.)",
    ]);
  });

  it("spots a character or thread that disappears for a long stretch", () => {
    const cast = [character("j", "Jess"), character("t", "Theo"), character("m", "Mum")];
    const threads = [{ id: "r", name: "Romance" }] as Thread[];
    // Jess is in scenes 1 and 6 only; Theo is in every scene; Mum in none.
    const scenes = ["a", "b", "c", "d", "e", "f"].map((id, i) =>
      scene(id, i === 0 || i === 5 ? ["j", "t"] : ["t"], { threadIds: i === 0 || i === 5 ? ["r"] : [] }),
    );
    expect(run({ cast, threads, scenes })).toEqual([
      "Jess disappears for scenes 2 to 5 (4 of 6 scenes).",
      "Mum isn't in any scene yet.",
      "The thread “Romance” goes quiet for scenes 2 to 5.",
    ]);
  });
});
