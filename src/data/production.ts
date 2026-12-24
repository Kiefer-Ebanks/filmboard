// File: production.ts
// The production pack (phase 7, films): what you need to take the story to
// the shoot.
//   - Shots: each scene's shot list, numbered 1A, 1B, 2A... (scene number,
//     then a letter for each shot), with a storyboard frame per shot.
//   - Props: things the story needs on set. Scenes list the ones they use.
//   - Breakdowns: who, where and what each scene needs, and the same the
//     other way round (which scenes each person, place and prop is in).

import { useLiveQuery } from "dexie-react-hooks";
import { positionBetween } from "./beats.ts";
import { db, type Character, type Location, type Prop, type Scene, type Shot } from "./db.ts";
import { deleteRecord, newId, now, saveRecord, updateRecord } from "./records.ts";

// The usual choices, offered as suggestions (you can type your own).
export const SHOT_SIZES = ["EWS", "WS", "FS", "MS", "MCU", "CU", "ECU", "OTS", "POV", "Insert", "Two-shot"];
export const SHOT_SIZE_NAMES: Record<string, string> = {
  EWS: "Extreme wide",
  WS: "Wide",
  FS: "Full",
  MS: "Medium",
  MCU: "Medium close-up",
  CU: "Close-up",
  ECU: "Extreme close-up",
  OTS: "Over the shoulder",
  POV: "Point of view",
  Insert: "Insert (a detail)",
  "Two-shot": "Two people",
};
export const SHOT_ANGLES = ["Eye level", "High", "Low", "Overhead", "Dutch", "Ground level"];
export const SHOT_MOVES = ["Static", "Pan", "Tilt", "Dolly", "Tracking", "Handheld", "Crane", "Zoom", "Steadicam"];

function liveInOrder<T extends { deleted: 0 | 1; position: number }>(rows: T[]): T[] {
  return rows.filter((row) => row.deleted === 0).sort((a, b) => a.position - b.position);
}

function fresh() {
  const time = now();
  return { id: newId(), createdAt: time, updatedAt: time, deleted: 0 as const };
}

// A shot's number: its scene's number, then A, B, C... for its place in the
// scene (after Z comes AA, AB...). Scene 3's second shot is "3B".
export function shotNumber(sceneIndex: number, shotIndex: number): string {
  let letters = "";
  let n = shotIndex;
  do {
    letters = String.fromCharCode(65 + (n % 26)) + letters;
    n = Math.floor(n / 26) - 1;
  } while (n >= 0);
  return `${sceneIndex + 1}${letters}`;
}

// What a shot is called: the name you gave it, or else its automatic number.
// (Shots saved before names existed have no label at all.)
export function shotName(shot: Pick<Shot, "label">, sceneIndex: number, shotIndex: number): string {
  return shot.label?.trim() || shotNumber(sceneIndex, shotIndex);
}

// ---------------------------------------------------------------------------
// Shots
// ---------------------------------------------------------------------------

// React hook: a scene's shots in order.
export function useSceneShots(sceneId: string | undefined): Shot[] | undefined {
  return useLiveQuery(
    async () => (sceneId ? liveInOrder(await db.shots.where("sceneId").equals(sceneId).toArray()) : []),
    [sceneId],
  );
}

// React hook: every shot in an idea (each scene's in order).
export function useIdeaShots(ideaId: string | undefined): Shot[] | undefined {
  return useLiveQuery(
    async () => (ideaId ? liveInOrder(await db.shots.where("ideaId").equals(ideaId).toArray()) : []),
    [ideaId],
  );
}

// Add a shot at the end of a scene's list. A new shot starts with the
// scene's cast in it, since that's usually who's on screen.
export async function createShot(scene: Scene, input: Partial<Pick<Shot, "size" | "description">> = {}) {
  const existing = liveInOrder(await db.shots.where("sceneId").equals(scene.id).toArray());
  return saveRecord<Shot>("shots", {
    ...fresh(),
    ideaId: scene.ideaId,
    sceneId: scene.id,
    position: positionBetween(existing.at(-1)?.position, undefined),
    label: "",
    size: input.size ?? "",
    angle: "",
    movement: "",
    lens: "",
    description: input.description ?? "",
    characterIds: [...scene.characterIds],
    image: "",
    strokes: [],
    done: 0,
  });
}

export function updateShot(id: string, changes: Partial<Omit<Shot, "id" | "createdAt" | "ideaId" | "sceneId">>) {
  return updateRecord<Shot>("shots", id, changes);
}

export function deleteShot(id: string) {
  return deleteRecord("shots", id);
}

// Move a shot to index `toIndex` of its scene's list (after a drag).
export async function moveShot(sceneId: string, shotId: string, toIndex: number): Promise<void> {
  const shots = liveInOrder(await db.shots.where("sceneId").equals(sceneId).toArray());
  const moving = shots.find((shot) => shot.id === shotId);
  if (!moving || shots.indexOf(moving) === toIndex) return;
  const others = shots.filter((shot) => shot.id !== shotId);
  await updateShot(shotId, { position: positionBetween(others[toIndex - 1]?.position, others[toIndex]?.position) });
}

// ---------------------------------------------------------------------------
// Props
// ---------------------------------------------------------------------------

export function useProps(ideaId: string | undefined): Prop[] | undefined {
  return useLiveQuery(
    async () => (ideaId ? liveInOrder(await db.props.where("ideaId").equals(ideaId).toArray()) : []),
    [ideaId],
  );
}

export async function createProp(ideaId: string, name: string): Promise<Prop> {
  const existing = liveInOrder(await db.props.where("ideaId").equals(ideaId).toArray());
  return saveRecord<Prop>("props", {
    ...fresh(),
    ideaId,
    position: positionBetween(existing.at(-1)?.position, undefined),
    name: name.trim(),
    notes: "",
  });
}

export function updateProp(id: string, changes: Partial<Pick<Prop, "name" | "notes">>) {
  return updateRecord<Prop>("props", id, changes);
}

// Remove a prop. Scenes that listed it simply stop showing it.
export function deleteProp(id: string) {
  return deleteRecord("props", id);
}

// ---------------------------------------------------------------------------
// Breakdowns
// ---------------------------------------------------------------------------

// What one scene needs: its cast, location and props, and how many shots.
export type SceneBreakdown = {
  scene: Scene;
  number: number; // 1, 2, 3... in telling order
  cast: Character[];
  location: Location | undefined;
  props: Prop[];
  shots: number;
};

export function breakdownByScene(
  scenes: Scene[], // in telling order
  cast: Character[],
  locations: Location[],
  props: Prop[],
  shots: Shot[],
): SceneBreakdown[] {
  return scenes.map((scene, i) => ({
    scene,
    number: i + 1,
    cast: cast.filter((c) => scene.characterIds.includes(c.id)),
    location: locations.find((l) => l.id === scene.locationId),
    props: props.filter((p) => scene.propIds.includes(p.id)),
    shots: shots.filter((shot) => shot.sceneId === scene.id).length,
  }));
}

// The other way round: for each person, place or prop, the scene numbers
// it's in. Things in no scene are listed too, with no numbers.
export function scenesFor<T extends { id: string }>(
  things: T[],
  scenes: Scene[],
  isIn: (scene: Scene, thing: T) => boolean,
): { thing: T; numbers: number[] }[] {
  return things.map((thing) => ({
    thing,
    numbers: scenes.flatMap((scene, i) => (isIn(scene, thing) ? [i + 1] : [])),
  }));
}

// "1, 3-5, 9" from [1, 3, 4, 5, 9]: runs of scene numbers shortened.
export function numberRuns(numbers: number[]): string {
  const runs: string[] = [];
  for (let i = 0; i < numbers.length; i++) {
    let j = i;
    while (j + 1 < numbers.length && numbers[j + 1] === numbers[j] + 1) j++;
    runs.push(j > i ? `${numbers[i]}-${numbers[j]}` : `${numbers[i]}`);
    i = j;
  }
  return runs.join(", ");
}
