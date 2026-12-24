// File: ScriptEditor.tsx
// The screenplay editor. A script is a list of lines, each with a type
// (scene heading, action, character, parenthetical, dialogue, transition or
// a note to yourself), laid out the way a screenplay page is.
//
// Writing it:
//   - Enter starts the next line with the type that usually follows (after
//     a character name comes their dialogue; after dialogue, the next
//     speaker, already filled in with the other person in the exchange).
//   - Tab switches the line's type (Shift-Tab goes back).
//   - Backspace on an empty line removes it.
//   - The toolbar has the line types and, on a character line, the cast as
//     chips: the scene's cast first. Picking someone not in the scene adds
//     them to it. On a phone the toolbar sits just above the keyboard.
//
// Saving: like TextField, the editor keeps its own copy of the lines while
// you type and saves a moment after you stop (and when you leave).

import { useCallback, useEffect, useLayoutEffect, useRef, useState, type KeyboardEvent } from "react";
import { createCharacter } from "../data/characters.ts";
import type { Character, RevisionNote, Scene, Script, ScriptLine, ScriptLineType } from "../data/db.ts";
import { addSceneLink } from "../data/scenes.ts";
import {
  cycleType,
  LINE_TYPES,
  looksLikeHeading,
  newLine,
  NEXT_TYPE,
  suggestSpeaker,
  updateScript,
} from "../data/scripts.ts";
import Portrait from "./Portrait.tsx";

const SAVE_DELAY_MS = 500;

// Placeholder text shown in an empty line, by type.
const HINTS: Record<ScriptLineType, string> = {
  heading: "INT. PLACE - DAY",
  action: "What we see…",
  character: "Who speaks? Pick below or type",
  parenthetical: "(how they say it)",
  dialogue: "What they say…",
  transition: "CUT TO:",
  note: "A note to yourself (not in exports)",
};

// How far the on-screen keyboard covers the bottom of the screen, so the
// toolbar can sit just above it. Browsers report this through the "visual
// viewport", the part of the page you can actually see.
function useKeyboardOffset(): number {
  const [offset, setOffset] = useState(0);
  useEffect(() => {
    const view = window.visualViewport;
    if (!view) return;
    const update = () => setOffset(Math.max(0, window.innerHeight - view.height - view.offsetTop));
    view.addEventListener("resize", update);
    view.addEventListener("scroll", update);
    return () => {
      view.removeEventListener("resize", update);
      view.removeEventListener("scroll", update);
    };
  }, []);
  return offset;
}

// The cast member a typed name means, if any (ignoring case and spaces).
function matchCharacter(cast: Character[], text: string): Character | undefined {
  const name = text.trim().toLowerCase();
  return name ? cast.find((c) => c.name.trim().toLowerCase() === name) : undefined;
}

export default function ScriptEditor({
  script,
  scene,
  cast,
  lineNotes,
  onNote,
}: {
  script: Script;
  scene: Scene;
  cast: Character[];
  lineNotes?: Map<string, RevisionNote[]>; // open fix notes by line id: those lines are highlighted
  onNote?: (line: ScriptLine) => void; // "Note" in the toolbar: write a revision note on this line
}) {
  const [lines, setLines] = useState<ScriptLine[]>(script.lines.length ? script.lines : [newLine("action")]);
  const [active, setActive] = useState<string | null>(null); // the focused line's id
  const boxes = useRef(new Map<string, HTMLTextAreaElement>());
  // "all" selects the whole line, so typing replaces a suggested speaker.
  const focusNext = useRef<{ id: string; caret: number | "end" | "all" } | null>(null);
  const pending = useRef<ScriptLine[] | null>(null); // lines waiting to be saved
  const timer = useRef<number | undefined>(undefined);
  const keyboard = useKeyboardOffset();

  // --- Saving ---
  const flush = useCallback(() => {
    window.clearTimeout(timer.current);
    if (pending.current) {
      updateScript(script.id, { lines: pending.current });
      pending.current = null;
    }
  }, [script.id]);

  function change(next: ScriptLine[]) {
    setLines(next);
    pending.current = next;
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(flush, SAVE_DELAY_MS);
  }

  // Save anything waiting when leaving the page or switching drafts.
  useEffect(() => flush, [flush]);

  // Take in outside changes (a sync from another device), but never while
  // you're writing here. (A deliberate sync from the database.)
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (active === null && !pending.current) setLines(script.lines.length ? script.lines : [newLine("action")]);
  }, [script.lines, active]);

  // After adding, merging or removing a line, put the cursor where it belongs.
  useLayoutEffect(() => {
    const target = focusNext.current;
    if (!target) return;
    const box = boxes.current.get(target.id);
    if (!box) return;
    focusNext.current = null;
    box.focus();
    if (target.caret === "all") box.select();
    else {
      const at = target.caret === "end" ? box.value.length : target.caret;
      box.setSelectionRange(at, at);
    }
  });

  // Grow each box to fit its text (no scrollbars inside a line).
  useLayoutEffect(() => {
    for (const box of boxes.current.values()) {
      box.style.height = "auto";
      box.style.height = `${box.scrollHeight}px`;
    }
  }, [lines]);

  const index = lines.findIndex((line) => line.id === active);
  const current = index >= 0 ? lines[index] : undefined;
  const inScene = cast.filter((c) => scene.characterIds.includes(c.id));
  const others = cast.filter((c) => !scene.characterIds.includes(c.id));

  // Change one line (its type, text or speaker).
  function edit(id: string, changes: Partial<ScriptLine>) {
    change(lines.map((line) => (line.id === id ? { ...line, ...changes } : line)));
  }

  // A new line after line `at` of `from` (the lines as they are now, or
  // as a change just made them). A new character line is filled in with the
  // person who probably speaks next.
  function insertAfter(at: number, type: ScriptLineType, from: ScriptLine[] = lines) {
    let line = newLine(type);
    if (type === "character") {
      const next = cast.find((c) => c.id === suggestSpeaker(from, at + 1));
      if (next) line = newLine("character", next.name, next.id);
    }
    change([...from.slice(0, at + 1), line, ...from.slice(at + 1)]);
    focusNext.current = { id: line.id, caret: line.text ? "all" : 0 };
  }

  // Pick who speaks on character line `at`, then start their dialogue
  // underneath. Someone not in the scene yet is added to it.
  function pickSpeaker(at: number, character: Character) {
    const named = lines.map((line, i) =>
      i === at ? { ...line, text: character.name, characterId: character.id } : line,
    );
    insertAfter(at, "dialogue", named);
    if (!scene.characterIds.includes(character.id)) addSceneLink(scene.id, "characterIds", character.id);
  }

  function onKeyDown(e: KeyboardEvent<HTMLTextAreaElement>, at: number) {
    const line = lines[at];
    const box = e.currentTarget;
    const caret = box.selectionStart;
    const atEnd = caret === box.value.length && box.selectionEnd === caret;

    if (e.key === "Enter" && !e.shiftKey) {
      // Enter: the next line. In the middle of a line, split it in two.
      e.preventDefault();
      if (!atEnd) {
        const before = line.text.slice(0, caret);
        const after = line.text.slice(box.selectionEnd);
        const rest = newLine(line.type, after);
        change([...lines.slice(0, at), { ...line, text: before }, rest, ...lines.slice(at + 1)]);
        focusNext.current = { id: rest.id, caret: 0 };
      } else {
        insertAfter(at, NEXT_TYPE[line.type]);
      }
    } else if (e.key === "Tab") {
      // Tab: switch this line's type.
      e.preventDefault();
      const type = cycleType(line.type, e.shiftKey);
      const match = type === "character" ? matchCharacter(cast, line.text) : undefined;
      edit(line.id, { type, characterId: match?.id ?? null });
    } else if (e.key === "Backspace" && caret === 0 && box.selectionEnd === 0 && at > 0) {
      // Backspace at the start: remove an empty line, or join this line onto the one above.
      e.preventDefault();
      const above = lines[at - 1];
      const joined = { ...above, text: above.text + line.text };
      change([...lines.slice(0, at - 1), joined, ...lines.slice(at + 1)]);
      focusNext.current = { id: above.id, caret: above.text.length };
    } else if (e.key === "ArrowUp" && caret === 0 && at > 0) {
      e.preventDefault();
      focusNext.current = { id: lines[at - 1].id, caret: "end" };
      setActive(lines[at - 1].id);
    } else if (e.key === "ArrowDown" && atEnd && at < lines.length - 1) {
      e.preventDefault();
      focusNext.current = { id: lines[at + 1].id, caret: 0 };
      setActive(lines[at + 1].id);
    }
  }

  // Chips and toolbar buttons keep the cursor where it is (so the phone's
  // keyboard stays open) by not taking focus when pressed.
  const keepFocus = (e: { preventDefault: () => void }) => e.preventDefault();

  // The speaker chips for a character line, typed letters narrowing them down.
  const typed = current?.type === "character" ? current.text.trim().toLowerCase() : "";
  const filter = (c: Character) => !typed || current?.characterId === c.id || c.name.toLowerCase().includes(typed);

  return (
    <div className="script-editor">
      <div className="script-page">
        {lines.map((line, at) => (
          <div
            key={line.id}
            className={`sl sl-${line.type} ${line.id === active ? "active" : ""} ${lineNotes?.has(line.id) ? "has-note" : ""}`}
          >
            <textarea
              ref={(box) => {
                if (box) boxes.current.set(line.id, box);
                else boxes.current.delete(line.id);
              }}
              rows={1}
              value={line.text}
              placeholder={line.id === active || lines.length === 1 ? HINTS[line.type] : ""}
              aria-label={LINE_TYPES.find((t) => t.type === line.type)?.label}
              spellCheck={line.type !== "character" && line.type !== "heading"}
              onFocus={() => setActive(line.id)}
              onBlur={() => {
                setActive((id) => (id === line.id ? null : id));
                flush();
              }}
              onChange={(e) => {
                const text = e.target.value;
                if (line.type === "character") {
                  const match = matchCharacter(cast, text);
                  edit(line.id, { text, characterId: match?.id ?? null });
                  if (match && !scene.characterIds.includes(match.id)) {
                    addSceneLink(scene.id, "characterIds", match.id);
                  }
                } else if (line.type === "action" && looksLikeHeading(text)) {
                  // "INT." or "EXT." at the start of an action line makes it a scene heading.
                  edit(line.id, { text, type: "heading" });
                } else edit(line.id, { text });
              }}
              onKeyDown={(e) => onKeyDown(e, at)}
            />
          </div>
        ))}
      </div>

      {/* The toolbar for the line you're on. On a phone it sits above the keyboard. */}
      {current ? (
        <div className="script-toolbar" style={{ bottom: keyboard }} onMouseDown={keepFocus}>
          {/* Fix notes: what's noted on this line, and a button to add one.
              Kept apart from the line types, since a note isn't part of the script. */}
          {onNote ? (
            <div className="script-notes">
              <div className="script-notes-text small">
                {(lineNotes?.get(current.id) ?? []).map((note) => (
                  <div key={note.id}>✎ {note.text}</div>
                ))}
              </div>
              <button
                type="button"
                className="button script-note-button"
                onMouseDown={keepFocus}
                onClick={() => {
                  flush(); // the line must be saved for the note to point at it
                  onNote(current);
                }}
              >
                ✎ Add fix note
              </button>
            </div>
          ) : null}
          {current.type === "character" ? (
            <div className="script-speakers">
              {[...inScene, ...others].filter(filter).map((character) => (
                <button
                  key={character.id}
                  type="button"
                  className={`cast-chip ${current.characterId === character.id ? "selected" : ""} ${inScene.includes(character) ? "" : "not-in-scene"}`}
                  style={current.characterId === character.id ? { borderColor: character.color } : undefined}
                  onMouseDown={keepFocus}
                  onClick={() => pickSpeaker(index, character)}
                  title={inScene.includes(character) ? undefined : "Not in this scene yet: picking them adds them"}
                >
                  <Portrait character={character} size={20} />
                  {character.name}
                </button>
              ))}
              {/* Typed a name nobody has: add them to the cast */}
              {current.text.trim() && !current.characterId ? (
                <button
                  type="button"
                  className="cast-chip"
                  onMouseDown={keepFocus}
                  onClick={async () => {
                    const character = await createCharacter(scene.ideaId, { name: current.text });
                    pickSpeaker(index, character);
                  }}
                >
                  + Add “{current.text.trim()}” to the cast
                </button>
              ) : null}
            </div>
          ) : null}
          <div className="script-types" role="group" aria-label="Line type">
            {LINE_TYPES.map(({ type, short, label }) => (
              <button
                key={type}
                type="button"
                className={`segment ${current.type === type ? "selected" : ""}`}
                aria-pressed={current.type === type}
                aria-label={label}
                title={`${label} (Tab switches)`}
                onMouseDown={keepFocus}
                onClick={() => {
                  const match = type === "character" ? matchCharacter(cast, current.text) : undefined;
                  edit(current.id, { type, characterId: match?.id ?? null });
                  focusNext.current = { id: current.id, caret: "end" };
                }}
              >
                {short}
              </button>
            ))}
          </div>
        </div>
      ) : (
        <p className="muted small script-help">
          Tap a line to write. Enter starts the next line, Tab changes a line's type.
        </p>
      )}
    </div>
  );
}
