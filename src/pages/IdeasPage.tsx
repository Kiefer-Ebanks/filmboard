// File: IdeasPage.tsx
// The home screen: your ideas as rows inside one white board (like the
// original FilmBoard list). Each row shows the title, the logline underneath,
// and the format and writing stage, with a purple arrow to open it.
// Pinned ideas come first. Press and hold a card (or use its ⋯ button) for
// Pin, Archive, Duplicate and Delete. Archived ideas hide behind a toggle.

import { useRef, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import Sheet from "../components/Sheet.tsx";
import type { Idea } from "../data/db.ts";
import { deleteIdea, duplicateIdea, FORMAT_LABELS, STAGE_LABELS, updateIdea, useIdeas } from "../data/ideas.ts";

// How long you hold a card before its menu opens (milliseconds).
const LONG_PRESS_MS = 500;

function IdeaCard({ idea, onMenu }: { idea: Idea; onMenu: () => void }) {
  // Long-press: start a timer when the finger goes down; if it's still down
  // when the timer fires, open the menu and cancel the tap that would follow.
  const timer = useRef<number | undefined>(undefined);
  const longPressed = useRef(false);

  function startPress() {
    longPressed.current = false;
    timer.current = window.setTimeout(() => {
      longPressed.current = true;
      onMenu();
    }, LONG_PRESS_MS);
  }

  function endPress() {
    window.clearTimeout(timer.current);
  }

  return (
    <li className="idea-row-wrap">
      <Link
        to={`/ideas/${idea.id}`}
        className="idea-row"
        onPointerDown={startPress}
        onPointerUp={endPress}
        onPointerLeave={endPress}
        onPointerCancel={endPress} // the finger started scrolling instead
        onContextMenu={(event) => event.preventDefault()} // stop the phone's own link menu
        onClick={(event) => {
          if (longPressed.current) event.preventDefault(); // the hold opened the menu; don't open the idea
        }}
      >
        <span className="idea-row-text">
          <strong className="idea-row-title">
            {idea.pinned ? <span aria-label="Pinned">📌 </span> : null}
            {idea.title}
          </strong>
          {idea.logline ? <span className="idea-row-logline">{idea.logline}</span> : null}
          {/* Format and writing stage, e.g. "Short film · Roadmap" */}
          <span className="idea-row-meta">
            {FORMAT_LABELS[idea.format]} · {STAGE_LABELS[idea.stage]}
          </span>
        </span>
        <span className="idea-row-arrow" aria-hidden="true">
          →
        </span>
      </Link>
      {/* The same menu for mouse and keyboard users, who can't long-press */}
      <button
        type="button"
        className="button icon-button idea-row-menu"
        aria-label={`Options for ${idea.title}`}
        onClick={onMenu}
      >
        ⋯
      </button>
    </li>
  );
}

export default function IdeasPage() {
  const [showArchived, setShowArchived] = useState(false);
  const ideas = useIdeas(showArchived);
  const navigate = useNavigate();
  // The idea whose menu is open (null = no menu).
  const [menuFor, setMenuFor] = useState<Idea | null>(null);

  // Each menu action closes the menu first, then does its job.
  async function act(action: (idea: Idea) => Promise<unknown>) {
    const idea = menuFor;
    setMenuFor(null);
    if (idea) await action(idea);
  }

  return (
    <section className="page">
      <div className="page-head">
        <h1 className="page-title on-paper">{showArchived ? "Archived ideas" : "Your ideas"}</h1>
        <div className="button-row">
          {!showArchived ? (
            <Link to="/new" className="button button-primary">
              New idea
            </Link>
          ) : null}
          <button type="button" className="button" onClick={() => setShowArchived(!showArchived)}>
            {showArchived ? "Back to ideas" : "Show archived"}
          </button>
        </div>
      </div>

      {/* undefined = still reading the on-device database (takes a few ms) */}
      {ideas === undefined ? null : ideas.length === 0 ? (
        <div className="card stack">
          {showArchived ? (
            <p>Nothing archived.</p>
          ) : (
            <>
              <p>No ideas yet.</p>
              <Link to="/new" className="button button-primary">
                Start your first idea
              </Link>
            </>
          )}
        </div>
      ) : (
        // One white board; rows are separated by thin lines.
        <ul className="card idea-board">
          {ideas.map((idea) => (
            <IdeaCard key={idea.id} idea={idea} onMenu={() => setMenuFor(idea)} />
          ))}
        </ul>
      )}

      <Sheet open={menuFor !== null} onClose={() => setMenuFor(null)} title={menuFor?.title ?? ""}>
        {menuFor ? (
          <div className="choice-list">
            <button
              type="button"
              className="button"
              onClick={() => act((idea) => updateIdea(idea.id, { pinned: idea.pinned ? 0 : 1 }))}
            >
              {menuFor.pinned ? "Unpin" : "Pin to the top"}
            </button>
            <button
              type="button"
              className="button"
              onClick={() => act((idea) => updateIdea(idea.id, { archived: idea.archived ? 0 : 1 }))}
            >
              {menuFor.archived ? "Unarchive" : "Archive"}
            </button>
            <button
              type="button"
              className="button"
              onClick={() =>
                act(async (idea) => {
                  const copy = await duplicateIdea(idea.id);
                  if (copy) navigate(`/ideas/${copy.id}`);
                })
              }
            >
              Duplicate
            </button>
            <button
              type="button"
              className="button button-danger"
              onClick={() =>
                act(async (idea) => {
                  if (window.confirm(`Delete "${idea.title}"? This can't be undone.`)) await deleteIdea(idea.id);
                })
              }
            >
              Delete
            </button>
          </div>
        ) : null}
      </Sheet>
    </section>
  );
}
