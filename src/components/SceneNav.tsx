// File: SceneNav.tsx
// The views of an idea's scenes, shown as a switch at the top of each:
//   Corkboard  - index cards in telling order (drag to reorder)
//   Order      - telling order next to story order (flashbacks show up here)
//   Locations  - where scenes happen
//   Threads    - subplots that scenes and events can be tagged with

import { NavLink } from "react-router-dom";

export default function SceneNav({ ideaId }: { ideaId: string }) {
  const views = [
    { to: `/ideas/${ideaId}/scenes`, label: "Corkboard", end: true },
    { to: `/ideas/${ideaId}/scenes/order`, label: "Order", end: false },
    { to: `/ideas/${ideaId}/scenes/locations`, label: "Locations", end: false },
    { to: `/ideas/${ideaId}/scenes/threads`, label: "Threads", end: false },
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
