// File: TextField.tsx
// A labelled text box that saves as you type, with no Save button.
//
// Why it keeps its own copy of the text: the saved value comes back from the
// database a moment after each save. If the box showed that value directly,
// a slow round trip could jump the cursor or drop a letter. So the box shows
// what you typed, and only takes the saved value when you're NOT typing in it
// (for example when a sync brings in an edit from your other device).

import { useEffect, useRef, useState } from "react";
import SuggestInput from "./SuggestInput.tsx";

type TextFieldProps = {
  label: string;
  value: string; // the saved value
  onSave: (value: string) => void; // called on every change
  multiline?: boolean;
  placeholder?: string;
  rows?: number;
  // Optional earlier answers to offer as you type (a one-line box only),
  // e.g. the time labels already used on the timeline.
  suggestions?: string[];
};

export default function TextField({
  label,
  value,
  onSave,
  multiline,
  placeholder,
  rows = 3,
  suggestions,
}: TextFieldProps) {
  const [text, setText] = useState(value);
  const focused = useRef(false);

  // Take in outside changes, but never while you're typing in this box.
  // (This is a deliberate sync from the database, so the lint rule about
  // setting state in an effect doesn't apply here.)
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (!focused.current) setText(value);
  }, [value]);

  const shared = {
    className: multiline ? "input textarea" : "input",
    value: text,
    placeholder,
    onFocus: () => (focused.current = true),
    onBlur: () => (focused.current = false),
    onChange: (event: { target: { value: string } }) => {
      setText(event.target.value);
      onSave(event.target.value);
    },
  };

  return (
    <label className="field">
      <span>{label}</span>
      {multiline ? (
        <textarea rows={rows} {...shared} />
      ) : suggestions?.length ? (
        // A box with our own dropdown of suggestions (see SuggestInput.tsx)
        <SuggestInput
          suggestions={suggestions}
          value={text}
          placeholder={placeholder}
          onFocus={shared.onFocus}
          onBlur={shared.onBlur}
          onChange={(value) => shared.onChange({ target: { value } })}
        />
      ) : (
        <input {...shared} />
      )}
    </label>
  );
}
