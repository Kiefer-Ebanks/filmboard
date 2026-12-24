// File: Icon.tsx
// A tiny icon set drawn with SVG paths, so we don't need an icon library.
// Usage: <Icon name="plus" />. Icons use currentColor, so they take the
// text colour of whatever they sit in (purple in an active tab, grey otherwise).

// Each entry is the SVG path data for one 24 x 24 icon.
const PATHS = {
  plus: "M12 5v14M5 12h14",
  back: "M15 5l-7 7 7 7",
  search: "M11 5a6 6 0 1 0 0 12a6 6 0 1 0 0-12M20 20l-4.5-4.5",
  ideas: "M4 5h16v14H4zM4 15h16M9 9h6", // a storyboard card
  inbox: "M4 13l2-8h12l2 8v6H4zM4 13h5l1 2h4l1-2h5",
  settings:
    "M12 9a3 3 0 1 0 0 6a3 3 0 1 0 0-6M12 3v3M12 18v3M3 12h3M18 12h3M5.6 5.6l2.1 2.1M16.3 16.3l2.1 2.1M5.6 18.4l2.1-2.1M16.3 7.7l2.1-2.1",
  overview: "M4 4h7v7H4zM13 4h7v7h-7zM4 13h7v7H4zM13 13h7v7h-7z",
  roadmap: "M5 5h2M5 12h2M5 19h2M10 5h9M10 12h9M10 19h9",
  timeline: "M3 12h18M7 8v8M12 6v12M17 9v6",
  cast: "M9 5a3 3 0 1 0 0 6a3 3 0 1 0 0-6M3 20c0-3 3-5 6-5s6 2 6 5M16 6a3 3 0 0 1 0 6M18 15c2 1 3 3 3 5",
  scenes: "M3 6h18v12H3zM3 10h18M8 6v4M13 6v4M18 6v4",
  mood: "M4 4h16v16H4zM4 16l5-5 4 4 2-2 5 5M15 8a1.5 1.5 0 1 0 0 .1", // a picture on a board
  revisions: "M4 20h4L19 9l-4-4L4 16zM13.5 6.5l4 4M14 20h6", // a pencil, for the revision queue
  production: "M4 9h16v11H4zM4 9l2-5 3 1-2 4M9 5l3 1-2 3M13 6l3 1-2 2M17 7l3 1-1 1", // a clapperboard
  cloud: "M7 18h10a4 4 0 0 0 0-8a6 6 0 0 0-11.5 1.5A3.5 3.5 0 0 0 7 18",
  cloudOff:
    "M7 18h10a4 4 0 0 0 1.5-.3M20.5 14.5A4 4 0 0 0 17 10a6 6 0 0 0-8.3-4.6M5.5 11.5A3.5 3.5 0 0 0 7 18M3 3l18 18",
} as const;

export type IconName = keyof typeof PATHS;

export default function Icon({ name, size = 20 }: { name: IconName; size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true" // the button or link around the icon carries the label
    >
      <path d={PATHS[name]} />
    </svg>
  );
}
