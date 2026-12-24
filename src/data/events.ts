// File: events.ts
// Reading and changing the events on an idea's story timeline.
//
// Events are kept in chronological order (when things happen in the story
// world). Ordering works like the roadmap's beats: each event has a
// "position" number, a dragged event gets the number halfway between its new
// neighbours, so only the moved event changes and needs to sync.

import { useLiveQuery } from "dexie-react-hooks";
import { positionBetween } from "./beats.ts";
import { db, type EventSide, type StoryEvent } from "./db.ts";
import { deleteRecord, newId, now, saveRecord, updateRecord } from "./records.ts";

// All live (not deleted) events of an idea, in story order.
export async function eventsOf(ideaId: string): Promise<StoryEvent[]> {
  const events = await db.events.where("ideaId").equals(ideaId).toArray();
  return events.filter((event) => event.deleted === 0).sort((a, b) => a.position - b.position);
}

// React hook: the timeline for one idea (undefined while loading).
export function useEvents(ideaId: string | undefined): StoryEvent[] | undefined {
  return useLiveQuery(async () => (ideaId ? eventsOf(ideaId) : []), [ideaId]);
}

// Add an event. With no `atIndex` it goes at the end of the timeline;
// with one, it's slotted in so it becomes the event at that index
// (0 = the very start). This is how "tap a gap to add" works.
export async function addEvent(
  ideaId: string,
  input: { title: string; summary?: string; storyTime?: string; atIndex?: number; side?: EventSide },
): Promise<StoryEvent> {
  const events = await eventsOf(ideaId);
  const index = input.atIndex ?? events.length;
  const before = events[index - 1];
  const after = events[index];
  const time = now();
  return saveRecord<StoryEvent>("events", {
    id: newId(),
    createdAt: time,
    updatedAt: time,
    deleted: 0,
    ideaId,
    position: positionBetween(before?.position, after?.position),
    title: input.title.trim(),
    summary: input.summary ?? "",
    // A new event takes the time label of the event before it, since it's
    // usually the same day or period. You can change it afterwards.
    storyTime: input.storyTime ?? before?.storyTime ?? "",
    offscreen: 0,
    // Unless you picked a side, go opposite the event before, so cards
    // alternate above and below the line and take less room.
    side: input.side ?? (before?.side === "above" ? "below" : "above"),
    threadIds: [],
  });
}

export function updateEvent(id: string, changes: Partial<Omit<StoryEvent, "id" | "createdAt" | "ideaId">>) {
  return updateRecord<StoryEvent>("events", id, changes);
}

// Remove an event, and the links that point at it: who was in it, and any
// relationship changes pinned to it.
export async function deleteEvent(id: string): Promise<void> {
  const links = await db.event_participants.where("eventId").equals(id).toArray();
  for (const link of links) if (link.deleted === 0) await deleteRecord("event_participants", link.id);
  const event = await db.events.get(id);
  if (event) {
    const changes = await db.relationship_changes.where("ideaId").equals(event.ideaId).toArray();
    for (const change of changes) {
      if (change.deleted === 0 && change.eventId === id) await deleteRecord("relationship_changes", change.id);
    }
  }
  await deleteRecord("events", id);
}

// Move an event to sit at index `toIndex` of the timeline (after a drag),
// and optionally to the other side of the line.
export async function moveEvent(ideaId: string, eventId: string, toIndex: number, side?: EventSide): Promise<void> {
  const all = await eventsOf(ideaId);
  const others = all.filter((event) => event.id !== eventId);
  const before = others[toIndex - 1];
  const after = others[toIndex];
  const moving = all.find((event) => event.id === eventId);
  if (!moving) return;
  // Dropped back where it was: keep its position number, so nothing needs to sync.
  const sameSpot = all.indexOf(moving) === toIndex;
  await updateEvent(eventId, {
    position: sameSpot ? moving.position : positionBetween(before?.position, after?.position),
    side: side ?? moving.side,
  });
}

// Group events that share a time label and sit next to each other, so the
// timeline can show "Day 3" once above all of Day 3's events. Events with no
// label join the group before them (or start an unlabelled one at the top).
export function groupByStoryTime(events: StoryEvent[]): { storyTime: string; events: StoryEvent[] }[] {
  const groups: { storyTime: string; events: StoryEvent[] }[] = [];
  for (const event of events) {
    const last = groups.at(-1);
    if (last && (event.storyTime === "" || event.storyTime === last.storyTime)) last.events.push(event);
    else groups.push({ storyTime: event.storyTime, events: [event] });
  }
  return groups;
}
