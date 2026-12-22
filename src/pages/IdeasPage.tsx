// File: IdeasPage.tsx
// The home screen: your ideas as cards. Phase 1 adds the cover image, stage,
// pinning and archiving; for now each card shows the format, title and logline.

import { Link } from "react-router-dom";
import { FORMAT_LABELS, useIdeas } from "../data/ideas.ts";

export default function IdeasPage() {
  const ideas = useIdeas();

  return (
    <section className="page">
      <h1 className="page-title on-paper">Your ideas</h1>

      {/* undefined = still reading the on-device database (takes a few ms) */}
      {ideas === undefined ? null : ideas.length === 0 ? (
        <div className="card stack">
          <p>No ideas yet.</p>
          <Link to="/new" className="button button-primary">
            Start your first idea
          </Link>
        </div>
      ) : (
        <ul className="idea-list">
          {ideas.map((idea) => (
            <li key={idea.id}>
              <Link to={`/ideas/${idea.id}`} className="card idea-card">
                <span className="chip">{FORMAT_LABELS[idea.format]}</span>
                <strong className="idea-card-title">{idea.title}</strong>
                {idea.logline ? <span className="muted">{idea.logline}</span> : null}
              </Link>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
