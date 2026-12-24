// File: relationships.ts
// The relationship board's data: lines between two characters, each with a
// type ("rivals") and a note, plus changes pinned to timeline events
// ("from the rip rescue on, they're friends").
//
// The pure helpers at the bottom (relationshipAt, sharedEvents,
// suggestedPairs) don't touch the database, so they're easy to test.

import { useLiveQuery } from "dexie-react-hooks";
import { db, type EventParticipant, type Relationship, type RelationshipChange, type StoryEvent } from "./db.ts";
import { deleteRecord, newId, now, saveRecord, updateRecord } from "./records.ts";

// The built-in types, and how each line is drawn. Any other type you type
// in is drawn with the "custom" style.
export type LineStyle = { color: string; width: number; dash?: string };
export const RELATIONSHIP_TYPES: { type: string; style: LineStyle }[] = [
  { type: "family", style: { color: "#1f8a70", width: 4 } },
  { type: "love", style: { color: "#d6455b", width: 4 } },
  { type: "friends", style: { color: "#2f7fd1", width: 3 } },
  { type: "allies", style: { color: "#2f7fd1", width: 2, dash: "10 5" } },
  { type: "rivals", style: { color: "#e07b00", width: 3, dash: "2 6" } },
  { type: "enemies", style: { color: "#b3261e", width: 5 } },
  { type: "mentor", style: { color: "#7a6a00", width: 3 } },
  { type: "secret", style: { color: "#5f6b7a", width: 2, dash: "6 6" } },
];
const CUSTOM_STYLE: LineStyle = { color: "#5b5bd6", width: 2.5 };

export function styleOf(type: string): LineStyle {
  return RELATIONSHIP_TYPES.find((t) => t.type === type.toLowerCase())?.style ?? CUSTOM_STYLE;
}

// ---------------------------------------------------------------------------
// Reading and changing
// ---------------------------------------------------------------------------

// React hook: an idea's relationship lines (undefined while loading).
export function useRelationships(ideaId: string | undefined): Relationship[] | undefined {
  return useLiveQuery(async () => {
    if (!ideaId) return [];
    const lines = await db.relationships.where("ideaId").equals(ideaId).toArray();
    return lines.filter((line) => line.deleted === 0).sort((a, b) => a.createdAt.localeCompare(b.createdAt));
  }, [ideaId]);
}

// React hook: every relationship change of an idea (undefined while loading).
export function useRelationshipChanges(ideaId: string | undefined): RelationshipChange[] | undefined {
  return useLiveQuery(async () => {
    if (!ideaId) return [];
    const changes = await db.relationship_changes.where("ideaId").equals(ideaId).toArray();
    return changes.filter((change) => change.deleted === 0);
  }, [ideaId]);
}

// Draw a line between two characters. If they already have one, that one is
// returned instead, so there's only ever one line per pair.
export async function createRelationship(
  ideaId: string,
  fromId: string,
  toId: string,
  type = "friends",
): Promise<Relationship> {
  const lines = await db.relationships.where("ideaId").equals(ideaId).toArray();
  const existing = lines.find((line) => line.deleted === 0 && samePair(line, fromId, toId));
  if (existing) return existing;
  const time = now();
  return saveRecord<Relationship>("relationships", {
    id: newId(),
    createdAt: time,
    updatedAt: time,
    deleted: 0,
    ideaId,
    fromId,
    toId,
    type,
    note: "",
  });
}

export function updateRelationship(id: string, changes: Partial<Pick<Relationship, "type" | "note">>) {
  return updateRecord<Relationship>("relationships", id, changes);
}

// Pin a change to an event: from this event on, the line has this type.
export async function addRelationshipChange(
  ideaId: string,
  relationshipId: string,
  eventId: string,
  type: string,
  note = "",
): Promise<RelationshipChange> {
  const time = now();
  return saveRecord<RelationshipChange>("relationship_changes", {
    id: newId(),
    createdAt: time,
    updatedAt: time,
    deleted: 0,
    ideaId,
    relationshipId,
    eventId,
    type,
    note,
  });
}

export function updateRelationshipChange(
  id: string,
  changes: Partial<Pick<RelationshipChange, "eventId" | "type" | "note">>,
) {
  return updateRecord<RelationshipChange>("relationship_changes", id, changes);
}

export function deleteRelationshipChange(id: string) {
  return deleteRecord("relationship_changes", id);
}

// ---------------------------------------------------------------------------
// Pure helpers
// ---------------------------------------------------------------------------

// Is this line between these two characters (either way round)?
export function samePair(line: Pick<Relationship, "fromId" | "toId">, a: string, b: string): boolean {
  return (line.fromId === a && line.toId === b) || (line.fromId === b && line.toId === a);
}

// A line's type and note as they stand at event number `atIndex` in the
// story (null = the end of the story, i.e. after every change). The line
// starts with its own type; each change takes over from its event on.
export function relationshipAt(
  line: Relationship,
  changes: RelationshipChange[],
  events: StoryEvent[],
  atIndex: number | null,
): { type: string; note: string; changedHere: boolean } {
  const order = new Map(events.map((event, i) => [event.id, i]));
  const limit = atIndex ?? events.length - 1;
  const applied = changes
    .filter((change) => change.relationshipId === line.id && order.has(change.eventId))
    .filter((change) => order.get(change.eventId)! <= limit)
    .sort((a, b) => order.get(a.eventId)! - order.get(b.eventId)! || a.createdAt.localeCompare(b.createdAt));
  const last = applied.at(-1);
  if (!last) return { type: line.type, note: line.note, changedHere: false };
  return {
    type: last.type,
    note: last.note || line.note,
    changedHere: atIndex !== null && order.get(last.eventId) === atIndex,
  };
}

// The events two characters are both in, in story order.
export function sharedEvents(a: string, b: string, events: StoryEvent[], links: EventParticipant[]): StoryEvent[] {
  const ofA = new Set(links.filter((link) => link.characterId === a).map((link) => link.eventId));
  const ofB = new Set(links.filter((link) => link.characterId === b).map((link) => link.eventId));
  return events.filter((event) => ofA.has(event.id) && ofB.has(event.id));
}

// Pairs who keep meeting (in `minimum` or more events together) but have no
// line yet: the board suggests drawing one. Busiest pairs first.
export function suggestedPairs(
  characterIds: string[],
  events: StoryEvent[],
  links: EventParticipant[],
  lines: Relationship[],
  minimum = 2,
): { a: string; b: string; count: number }[] {
  const pairs: { a: string; b: string; count: number }[] = [];
  for (let i = 0; i < characterIds.length; i++) {
    for (let j = i + 1; j < characterIds.length; j++) {
      const [a, b] = [characterIds[i], characterIds[j]];
      if (lines.some((line) => samePair(line, a, b))) continue;
      const count = sharedEvents(a, b, events, links).length;
      if (count >= minimum) pairs.push({ a, b, count });
    }
  }
  return pairs.sort((x, y) => y.count - x.count);
}
