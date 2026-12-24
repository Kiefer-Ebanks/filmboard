// File: NoteSheet.tsx
// The panel for writing a revision note. Shows the words the note is about
// (a script line or selected prose), if any, above the box.

import { useState } from "react";
import Sheet from "./Sheet.tsx";

export default function NoteSheet({
  open,
  quote,
  onClose,
  onSave,
}: {
  open: boolean;
  quote: string;
  onClose: () => void;
  onSave: (text: string) => void;
}) {
  const [text, setText] = useState("");
  const close = () => {
    setText("");
    onClose();
  };
  return (
    <Sheet open={open} onClose={close} title="Note to fix">
      <form
        className="stack"
        onSubmit={(e) => {
          e.preventDefault();
          if (!text.trim()) return;
          onSave(text);
          close();
        }}
      >
        {quote ? <p className="rnote-quote small">“{quote}”</p> : null}
        <textarea
          className="input textarea"
          rows={3}
          autoFocus
          value={text}
          placeholder="e.g. Punch this up. Too on the nose."
          aria-label="Note"
          onChange={(e) => setText(e.target.value)}
        />
        <button type="submit" className="button button-primary" disabled={!text.trim()}>
          Save note
        </button>
      </form>
    </Sheet>
  );
}
