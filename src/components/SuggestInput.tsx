// File: SuggestInput.tsx
// A text box with a dropdown of suggestions (e.g. DAY / NIGHT for a scene's
// time of day, or the time labels already used on the timeline). You can
// pick one or type your own.
//
// Why not the browser's built-in <datalist>: every browser draws that list
// its own way (and Safari barely shows it), so it never matched the app.
// This draws the list itself, in the same style as the app's other
// dropdowns, with the same arrow on the right.
//
// Keys: Down/Up move through the list, Enter picks, Escape closes it.

import { useId, useRef, useState, type InputHTMLAttributes } from "react";

type SuggestInputProps = {
  value: string;
  onChange: (value: string) => void;
  suggestions: string[];
} & Omit<InputHTMLAttributes<HTMLInputElement>, "value" | "onChange" | "list">;

export default function SuggestInput({ value, onChange, suggestions, onFocus, onBlur, ...rest }: SuggestInputProps) {
  const [open, setOpen] = useState(false);
  const [showAll, setShowAll] = useState(false); // opened with the arrow: list everything
  const [active, setActive] = useState(-1); // the highlighted suggestion (-1 = none)
  const [up, setUp] = useState(false); // show the list above the box (no room below)
  const listId = useId();
  const box = useRef<HTMLInputElement>(null);

  // Opens the list, above the box if it's too near the bottom of the screen
  // (on a phone the tab bar would cover it otherwise).
  function openList() {
    const rect = box.current?.getBoundingClientRect();
    if (rect) setUp(window.innerHeight - rect.bottom < 320 && rect.top > 320);
    setOpen(true);
  }

  // What to offer: the suggestions that contain what's typed. If the box
  // already holds one of them exactly (or the arrow was used), offer all.
  const typed = value.trim().toLowerCase();
  const unique = [...new Set(suggestions.filter((s) => s.trim()))];
  const exact = unique.some((s) => s.toLowerCase() === typed);
  const shown = showAll || exact || !typed ? unique : unique.filter((s) => s.toLowerCase().includes(typed));
  const visible = open && shown.length > 0;

  function pick(choice: string) {
    onChange(choice);
    setOpen(false);
    setShowAll(false);
    setActive(-1);
  }

  return (
    <div className="suggest">
      <input
        {...rest}
        ref={box}
        className={`input suggest-input ${rest.className ?? ""}`}
        value={value}
        role="combobox"
        aria-expanded={visible}
        aria-controls={listId}
        aria-autocomplete="list"
        autoComplete="off"
        onFocus={(e) => {
          openList();
          onFocus?.(e);
        }}
        onBlur={(e) => {
          setOpen(false);
          setShowAll(false);
          setActive(-1);
          onBlur?.(e);
        }}
        onChange={(e) => {
          onChange(e.target.value);
          openList();
          setShowAll(false);
          setActive(-1);
        }}
        onKeyDown={(e) => {
          if (e.key === "ArrowDown") {
            e.preventDefault();
            openList();
            setActive((i) => Math.min(i + 1, shown.length - 1));
          } else if (e.key === "ArrowUp") {
            e.preventDefault();
            setActive((i) => Math.max(i - 1, 0));
          } else if (e.key === "Enter" && visible && active >= 0) {
            e.preventDefault();
            pick(shown[active]);
          } else if (e.key === "Escape") {
            setOpen(false);
          }
        }}
      />
      {/* The arrow: opens the full list (doesn't take focus from the box) */}
      <button
        type="button"
        className="suggest-arrow"
        tabIndex={-1}
        aria-label="Show suggestions"
        onMouseDown={(e) => {
          e.preventDefault();
          box.current?.focus();
          if (open && showAll) {
            setOpen(false); // tapping the arrow again closes the list
            setShowAll(false);
          } else {
            setShowAll(true);
            openList();
          }
        }}
      />
      {visible ? (
        <ul className={`suggest-list ${up ? "up" : ""}`} id={listId} role="listbox">
          {shown.map((choice, i) => (
            <li
              key={choice}
              role="option"
              aria-selected={i === active}
              className={`suggest-option ${i === active ? "active" : ""} ${choice === value ? "chosen" : ""}`}
              // mousedown, not click: picking happens before the box loses focus
              onMouseDown={(e) => {
                e.preventDefault();
                pick(choice);
              }}
            >
              {choice}
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}
