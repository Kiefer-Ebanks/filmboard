// File: ChangesView.tsx
// What changed between an older version of a draft (a snapshot) and the
// draft now. Lines the two share are shown plainly; lines only the old
// version had are struck through in red; new lines are marked in green.

import type { ScriptLine } from "../data/db.ts";
import { compareLines, lineKey, paragraphs } from "../data/revisions.ts";

type Version = { lines: ScriptLine[]; prose: string };

export default function ChangesView({ before, after, prose }: { before: Version; after: Version; prose: boolean }) {
  if (prose) {
    const changes = compareLines(paragraphs(before.prose), paragraphs(after.prose), (p) => p.trim());
    if (changes.every((change) => change.kind === "same")) return <p className="muted small">No changes.</p>;
    return (
      <>
        {changes.map((change, i) => (
          <p key={i} className={`chg-${change.kind}`}>
            {change.item}
          </p>
        ))}
      </>
    );
  }
  const written = (lines: ScriptLine[]) => lines.filter((line) => line.text.trim());
  const changes = compareLines(written(before.lines), written(after.lines), lineKey);
  if (changes.every((change) => change.kind === "same")) return <p className="muted small">No changes.</p>;
  return (
    <>
      {changes.map((change, i) => (
        <div key={i} className={`sl sl-${change.item.type} chg-${change.kind}`}>
          <div className="sl-text">{change.item.text}</div>
        </div>
      ))}
    </>
  );
}
