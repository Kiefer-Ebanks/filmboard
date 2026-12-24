// File: InboxPage.tsx
// Notes that aren't filed to an idea yet (from the + button outside an idea,
// or shared in from another app). Each note has two actions:
//   File to   - pick an idea, and optionally one of its beats.
//   Turn into - make it a new idea, or a beat, timeline event, character or
//               scene in an idea.

import { useState } from "react";
import { useNavigate } from "react-router-dom";
import Sheet from "../components/Sheet.tsx";
import { groupByAct, useBeats } from "../data/beats.ts";
import type { Note } from "../data/db.ts";
import { useIdeas } from "../data/ideas.ts";
import {
  deleteNote,
  fileNote,
  turnNoteIntoBeat,
  turnNoteIntoCharacter,
  turnNoteIntoEvent,
  turnNoteIntoScene,
  turnNoteIntoIdea,
  useInboxNotes,
} from "../data/notes.ts";

// "20 Dec, 21:58"
function shortTime(iso: string) {
  return new Date(iso).toLocaleString(undefined, {
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  });
}

// ---------------------------------------------------------------------------
// Pick an idea, then (optionally) a beat or an act in it.
//   mode "file": choose a beat or "just the idea" -> fileNote
//   mode "beat": choose which act the new beat goes in -> turnNoteIntoBeat
//   mode "event": no second step, it goes at the end of the timeline -> turnNoteIntoEvent
//   mode "character" / "scene": no second step either, they join the end of
//   the cast / corkboard -> turnNoteIntoCharacter / turnNoteIntoScene
// ---------------------------------------------------------------------------
type PickerMode = "file" | "beat" | "event" | "character" | "scene";
function IdeaPicker({ note, mode, onDone }: { note: Note; mode: PickerMode; onDone: () => void }) {
  const ideas = useIdeas();
  const [ideaId, setIdeaId] = useState<string | null>(null);
  const beats = useBeats(ideaId ?? undefined);

  // Step 1: which idea?
  if (!ideaId) {
    if (ideas === undefined) return null;
    if (ideas.length === 0) return <p className="muted">You have no ideas yet. Use Turn into, then New idea.</p>;
    return (
      <div className="choice-list">
        {ideas.map((idea) => (
          <button
            key={idea.id}
            type="button"
            className="button"
            onClick={async () => {
              if (mode === "event") {
                // An event needs no second step: it joins the end of the timeline.
                await turnNoteIntoEvent(note, idea.id);
                onDone();
              } else if (mode === "character") {
                await turnNoteIntoCharacter(note, idea.id);
                onDone();
              } else if (mode === "scene") {
                await turnNoteIntoScene(note, idea.id);
                onDone();
              } else setIdeaId(idea.id);
            }}
          >
            {idea.title}
          </button>
        ))}
      </div>
    );
  }

  if (beats === undefined) return null;
  const groups = groupByAct(beats);

  // Step 2a (File to): the idea itself, or one of its beats.
  if (mode === "file") {
    return (
      <div className="choice-list">
        <button
          type="button"
          className="button button-primary"
          onClick={async () => {
            await fileNote(note.id, ideaId);
            onDone();
          }}
        >
          File to the idea
        </button>
        {beats.length > 0 ? <p className="muted">Or attach it to a beat:</p> : null}
        {beats.map((beat) => (
          <button
            key={beat.id}
            type="button"
            className="button"
            onClick={async () => {
              await fileNote(note.id, ideaId, beat.id);
              onDone();
            }}
          >
            {beat.act ? `${beat.act}: ` : ""}
            {beat.title}
          </button>
        ))}
      </div>
    );
  }

  // Step 2b (Turn into a beat): which act? An idea with no beats gets "Act 1".
  const acts = groups.length > 0 ? groups.map((group) => group.act) : ["Act 1"];
  return (
    <div className="choice-list">
      <p className="muted">Add the beat to the end of:</p>
      {[...new Set(acts)].map((act) => (
        <button
          key={act}
          type="button"
          className="button"
          onClick={async () => {
            await turnNoteIntoBeat(note, ideaId, act);
            onDone();
          }}
        >
          {act || "Untitled act"}
        </button>
      ))}
    </div>
  );
}

// What the sheet is doing, and for which note.
type Action = {
  note: Note;
  kind: "file" | "turn" | "turn-beat" | "turn-event" | "turn-character" | "turn-scene";
} | null;

export default function InboxPage() {
  const notes = useInboxNotes();
  const navigate = useNavigate();
  const [action, setAction] = useState<Action>(null);
  const close = () => setAction(null);

  const titles = {
    file: "File to",
    turn: "Turn into",
    "turn-beat": "Turn into a beat",
    "turn-event": "Turn into a timeline event",
    "turn-character": "Turn into a character",
    "turn-scene": "Turn into a scene",
  };

  return (
    <section className="page">
      <h1 className="page-title on-paper">Inbox</h1>

      {notes === undefined ? null : notes.length === 0 ? (
        <div className="card stack">
          <p>Your Inbox is empty.</p>
          <p className="muted">Notes you jot with + outside an idea land here until you file them.</p>
        </div>
      ) : (
        <ul className="note-list">
          {notes.map((note) => (
            <li key={note.id} className="card stack">
              <p className="note-body">{note.body}</p>
              <p className="muted small">{shortTime(note.createdAt)}</p>
              <div className="button-row">
                <button type="button" className="button" onClick={() => setAction({ note, kind: "file" })}>
                  File to
                </button>
                <button type="button" className="button" onClick={() => setAction({ note, kind: "turn" })}>
                  Turn into
                </button>
                <button type="button" className="button button-danger" onClick={() => deleteNote(note.id)}>
                  Delete
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}

      <Sheet open={action !== null} onClose={close} title={action ? titles[action.kind] : ""}>
        {action?.kind === "file" ? <IdeaPicker note={action.note} mode="file" onDone={close} /> : null}
        {action?.kind === "turn-beat" ? <IdeaPicker note={action.note} mode="beat" onDone={close} /> : null}
        {action?.kind === "turn-event" ? <IdeaPicker note={action.note} mode="event" onDone={close} /> : null}
        {action?.kind === "turn-character" ? <IdeaPicker note={action.note} mode="character" onDone={close} /> : null}
        {action?.kind === "turn-scene" ? <IdeaPicker note={action.note} mode="scene" onDone={close} /> : null}
        {action?.kind === "turn" ? (
          <div className="choice-list">
            <button
              type="button"
              className="button"
              onClick={async () => {
                const idea = await turnNoteIntoIdea(action.note);
                close();
                navigate(`/ideas/${idea.id}`);
              }}
            >
              New idea
            </button>
            <button
              type="button"
              className="button"
              onClick={() => setAction({ note: action.note, kind: "turn-beat" })}
            >
              Beat in an idea
            </button>
            <button
              type="button"
              className="button"
              onClick={() => setAction({ note: action.note, kind: "turn-event" })}
            >
              Event on a timeline
            </button>
            <button
              type="button"
              className="button"
              onClick={() => setAction({ note: action.note, kind: "turn-character" })}
            >
              Character in a cast
            </button>
            <button
              type="button"
              className="button"
              onClick={() => setAction({ note: action.note, kind: "turn-scene" })}
            >
              Scene on a corkboard
            </button>
          </div>
        ) : null}
      </Sheet>
    </section>
  );
}
