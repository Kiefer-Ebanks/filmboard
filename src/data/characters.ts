// File: characters.ts
// Reading and changing an idea's cast, and who takes part in which event.
//
// Characters are in the cast list in "position" order (same scheme as beats).
// An event participant links one character to one timeline event; the arc
// timeline (phase 3) is drawn from these links.

import { useLiveQuery } from "dexie-react-hooks";
import { positionBetween } from "./beats.ts";
import { db, type Character, type EventParticipant } from "./db.ts";
import { deleteRecord, newId, now, saveRecord, updateRecord } from "./records.ts";

// Roles offered when you make a character. You can also type your own.
export const ROLES = [
  "Protagonist",
  "Antagonist",
  "Deuteragonist",
  "Love interest",
  "Mentor",
  "Ally",
  "Foil",
  "Supporting",
];

// Character colours: distinct from each other, and readable as text on white.
// The first is the app's purple, which the plan lets characters use too.
export const CHARACTER_COLORS = [
  "#5b5bd6", // purple
  "#d6455b", // red
  "#1f8a70", // green
  "#e07b00", // orange
  "#2f7fd1", // blue
  "#b4489a", // magenta
  "#7a6a00", // olive
  "#5f6b7a", // slate
];

// All live characters of an idea, in cast order.
export async function charactersOf(ideaId: string): Promise<Character[]> {
  const cast = await db.characters.where("ideaId").equals(ideaId).toArray();
  return cast.filter((character) => character.deleted === 0).sort((a, b) => a.position - b.position);
}

// React hook: an idea's cast (undefined while loading).
export function useCharacters(ideaId: string | undefined): Character[] | undefined {
  return useLiveQuery(async () => (ideaId ? charactersOf(ideaId) : []), [ideaId]);
}

// React hook: one character (null if not found, undefined while loading).
export function useCharacter(id: string | undefined): Character | null | undefined {
  return useLiveQuery(async () => {
    if (!id) return null;
    const character = await db.characters.get(id);
    return character && character.deleted === 0 ? character : null;
  }, [id]);
}

// Add a character to the end of the cast. Each new character gets the next
// colour in the list, so a fresh cast is easy to tell apart.
export async function createCharacter(ideaId: string, input: { name: string; role?: string }): Promise<Character> {
  const cast = await charactersOf(ideaId);
  const time = now();
  return saveRecord<Character>("characters", {
    id: newId(),
    createdAt: time,
    updatedAt: time,
    deleted: 0,
    ideaId,
    position: positionBetween(cast.at(-1)?.position, undefined),
    name: input.name.trim(),
    role: input.role ?? "",
    color: CHARACTER_COLORS[cast.length % CHARACTER_COLORS.length],
    description: "",
    want: "",
    need: "",
    flaw: "",
    secret: "",
    voice: "",
    arcStart: "",
    arcEnd: "",
    portrait: "",
    portraitStrokes: [],
    boardX: null,
    boardY: null,
  });
}

export function updateCharacter(id: string, changes: Partial<Omit<Character, "id" | "createdAt" | "ideaId">>) {
  return updateRecord<Character>("characters", id, changes);
}

// Remove a character, and with them their places on events and their
// relationship lines (which would point at nobody otherwise).
export async function deleteCharacter(id: string): Promise<void> {
  const links = await db.event_participants.where("characterId").equals(id).toArray();
  for (const link of links) if (link.deleted === 0) await deleteRecord("event_participants", link.id);
  const character = await db.characters.get(id);
  if (character) {
    const lines = await db.relationships.where("ideaId").equals(character.ideaId).toArray();
    for (const line of lines) {
      if (line.deleted === 0 && (line.fromId === id || line.toId === id)) await deleteRelationshipLine(line.id);
    }
  }
  await deleteRecord("characters", id);
}

// Remove a relationship line and its changes over time.
export async function deleteRelationshipLine(id: string): Promise<void> {
  const changes = await db.relationship_changes.where("relationshipId").equals(id).toArray();
  for (const change of changes) if (change.deleted === 0) await deleteRecord("relationship_changes", change.id);
  await deleteRecord("relationships", id);
}

// ---------------------------------------------------------------------------
// Who's in which event
// ---------------------------------------------------------------------------

// All live event participants of an idea. If two devices put the same
// character on the same event while offline, both links exist; only the
// first is kept here, so the character shows once.
export async function participantsOf(ideaId: string): Promise<EventParticipant[]> {
  const links = await db.event_participants.where("ideaId").equals(ideaId).toArray();
  const seen = new Set<string>();
  return links
    .filter((link) => link.deleted === 0)
    .sort((a, b) => a.createdAt.localeCompare(b.createdAt))
    .filter((link) => {
      const key = `${link.eventId}/${link.characterId}`;
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    });
}

// React hook: every event participant of an idea (undefined while loading).
export function useParticipants(ideaId: string | undefined): EventParticipant[] | undefined {
  return useLiveQuery(async () => (ideaId ? participantsOf(ideaId) : []), [ideaId]);
}

// Put a character on an event (does nothing if they're already on it).
export async function addParticipant(ideaId: string, eventId: string, characterId: string): Promise<void> {
  const existing = (await participantsOf(ideaId)).find(
    (link) => link.eventId === eventId && link.characterId === characterId,
  );
  if (existing) return;
  const time = now();
  await saveRecord<EventParticipant>("event_participants", {
    id: newId(),
    createdAt: time,
    updatedAt: time,
    deleted: 0,
    ideaId,
    eventId,
    characterId,
    arcNote: "",
    emotion: null,
  });
}

// Take a character off an event (every copy of the link, see participantsOf).
export async function removeParticipant(eventId: string, characterId: string): Promise<void> {
  const links = await db.event_participants.where("eventId").equals(eventId).toArray();
  for (const link of links) {
    if (link.deleted === 0 && link.characterId === characterId) await deleteRecord("event_participants", link.id);
  }
}

export function updateParticipant(id: string, changes: Partial<Pick<EventParticipant, "arcNote" | "emotion">>) {
  return updateRecord<EventParticipant>("event_participants", id, changes);
}
