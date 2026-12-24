// File: SceneNav.tsx
// The views of an idea's scenes, shown as a switch at the top of each:
//   Corkboard  - index cards in telling order (drag to reorder)
//   Order      - telling order next to story order (flashbacks show up here)
//   Locations  - where scenes happen
//   Threads    - subplots that scenes and events can be tagged with
//   Script     - every scene's chosen draft together, with export
//                (called "Manuscript" for a short story)

import { NavLink } from "react-router-dom";

export default function SceneNav({ ideaId, story = false }: { ideaId: string; story?: boolean }) {
  const views = [
    { to: `/ideas/${ideaId}/scenes`, label: "Corkboard", end: true },
    { to: `/ideas/${ideaId}/scenes/order`, label: "Order", end: false },
    { to: `/ideas/${ideaId}/scenes/locations`, label: "Locations", end: false },
    { to: `/ideas/${ideaId}/scenes/threads`, label: "Threads", end: false },
    { to: `/ideas/${ideaId}/scenes/script`, label: story ? "Manuscript" : "Script", end: false },
  ];
  return (
    <nav className="segmented cast-nav" aria-label="Scene views">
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
