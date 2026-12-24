// File: TabBar.tsx
// The phone's bottom navigation bar (hidden on desktop by CSS).
//
// Outside an idea it shows:   Ideas   [+]   Inbox
// Inside an idea it shows:    Roadmap  Timeline  [+]  Cast  Scenes
// Inside an idea the Overview is reached by tapping the idea's name in the
// top bar, which keeps the + exactly in the middle with two tabs on each side.

import { NavLink } from "react-router-dom";
import Icon, { type IconName } from "../components/Icon.tsx";
import { useInboxCount } from "../data/notes.ts";
import QuickAddButton from "./QuickAddButton.tsx";
import { IDEA_SECTIONS } from "./sections.ts";

// One tab: an icon with a small label underneath.
// NavLink adds the "active" class automatically when its URL is the current one.
// badge: an optional number shown in a purple bubble (e.g. notes in the Inbox).
function Tab({
  to,
  label,
  icon,
  end,
  badge,
}: {
  to: string;
  label: string;
  icon: IconName;
  end?: boolean;
  badge?: number;
}) {
  return (
    <NavLink to={to} end={end} className="tab">
      <span className="tab-icon">
        <Icon name={icon} />
        {badge ? <span className="badge">{badge}</span> : null}
      </span>
      <span>{label}</span>
    </NavLink>
  );
}

export default function TabBar({ ideaId }: { ideaId?: string }) {
  const inboxCount = useInboxCount();
  if (ideaId) {
    // The sections marked as tabs (see sections.ts), split two on each side of the +.
    const tabs = IDEA_SECTIONS.filter((s) => s.tab);
    const left = tabs.slice(0, 2);
    const right = tabs.slice(2);
    return (
      <nav className="tab-bar" aria-label="Idea sections">
        {left.map((s) => (
          <Tab key={s.path} to={`/ideas/${ideaId}/${s.path}`} label={s.label} icon={s.icon} />
        ))}
        <QuickAddButton variant="tab" />
        {right.map((s) => (
          <Tab key={s.path} to={`/ideas/${ideaId}/${s.path}`} label={s.label} icon={s.icon} />
        ))}
      </nav>
    );
  }

  return (
    <nav className="tab-bar tab-bar-3" aria-label="Main">
      <Tab to="/" label="Ideas" icon="ideas" end />
      <QuickAddButton variant="tab" />
      <Tab to="/inbox" label="Inbox" icon="inbox" badge={inboxCount} />
    </nav>
  );
}
