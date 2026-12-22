// File: sections.ts
// The list of screens inside an idea. The phone tab bar and the desktop
// sidebar both read this list, so adding a section here adds it to both.

import type { IconName } from "../components/Icon.tsx";

export type IdeaSection = {
  path: string; // URL piece after /ideas/:ideaId/ ("" is the overview)
  label: string; // text shown in the tab bar and sidebar
  icon: IconName;
  phase: number; // build phase that fills this screen in (see the overhaul plan)
};

export const IDEA_SECTIONS: IdeaSection[] = [
  { path: "", label: "Overview", icon: "overview", phase: 1 },
  { path: "roadmap", label: "Roadmap", icon: "roadmap", phase: 1 },
  { path: "timeline", label: "Timeline", icon: "timeline", phase: 2 },
  { path: "cast", label: "Cast", icon: "cast", phase: 3 },
  { path: "scenes", label: "Scenes", icon: "scenes", phase: 4 },
];

// Width (in CSS pixels) where the layout switches from phone to desktop.
// Keep in sync with the @media rules in index.css.
export const DESKTOP_MIN_WIDTH = 900;
