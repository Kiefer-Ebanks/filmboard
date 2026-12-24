// File: RevisionNoteItem.tsx
// One revision note in a list: a tick box to mark it dealt with, the words
// it's about (if it's on a line), the note itself, and a delete button.
// Used beside a scene's draft and in the Revisions page's queue.

import type { ReactNode } from "react";
import type { RevisionNote } from "../data/db.ts";
import { deleteRevisionNote, updateRevisionNote } from "../data/revisions.ts";

export default function RevisionNoteItem({ note, where }: { note: RevisionNote; where?: ReactNode }) {
  return (
    <li className={note.done ? "rnote done" : "rnote"}>
      <input
        type="checkbox"
        aria-label={note.done ? "Mark as not done" : "Mark as done"}
        checked={note.done === 1}
        onChange={() => updateRevisionNote(note.id, { done: note.done ? 0 : 1 })}
      />
      <div className="rnote-body">
        {where ? <div className="small rnote-where">{where}</div> : null}
        {note.quote ? <div className="rnote-quote small">“{note.quote}”</div> : null}
        <div>{note.text}</div>
      </div>
      <button
        type="button"
        className="icon-button rnote-delete"
        aria-label="Delete note"
        onClick={() => deleteRevisionNote(note.id)}
      >
        ×
      </button>
    </li>
  );
}
