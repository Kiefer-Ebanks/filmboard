// File: continuity.ts
// Continuity checks: things in the story that are probably mistakes, worked
// out from what's already there. Nothing is stored; the list is made fresh
// each time from the scenes, drafts, cast, beats, events and threads.
//
// The checks:
//   - someone speaks in a scene they aren't in
//   - a speaker's name isn't anyone in the cast
//   - a beat on the roadmap has no scenes
//   - a character vanishes for a long stretch (40% of the scenes or more)
//   - a thread (subplot) goes quiet for a long stretch
//   - someone in the cast isn't in any scene
//   - timeline events that no scene shows

import type { Beat, Character, Scene, Script, StoryEvent, Thread } from "./db.ts";
import { chosenScript } from "./scripts.ts";

export type Check = {
  id: string; // stays the same while the problem does (used as a React key)
  text: string;
  link: { to: string; label: string }; // where to go to fix it
};

// How long a gap counts as "disappearing": this share of all scenes.
const LONG_GAP = 0.4;
// Gaps aren't checked in a story with fewer scenes than this.
const MIN_SCENES_FOR_GAPS = 5;

// Scene numbers as people say them: "scene 4" or "scenes 4 to 7".
function sceneRange(from: number, to: number): string {
  return from === to ? `scene ${from + 1}` : `scenes ${from + 1} to ${to + 1}`;
}

// The longest run of scenes (by index) between two scenes in `present`.
// Returns null if there's no such gap of at least `min` scenes.
function longestGap(present: number[], min: number): { from: number; to: number } | null {
  let best: { from: number; to: number } | null = null;
  for (let k = 1; k < present.length; k++) {
    const from = present[k - 1] + 1;
    const to = present[k] - 1;
    if (to - from + 1 >= min && (!best || to - from > best.to - best.from)) best = { from, to };
  }
  return best;
}

export function continuityChecks(input: {
  ideaId: string;
  scenes: Scene[]; // in telling order
  scripts: Script[];
  cast: Character[];
  beats: Beat[];
  events: StoryEvent[];
  threads: Thread[];
}): Check[] {
  const { ideaId, scenes, scripts, cast, beats, events, threads } = input;
  const checks: Check[] = [];
  const base = `/ideas/${ideaId}`;
  const sceneLink = (scene: Scene, index: number, write = false) => ({
    to: `${base}/scenes/s/${scene.id}${write ? "?tab=write" : ""}`,
    label: `Scene ${index + 1}`,
  });
  const name = (scene: Scene) => scene.title || "Untitled scene";

  // --- Speakers, from the draft that counts in each scene ---
  scenes.forEach((scene, index) => {
    const draft = chosenScript(scene, scripts);
    if (!draft) return;
    const seen = new Set<string>(); // report each speaker once per scene
    for (const line of draft.lines) {
      if (line.type !== "character" || !line.text.trim()) continue;
      if (line.characterId) {
        const who = cast.find((c) => c.id === line.characterId);
        if (who && !scene.characterIds.includes(who.id) && !seen.has(who.id)) {
          seen.add(who.id);
          checks.push({
            id: `speaker-${scene.id}-${who.id}`,
            text: `${who.name} speaks in scene ${index + 1} (${name(scene)}) but isn't listed in that scene.`,
            link: sceneLink(scene, index),
          });
        }
      } else {
        const typed = line.text.trim().toUpperCase();
        if (seen.has(typed)) continue;
        seen.add(typed);
        checks.push({
          id: `unknown-${scene.id}-${typed}`,
          text: `“${typed}” speaks in scene ${index + 1} (${name(scene)}) but isn't in the cast.`,
          link: sceneLink(scene, index, true),
        });
      }
    }
  });

  // --- Beats with no scenes (once there are scenes at all) ---
  if (scenes.length > 0) {
    for (const beat of beats) {
      if (!scenes.some((scene) => scene.beatId === beat.id)) {
        checks.push({
          id: `beat-${beat.id}`,
          text: `The beat “${beat.title || "Untitled"}” has no scenes yet.`,
          link: { to: `${base}/roadmap`, label: "Roadmap" },
        });
      }
    }
  }

  // --- Long absences: characters and threads ---
  const min = Math.ceil(scenes.length * LONG_GAP);
  for (const character of cast) {
    const present = scenes.flatMap((scene, i) => (scene.characterIds.includes(character.id) ? [i] : []));
    if (present.length === 0) {
      if (scenes.length >= 3) {
        checks.push({
          id: `unused-${character.id}`,
          text: `${character.name} isn't in any scene yet.`,
          link: { to: `${base}/cast/c/${character.id}`, label: character.name },
        });
      }
      continue;
    }
    if (scenes.length < MIN_SCENES_FOR_GAPS) continue;
    const gap = longestGap(present, min);
    if (gap) {
      checks.push({
        id: `gap-${character.id}`,
        text: `${character.name} disappears for ${sceneRange(gap.from, gap.to)} (${gap.to - gap.from + 1} of ${scenes.length} scenes).`,
        link: { to: `${base}/cast/c/${character.id}`, label: character.name },
      });
    }
  }
  if (scenes.length >= MIN_SCENES_FOR_GAPS) {
    for (const thread of threads) {
      const present = scenes.flatMap((scene, i) => (scene.threadIds.includes(thread.id) ? [i] : []));
      const gap = longestGap(present, min);
      if (gap) {
        checks.push({
          id: `thread-${thread.id}`,
          text: `The thread “${thread.name}” goes quiet for ${sceneRange(gap.from, gap.to)}.`,
          link: { to: `${base}/scenes/threads`, label: "Threads" },
        });
      }
    }
  }

  // --- Timeline events no scene shows (once there are scenes) ---
  if (scenes.length > 0) {
    const shown = new Set(scenes.flatMap((scene) => scene.eventIds));
    const missing = events.filter((event) => event.offscreen === 0 && !shown.has(event.id));
    if (missing.length > 0) {
      const names = missing.slice(0, 3).map((event) => `“${event.title || "Untitled"}”`);
      const more = missing.length > 3 ? ` and ${missing.length - 3} more` : "";
      checks.push({
        id: "events-unshown",
        text: `${missing.length === 1 ? "1 timeline event isn't" : `${missing.length} timeline events aren't`} in any scene: ${names.join(", ")}${more}. (Mark an event off-screen if that's on purpose.)`,
        link: { to: `${base}/timeline`, label: "Timeline" },
      });
    }
  }

  return checks;
}
