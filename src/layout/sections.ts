// File: sections.ts
// The list of screens inside an idea. The phone tab bar and the desktop
// sidebar both read this list, so adding a section here adds it to both.

import type { IconName } from "../components/Icon.tsx";

export type IdeaSection = {
  path: string; // URL piece after /ideas/:ideaId/ ("" is the overview)
  label: string; // text shown in the tab bar and sidebar
  icon: IconName;
  phase: number; // build phase that fills this screen in (see the overhaul plan)
  tab: boolean; // shown in the phone's bottom tab bar? (the sidebar shows every section)
  filmOnly?: boolean; // only for films (hidden for short stories)
};

export const IDEA_SECTIONS: IdeaSection[] = [
  // The overview isn't a tab on the phone: you reach it by tapping the idea's title.
  { path: "", label: "Overview", icon: "overview", phase: 1, tab: false },
  { path: "roadmap", label: "Roadmap", icon: "roadmap", phase: 1, tab: true },
  { path: "timeline", label: "Timeline", icon: "timeline", phase: 2, tab: true },
  { path: "cast", label: "Cast", icon: "cast", phase: 3, tab: true },
  { path: "scenes", label: "Scenes", icon: "scenes", phase: 4, tab: true },
  // Opened from the overview on a phone, to keep the tab bar to four tabs.
  { path: "mood", label: "Mood board", icon: "mood", phase: 2, tab: false },
  { path: "revisions", label: "Revisions", icon: "revisions", phase: 6, tab: false },
  { path: "production", label: "Production", icon: "production", phase: 7, tab: false, filmOnly: true },
];

// Width (in CSS pixels) where the layout switches from phone to desktop.
// Keep in sync with the @media rules in index.css.
export const DESKTOP_MIN_WIDTH = 900;
