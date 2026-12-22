// File: PremiseStrip.tsx
// A slim card with the idea's logline and central question, pinned at the top
// of each section (Roadmap, and later Timeline, Cast, Scenes) so every beat
// and scene can be checked against them. Tapping it goes to the overview,
// where they're edited.

import { Link } from "react-router-dom";
import type { Idea } from "../data/db.ts";

export default function PremiseStrip({ idea }: { idea: Idea }) {
  // Nothing to pin yet: show a gentle prompt instead.
  if (!idea.logline && !idea.centralQuestion) {
    return (
      <Link to={`/ideas/${idea.id}`} className="card premise-strip muted">
        Add a logline on the overview to keep it in view here.
      </Link>
    );
  }
  return (
    <Link to={`/ideas/${idea.id}`} className="card premise-strip">
      {idea.logline ? <span>{idea.logline}</span> : null}
      {idea.centralQuestion ? <span className="muted">Question: {idea.centralQuestion}</span> : null}
    </Link>
  );
}
