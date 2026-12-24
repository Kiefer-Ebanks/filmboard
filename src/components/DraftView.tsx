// File: DraftView.tsx
// A draft shown read-only: screenplay lines laid out like the editor's
// page, or prose as paragraphs. Used to compare drafts side by side and
// in the whole script / manuscript.

import type { Script } from "../data/db.ts";

export default function DraftView({ script, prose }: { script: Script; prose: boolean }) {
  if (prose) {
    return (
      <>
        {script.prose
          .split(/\n+/)
          .filter((paragraph) => paragraph.trim())
          .map((paragraph, i) => (
            <p key={i}>{paragraph}</p>
          ))}
      </>
    );
  }
  return (
    <>
      {script.lines
        .filter((line) => line.text.trim())
        .map((line) => (
          <div key={line.id} className={`sl sl-${line.type}`}>
            <div className="sl-text">
              {line.type === "parenthetical" && !line.text.startsWith("(") ? `(${line.text})` : line.text}
            </div>
          </div>
        ))}
    </>
  );
}
