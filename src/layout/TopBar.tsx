// File: TopBar.tsx
// The bar across the top of every signed-in screen.
//
// Phone: a back button (inside an idea), the title, and a settings button.
// Desktop: the title on the left and the + New button on the right
// (the sidebar already has the other links).

import { Link } from "react-router-dom";
import Icon from "../components/Icon.tsx";
import SyncBadge from "../components/SyncBadge.tsx";
import { useIdea } from "../data/ideas.ts";
import QuickAddButton from "./QuickAddButton.tsx";

export default function TopBar({ ideaId }: { ideaId?: string }) {
  // Inside an idea, the title shows the idea's name (read from the device database).
  const idea = useIdea(ideaId);
  return (
    <header className="top-bar">
      {ideaId ? (
        // Inside an idea: back to the list (phone only; desktop has the sidebar).
        <Link to="/" className="button phone-only" aria-label="Back to ideas">
          <Icon name="back" size={16} /> Ideas
        </Link>
      ) : null}

      {/* The title. Inside an idea it links to the idea's overview. */}
      <Link to={ideaId ? `/ideas/${ideaId}` : "/"} className="top-bar-title">
        {ideaId ? (idea?.title ?? "") : "FilmBoard"}
      </Link>

      <div className="top-bar-actions">
        <SyncBadge />
        <Link to="/settings" className="button icon-button phone-only" aria-label="Settings">
          <Icon name="settings" />
        </Link>
        <span className="desktop-only">
          <QuickAddButton variant="toolbar" />
        </span>
      </div>
    </header>
  );
}
