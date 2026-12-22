// File: QuickAddButton.tsx
// The purple + button. It sits in the middle of the phone tab bar and in the
// desktop top bar, never floating over your work.
//
// Tapping it opens a sheet to jot a note in a few seconds:
//   - inside an idea, the note is filed to that idea straight away;
//   - anywhere else, it goes to the Inbox to be filed later.
// The sheet also has a "New idea" button for when the thought is a whole story.

import { useState, type FormEvent, type KeyboardEvent } from "react";
import { Link, useMatch } from "react-router-dom";
import Icon from "../components/Icon.tsx";
import Sheet from "../components/Sheet.tsx";
import { useIdea } from "../data/ideas.ts";
import { createNote } from "../data/notes.ts";

// Exported so the "New note" home-screen shortcut page can reuse it.
export function QuickAddForm({ ideaId, onDone }: { ideaId: string | undefined; onDone: () => void }) {
  const [text, setText] = useState("");
  const idea = useIdea(ideaId);

  async function save(event?: FormEvent) {
    event?.preventDefault();
    if (!text.trim()) return;
    await createNote(text, ideaId ?? null);
    onDone();
  }

  // Ctrl+Enter (or Cmd+Enter on a Mac) saves without reaching for the mouse.
  function handleKey(event: KeyboardEvent) {
    if (event.key === "Enter" && (event.ctrlKey || event.metaKey)) save();
  }

  return (
    <form className="stack" onSubmit={save}>
      <textarea
        className="input textarea"
        rows={4}
        value={text}
        onChange={(e) => setText(e.target.value)}
        onKeyDown={handleKey}
        placeholder="A line, an image, an overheard thought..."
        aria-label="Note"
        autoFocus
      />
      <p className="muted">{idea ? `Filed to ${idea.title}` : "Goes to your Inbox, to file later"}</p>
      <button type="submit" className="button button-primary" disabled={!text.trim()}>
        Save note
      </button>
      <Link to="/new" className="button" onClick={onDone}>
        Start a new idea instead
      </Link>
    </form>
  );
}

export default function QuickAddButton({ variant }: { variant: "tab" | "toolbar" }) {
  const [open, setOpen] = useState(false);
  // Which idea (if any) the current page belongs to.
  const ideaMatch = useMatch("/ideas/:ideaId/*");

  return (
    <>
      <button
        type="button"
        className={`quick-add quick-add-${variant}`}
        aria-label="Quick add"
        onClick={() => setOpen(true)}
      >
        <Icon name="plus" />
        {/* On desktop there is room for a word next to the icon */}
        {variant === "toolbar" ? <span>Note</span> : null}
      </button>
      <Sheet open={open} onClose={() => setOpen(false)} title="Quick add">
        <QuickAddForm ideaId={ideaMatch?.params.ideaId} onDone={() => setOpen(false)} />
      </Sheet>
    </>
  );
}
