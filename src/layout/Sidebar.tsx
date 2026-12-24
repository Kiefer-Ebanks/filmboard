// File: Sidebar.tsx
// The desktop left sidebar (hidden on phones by CSS). It lists the main
// places (Ideas, Inbox), and when an idea is open, that idea's sections.

import { Link, NavLink } from "react-router-dom";
import Icon from "../components/Icon.tsx";
import { useIdea } from "../data/ideas.ts";
import { useInboxCount } from "../data/notes.ts";
import { IDEA_SECTIONS } from "./sections.ts";

export default function Sidebar({ ideaId }: { ideaId?: string }) {
  const inboxCount = useInboxCount(); // notes waiting to be filed
  const idea = useIdea(ideaId); // to leave out film-only sections for a short story
  return (
    <aside className="sidebar">
      <Link to="/" className="sidebar-logo">
        FilmBoard
      </Link>

      <nav aria-label="Main" className="sidebar-group">
        {/* "end" means Ideas is only highlighted on exactly "/", not on every page */}
        <NavLink to="/" end className="sidebar-link">
          <Icon name="ideas" /> Ideas
        </NavLink>
        <NavLink to="/inbox" className="sidebar-link">
          <Icon name="inbox" /> Inbox
          {inboxCount ? <span className="badge sidebar-badge">{inboxCount}</span> : null}
        </NavLink>
      </nav>

      {ideaId ? (
        <nav aria-label="Idea sections" className="sidebar-group">
          <p className="sidebar-heading">This idea</p>
          {IDEA_SECTIONS.filter((s) => !s.filmOnly || idea?.format !== "short_story").map((s) => (
            <NavLink
              key={s.path}
              to={`/ideas/${ideaId}/${s.path}`}
              end={s.path === ""} // the overview link shouldn't stay lit on sub-pages
              className="sidebar-link"
            >
              <Icon name={s.icon} /> {s.label}
            </NavLink>
          ))}
        </nav>
      ) : null}

      {/* margin-top: auto in CSS pushes this group to the bottom of the sidebar */}
      <nav aria-label="Account" className="sidebar-group sidebar-bottom">
        <NavLink to="/settings" className="sidebar-link">
          <Icon name="settings" /> Settings
        </NavLink>
      </nav>
    </aside>
  );
}
