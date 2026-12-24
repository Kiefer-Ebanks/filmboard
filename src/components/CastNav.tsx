// File: CastNav.tsx
// The three views of an idea's cast, shown as a switch at the top of each:
//   People        - the cast list and profiles
//   Arcs          - the character arc timeline (one lane per character)
//   Relationships - the relationship board

import { NavLink } from "react-router-dom";

export default function CastNav({ ideaId }: { ideaId: string }) {
  const views = [
    { to: `/ideas/${ideaId}/cast`, label: "People", end: true },
    { to: `/ideas/${ideaId}/cast/arcs`, label: "Arcs", end: false },
    { to: `/ideas/${ideaId}/cast/relationships`, label: "Relationships", end: false },
  ];
  return (
    <nav className="segmented cast-nav" aria-label="Cast views">
      {views.map((view) => (
        <NavLink
          key={view.to}
          to={view.to}
          end={view.end}
          className={({ isActive }) => (isActive ? "segment selected" : "segment")}
        >
          {view.label}
        </NavLink>
      ))}
    </nav>
  );
}
