// File: ProseEditor.tsx
// The page a short story's scene is written on. Words that have a fix note
// on them are highlighted in yellow, and putting the cursor in highlighted
// words shows their note underneath.
//
// How the highlight works: a textarea can't colour some of its words, so a
// copy of the text sits right behind it, laid out exactly the same (same
// font, size, padding and width). The copy's letters are invisible, but
// the noted words in it get a yellow background, which shows through the
// see-through textarea in front.
//
// A note remembers the words it's on, not their position, so it follows
// them as the text around them changes. (If those words are rewritten,
// the note stays in the list but has nothing to highlight.)

import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import type { RevisionNote } from "../data/db.ts";
import { noteRanges } from "../data/revisions.ts";

export default function ProseEditor({
  value,
  notes,
  label,
  onSave,
}: {
  value: string;
  notes: RevisionNote[]; // open notes on this draft
  label: string;
  onSave: (text: string) => void;
}) {
  const [text, setText] = useState(value);
  const [caret, setCaret] = useState<number | null>(null); // where the cursor is, while writing
  const box = useRef<HTMLTextAreaElement>(null);
  const focused = useRef(false);

  // Take in outside changes, but never while you're typing here.
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (!focused.current) setText(value);
  }, [value]);

  // Grow the box to fit the text, so the page scrolls instead of the box
  // (which keeps the highlight copy lined up with it).
  useLayoutEffect(() => {
    const el = box.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${el.scrollHeight}px`;
  }, [text]);

  const ranges = noteRanges(text, notes);

  // The copy behind the textarea: plain text, with noted words in <mark>.
  // Overlapping notes are drawn as one highlight.
  const pieces: ReactNode[] = [];
  let at = 0;
  for (const { start, end } of ranges) {
    if (end <= at) continue;
    const from = Math.max(start, at);
    pieces.push(text.slice(at, from), <mark key={from}>{text.slice(from, end)}</mark>);
    at = end;
  }
  pieces.push(text.slice(at));

  // Notes on the words the cursor is in.
  const here = caret === null ? [] : ranges.filter((r) => caret >= r.start && caret <= r.end).map((r) => r.note);
  const trackCaret = () => setCaret(box.current?.selectionStart ?? null);

  return (
    <label className="field">
      <span>{label}</span>
      <div className="prose-editor">
        <div className="prose-backdrop input textarea" aria-hidden="true">
          {pieces}
          {/* An ending line break needs something after it to take up room */}
          {text.endsWith("\n") ? " " : null}
        </div>
        <textarea
          ref={box}
          className="input textarea prose-box"
          value={text}
          placeholder="Write the scene…"
          onFocus={() => {
            focused.current = true;
            trackCaret();
          }}
          onBlur={() => {
            focused.current = false;
            setCaret(null);
          }}
          onSelect={trackCaret}
          onChange={(e) => {
            setText(e.target.value);
            onSave(e.target.value);
          }}
        />
      </div>
      {here.length > 0 ? (
        <div className="prose-here">
          {here.map((note) => (
            <div key={note.id} className="small">
              ✎ {note.text}
            </div>
          ))}
        </div>
      ) : null}
    </label>
  );
}
