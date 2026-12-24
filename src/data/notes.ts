// File: notes.ts
// Quick notes from the + button, and the Inbox.
//
// A note made inside an idea is filed to that idea straight away.
// A note made anywhere else (or shared in from another app) has no idea yet
// and waits in the Inbox, where you can file it or turn it into something.

import { useLiveQuery } from "dexie-react-hooks";
import { addBeat, updateBeat } from "./beats.ts";
import { createCharacter, updateCharacter } from "./characters.ts";
import { addEvent } from "./events.ts";
import { db, type Note } from "./db.ts";
import { createIdea } from "./ideas.ts";
import { deleteRecord, newId, now, saveRecord, updateRecord } from "./records.ts";
import { createScene } from "./scenes.ts";

// Save a new note. Leave ideaId out (or null) to put it in the Inbox.
export async function createNote(
  body: string,
  ideaId: string | null = null,
  beatId: string | null = null,
): Promise<Note> {
  const time = now();
  return saveRecord<Note>("notes", {
    id: newId(),
    createdAt: time,
    updatedAt: time,
    deleted: 0,
    ideaId,
    beatId,
    body: body.trim(),
  });
}

export function updateNote(id: string, changes: Partial<Omit<Note, "id" | "createdAt">>) {
  return updateRecord<Note>("notes", id, changes);
}

export function deleteNote(id: string) {
  return deleteRecord("notes", id);
}

// "File to": move a note to an idea (and optionally one of its beats).
export function fileNote(id: string, ideaId: string, beatId: string | null = null) {
  return updateNote(id, { ideaId, beatId });
}

// The first line of a note, used as a title when turning it into something.
// The rest of the note becomes the description.
function splitNote(body: string): { title: string; rest: string } {
  const [first, ...others] = body.trim().split("\n");
  return { title: first.slice(0, 120), rest: others.join("\n").trim() };
}

// "Turn into > New idea": the note's first line becomes the title and the
// rest the logline. The note is then removed, since it now lives as the idea.
export async function turnNoteIntoIdea(note: Note) {
  const { title, rest } = splitNote(note.body);
  const idea = await createIdea({ title, logline: rest });
  await deleteNote(note.id);
  return idea;
}

// "Turn into > Beat": adds a beat at the end of an act of the chosen idea,
// with the note's first line as the title and the rest as its summary.
export async function turnNoteIntoBeat(note: Note, ideaId: string, act: string) {
  const { title, rest } = splitNote(note.body);
  const beat = await addBeat(ideaId, { act, title });
  if (rest) await updateBeat(beat.id, { summary: rest });
  await deleteNote(note.id);
  return beat;
}

// "Turn into > Event": adds an event at the end of the chosen idea's
// timeline, with the note's first line as the title and the rest as details.
export async function turnNoteIntoEvent(note: Note, ideaId: string) {
  const { title, rest } = splitNote(note.body);
  const event = await addEvent(ideaId, { title, summary: rest });
  await deleteNote(note.id);
  return event;
}

// "Turn into > Character": adds a character to the chosen idea's cast, with
// the note's first line as their name and the rest as their description.
export async function turnNoteIntoCharacter(note: Note, ideaId: string) {
  const { title, rest } = splitNote(note.body);
  const character = await createCharacter(ideaId, { name: title });
  if (rest) await updateCharacter(character.id, { description: rest });
  await deleteNote(note.id);
  return character;
}

// "Turn into > Scene": adds a scene at the end of the chosen idea's
// corkboard, with the note's first line as its title and the rest as what happens.
export async function turnNoteIntoScene(note: Note, ideaId: string) {
  const { title, rest } = splitNote(note.body);
  const scene = await createScene(ideaId, { title, summary: rest });
  await deleteNote(note.id);
  return scene;
}

// Newest first.
function byNewest(a: Note, b: Note) {
  return b.createdAt.localeCompare(a.createdAt);
}

// React hook: notes waiting in the Inbox.
export function useInboxNotes(): Note[] | undefined {
  return useLiveQuery(async () => {
    const all = await db.notes.toArray();
    return all.filter((note) => note.deleted === 0 && note.ideaId === null).sort(byNewest);
  });
}

// React hook: notes filed to one idea.
export function useIdeaNotes(ideaId: string | undefined): Note[] | undefined {
  return useLiveQuery(async () => {
    if (!ideaId) return [];
    const notes = await db.notes.where("ideaId").equals(ideaId).toArray();
    return notes.filter((note) => note.deleted === 0).sort(byNewest);
  }, [ideaId]);
}

// React hook: how many notes are in the Inbox (for the badge on the Inbox tab).
export function useInboxCount(): number {
  return (
    useLiveQuery(async () => {
      const all = await db.notes.toArray();
      return all.filter((note) => note.deleted === 0 && note.ideaId === null).length;
    }) ?? 0
  );
}
