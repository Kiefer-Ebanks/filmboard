// File: scenes.ts
// Reading and changing an idea's scenes (in telling order), locations,
// threads (subplots) and scene reference pictures.
//
// The pure helpers near the bottom (sceneHeading, storyVsTelling,
// scenesPerBeat, toggled) don't touch the database, so they're easy to test.

import { useLiveQuery } from "dexie-react-hooks";
import { positionBetween } from "./beats.ts";
import { CHARACTER_COLORS } from "./characters.ts";
import {
  db,
  type Beat,
  type Location,
  type LocationSetting,
  type Scene,
  type ScenePicture,
  type SceneStatus,
  type StoryEvent,
  type Thread,
} from "./db.ts";
import { deleteRecord, newId, now, saveRecord, updateRecord } from "./records.ts";

// The statuses in order, with a short word for each.
export const SCENE_STATUSES: { status: SceneStatus; label: string }[] = [
  { status: "idea", label: "Idea" },
  { status: "outlined", label: "Outlined" },
  { status: "drafted", label: "Drafted" },
  { status: "revised", label: "Revised" },
  { status: "locked", label: "Locked" },
];

// Times of day offered for a scene heading. You can type your own too.
export const TIMES_OF_DAY = ["DAY", "NIGHT", "MORNING", "EVENING", "DAWN", "DUSK", "CONTINUOUS", "LATER"];

// Live (not deleted) records, sorted by position.
function liveInOrder<T extends { deleted: 0 | 1; position: number }>(rows: T[]): T[] {
  return rows.filter((row) => row.deleted === 0).sort((a, b) => a.position - b.position);
}

// A record's shared fields, filled in for a new record.
function fresh() {
  const time = now();
  return { id: newId(), createdAt: time, updatedAt: time, deleted: 0 as const };
}

// ---------------------------------------------------------------------------
// Scenes
// ---------------------------------------------------------------------------

export async function scenesOf(ideaId: string): Promise<Scene[]> {
  return liveInOrder(await db.scenes.where("ideaId").equals(ideaId).toArray());
}

// React hook: an idea's scenes in telling order (undefined while loading).
export function useScenes(ideaId: string | undefined): Scene[] | undefined {
  return useLiveQuery(async () => (ideaId ? scenesOf(ideaId) : []), [ideaId]);
}

// React hook: one scene (null if not found, undefined while loading).
export function useScene(id: string | undefined): Scene | null | undefined {
  return useLiveQuery(async () => {
    if (!id) return null;
    const scene = await db.scenes.get(id);
    return scene && scene.deleted === 0 ? scene : null;
  }, [id]);
}

// Add a scene at the end of the telling order (or at `atIndex`).
export async function createScene(
  ideaId: string,
  input: Partial<Pick<Scene, "title" | "summary" | "beatId" | "characterIds" | "eventIds">> & { atIndex?: number },
): Promise<Scene> {
  const scenes = await scenesOf(ideaId);
  const at = input.atIndex ?? scenes.length;
  return saveRecord<Scene>("scenes", {
    ...fresh(),
    ideaId,
    position: positionBetween(scenes[at - 1]?.position, scenes[at]?.position),
    title: (input.title ?? "").trim(),
    summary: input.summary ?? "",
    whyItMatters: "",
    status: "idea",
    beatId: input.beatId ?? null,
    locationId: null,
    timeOfDay: "",
    characterIds: input.characterIds ?? [],
    eventIds: input.eventIds ?? [],
    threadIds: [],
    scriptId: null,
    propIds: [],
  });
}

export function updateScene(id: string, changes: Partial<Omit<Scene, "id" | "createdAt" | "ideaId">>) {
  return updateRecord<Scene>("scenes", id, changes);
}

// Add an id to one of a scene's lists, or take it out if it's there (a
// chip tap). It reads the scene fresh inside the save, so two quick taps
// each count, instead of the second working from the list before the first.
export async function toggleSceneLink(
  sceneId: string,
  list: "characterIds" | "eventIds" | "threadIds" | "propIds",
  id: string,
): Promise<void> {
  await db.transaction("rw", [db.scenes, db.outbox], async () => {
    const scene = await db.scenes.get(sceneId);
    if (scene) await updateScene(sceneId, { [list]: toggled(scene[list], id) });
  });
}

// Add an id to one of a scene's lists, if it isn't there already (e.g. a
// character who speaks in the script but wasn't in the scene yet).
export async function addSceneLink(
  sceneId: string,
  list: "characterIds" | "eventIds" | "threadIds" | "propIds",
  id: string,
): Promise<void> {
  await db.transaction("rw", [db.scenes, db.outbox], async () => {
    const scene = await db.scenes.get(sceneId);
    if (scene && !scene[list].includes(id)) await updateScene(sceneId, { [list]: [...scene[list], id] });
  });
}

// Tag a timeline event with a thread, or untag it (same idea as toggleSceneLink).
export async function toggleEventThread(eventId: string, threadId: string): Promise<void> {
  await db.transaction("rw", [db.events, db.outbox], async () => {
    const event = await db.events.get(eventId);
    if (event)
      await updateRecord<StoryEvent>("events", eventId, { threadIds: toggled(event.threadIds ?? [], threadId) });
  });
}

// Make a scene that shows a timeline event, with the event's characters in it.
export async function sceneFromEvent(event: StoryEvent): Promise<Scene> {
  const links = await db.event_participants.where("eventId").equals(event.id).toArray();
  return createScene(event.ideaId, {
    title: event.title,
    summary: event.summary,
    eventIds: [event.id],
    characterIds: [...new Set(links.filter((link) => link.deleted === 0).map((link) => link.characterId))],
  });
}

// Remove a scene and its pictures.
export async function deleteScene(id: string): Promise<void> {
  const pictures = await db.scene_pictures.where("sceneId").equals(id).toArray();
  for (const picture of pictures) if (picture.deleted === 0) await deleteRecord("scene_pictures", picture.id);
  await deleteRecord("scenes", id);
}

// Move a scene to index `toIndex` of the telling order (after a drag).
export async function moveScene(ideaId: string, sceneId: string, toIndex: number): Promise<void> {
  const scenes = await scenesOf(ideaId);
  const moving = scenes.find((scene) => scene.id === sceneId);
  if (!moving || scenes.indexOf(moving) === toIndex) return;
  const others = scenes.filter((scene) => scene.id !== sceneId);
  await updateScene(sceneId, { position: positionBetween(others[toIndex - 1]?.position, others[toIndex]?.position) });
}

// ---------------------------------------------------------------------------
// Locations
// ---------------------------------------------------------------------------

export function useLocations(ideaId: string | undefined): Location[] | undefined {
  return useLiveQuery(
    async () => (ideaId ? liveInOrder(await db.locations.where("ideaId").equals(ideaId).toArray()) : []),
    [ideaId],
  );
}

export async function createLocation(
  ideaId: string,
  name: string,
  setting: LocationSetting = "INT",
): Promise<Location> {
  const existing = liveInOrder(await db.locations.where("ideaId").equals(ideaId).toArray());
  return saveRecord<Location>("locations", {
    ...fresh(),
    ideaId,
    position: positionBetween(existing.at(-1)?.position, undefined),
    name: name.trim(),
    setting,
    description: "",
    photo: "",
  });
}

export function updateLocation(
  id: string,
  changes: Partial<Pick<Location, "name" | "setting" | "description" | "photo">>,
) {
  return updateRecord<Location>("locations", id, changes);
}

// Remove a location. Scenes set there just show no location afterwards.
export function deleteLocation(id: string) {
  return deleteRecord("locations", id);
}

// ---------------------------------------------------------------------------
// Threads (subplots)
// ---------------------------------------------------------------------------

export function useThreads(ideaId: string | undefined): Thread[] | undefined {
  return useLiveQuery(
    async () => (ideaId ? liveInOrder(await db.threads.where("ideaId").equals(ideaId).toArray()) : []),
    [ideaId],
  );
}

// Add a thread. Each new one gets the next colour, skipping the first
// (purple), which already means "interaction" on the arc timeline.
export async function createThread(ideaId: string, name: string): Promise<Thread> {
  const existing = liveInOrder(await db.threads.where("ideaId").equals(ideaId).toArray());
  const colors = CHARACTER_COLORS.slice(1);
  return saveRecord<Thread>("threads", {
    ...fresh(),
    ideaId,
    position: positionBetween(existing.at(-1)?.position, undefined),
    name: name.trim(),
    color: colors[existing.length % colors.length],
  });
}

export function updateThread(id: string, changes: Partial<Pick<Thread, "name" | "color">>) {
  return updateRecord<Thread>("threads", id, changes);
}

export function deleteThread(id: string) {
  return deleteRecord("threads", id);
}

// ---------------------------------------------------------------------------
// Scene reference pictures
// ---------------------------------------------------------------------------

export function useScenePictures(sceneId: string | undefined): ScenePicture[] | undefined {
  return useLiveQuery(
    async () => (sceneId ? liveInOrder(await db.scene_pictures.where("sceneId").equals(sceneId).toArray()) : []),
    [sceneId],
  );
}

export async function addScenePicture(
  ideaId: string,
  sceneId: string,
  image: string,
  strokes: unknown[] = [],
): Promise<ScenePicture> {
  const existing = liveInOrder(await db.scene_pictures.where("sceneId").equals(sceneId).toArray());
  return saveRecord<ScenePicture>("scene_pictures", {
    ...fresh(),
    ideaId,
    sceneId,
    position: positionBetween(existing.at(-1)?.position, undefined),
    image,
    strokes,
    caption: "",
  });
}

export function updateScenePicture(id: string, changes: Partial<Pick<ScenePicture, "image" | "strokes" | "caption">>) {
  return updateRecord<ScenePicture>("scene_pictures", id, changes);
}

export function deleteScenePicture(id: string) {
  return deleteRecord("scene_pictures", id);
}

// ---------------------------------------------------------------------------
// Pure helpers
// ---------------------------------------------------------------------------

// A list with `id` added, or taken out if it's already there (for chips).
export function toggled(list: string[], id: string): string[] {
  return list.includes(id) ? list.filter((item) => item !== id) : [...list, id];
}

// A screenplay scene heading, e.g. "INT. LIFEGUARD TOWER - DAY".
// Returns "" when the scene has no location yet.
export function sceneHeading(scene: Pick<Scene, "timeOfDay">, location: Location | undefined): string {
  if (!location) return "";
  const place = `${location.setting}. ${location.name.toUpperCase()}`;
  return scene.timeOfDay ? `${place} - ${scene.timeOfDay.toUpperCase()}` : place;
}

// How the telling order (scenes) lines up with the story order (events).
// For each scene: the timeline positions (0 = first event) of the events it
// shows, and whether it's a FLASHBACK, which means it shows something that
// happened before an event an earlier scene already showed.
export function storyVsTelling(
  scenes: Scene[],
  events: StoryEvent[],
): { scene: Scene; eventIndexes: number[]; flashback: boolean }[] {
  const order = new Map(events.map((event, i) => [event.id, i]));
  let latestShown = -1;
  return scenes.map((scene) => {
    const eventIndexes = scene.eventIds
      .filter((id) => order.has(id))
      .map((id) => order.get(id)!)
      .sort((a, b) => a - b);
    const flashback = eventIndexes.length > 0 && eventIndexes[0] < latestShown;
    if (eventIndexes.length > 0) latestShown = Math.max(latestShown, eventIndexes.at(-1)!);
    return { scene, eventIndexes, flashback };
  });
}

// How many scenes are filed under each beat (beats with none get 0).
export function scenesPerBeat(beats: Beat[], scenes: Scene[]): Map<string, number> {
  const counts = new Map(beats.map((beat) => [beat.id, 0]));
  for (const scene of scenes) {
    if (scene.beatId && counts.has(scene.beatId)) counts.set(scene.beatId, counts.get(scene.beatId)! + 1);
  }
  return counts;
}
