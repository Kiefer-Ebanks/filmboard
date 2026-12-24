// File: useIsDesktop.ts
// React hook: true when the window is wide enough for the desktop layout.
// Most layout changes are done in CSS (@media rules), but a few screens need
// to know in code, such as the timeline, which drags sideways on desktop and
// up and down on a phone.

import { useSyncExternalStore } from "react";
import { DESKTOP_MIN_WIDTH } from "../layout/sections.ts";

const query = `(min-width: ${DESKTOP_MIN_WIDTH}px)`;

// Tell React how to listen for the window crossing the breakpoint...
function subscribe(onChange: () => void) {
  const media = window.matchMedia(query);
  media.addEventListener("change", onChange);
  return () => media.removeEventListener("change", onChange);
}

// ...and how to read the current answer.
function isDesktopNow() {
  return window.matchMedia(query).matches;
}

export function useIsDesktop(): boolean {
  return useSyncExternalStore(subscribe, isDesktopNow);
}
