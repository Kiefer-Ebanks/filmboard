// File: notes.test.ts
// Tests for quick notes and the Inbox.

import { beforeEach, describe, expect, it } from "vitest";
import { db } from "./db.ts";
import { createIdea } from "./ideas.ts";
import { createNote, fileNote, turnNoteIntoBeat, turnNoteIntoEvent, turnNoteIntoIdea } from "./notes.ts";

beforeEach(async () => {
  await Promise.all(db.tables.map((table) => table.clear()));
});

describe("notes and the inbox", () => {
  it("puts a note with no idea in the Inbox, and files it later", async () => {
    const note = await createNote("  open on fog  ");
    expect(note).toMatchObject({ ideaId: null, body: "open on fog" });

    const idea = await createIdea({ title: "The Last Ferry" });
    await fileNote(note.id, idea.id);

    expect((await db.notes.get(note.id))?.ideaId).toBe(idea.id);
  });

  it("turns a note into an idea: first line is the title, the rest the logline", async () => {
    const note = await createNote("The Last Ferry\nA pilot's final crossing.");

    const idea = await turnNoteIntoIdea(note);

    expect(idea).toMatchObject({ title: "The Last Ferry", logline: "A pilot's final crossing." });
    expect((await db.notes.get(note.id))?.deleted).toBe(1); // the note is used up
  });

  it("turns a note into a beat of an idea", async () => {
    const idea = await createIdea({ title: "T" });
    const note = await createNote("The stranger boards\nShe recognises him at once.");

    const beat = await turnNoteIntoBeat(note, idea.id, "Act 1");

    expect(await db.beats.get(beat.id)).toMatchObject({
      ideaId: idea.id,
      act: "Act 1",
      title: "The stranger boards",
      summary: "She recognises him at once.",
    });
  });

  it("turns a note into an event at the end of a timeline", async () => {
    const idea = await createIdea({ title: "T" });
    const note = await createNote("The boat capsizes\nNobody sees it happen.");

    const event = await turnNoteIntoEvent(note, idea.id);

    expect(await db.events.get(event.id)).toMatchObject({
      ideaId: idea.id,
      title: "The boat capsizes",
      summary: "Nobody sees it happen.",
    });
    expect((await db.notes.get(note.id))?.deleted).toBe(1);
  });
});
