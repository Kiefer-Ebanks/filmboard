// File: DoodleBackground.tsx
// The faint "sketchbook" layer that sits behind every screen: pencil
// storyboard frames, arrows, a spiral, a star and a few handwritten notes.
// It is purely decoration, so it ignores clicks and is hidden from screen readers.
//
// How it works: one 390 x 844 "tile" (the size of an iPhone screen) is drawn as
// an SVG <pattern>, and the pattern repeats across the whole window. On a phone
// you see one tile; on a wide desktop window the tile repeats side by side.
// The white cards of the UI are solid, so they cover the doodles underneath.

// One storyboard frame: a box, a horizon line, a stick figure and a mountain.
// x/y is the top-left corner, angle tilts the frame like a hand-drawn sketch.
function Frame({ x, y, angle }: { x: number; y: number; angle: number }) {
  const cx = x + 60; // centre of the frame, used as the rotation point
  const cy = y + 38;
  return (
    <g transform={`rotate(${angle} ${cx} ${cy})`}>
      <rect x={x} y={y} width="120" height="76" />
      <path d={`M${x} ${y + 52}H${x + 120}`} /> {/* horizon line */}
      <circle cx={x + 40} cy={y + 36} r="6" /> {/* figure's head */}
      <path d={`M${x + 40} ${y + 42}v12M${x + 34} ${y + 48}h12`} /> {/* body and arms */}
      <path d={`M${x + 80} ${y + 52}l12-18l14 18`} /> {/* mountain */}
    </g>
  );
}

// A handwritten note. tone picks pencil grey or the FilmBoard purple.
type Note = { text: string; x: number; y: number; angle: number; size: number; tone: "ink" | "accent"; opacity: number };

// The notes in one tile, positioned to match the chosen design (direction F).
const NOTES: Note[] = [
  { text: "the bell", x: 48, y: 460, angle: -8, size: 24, tone: "accent", opacity: 0.2 },
  { text: "wide, then close", x: 150, y: 118, angle: -3, size: 20, tone: "ink", opacity: 0.15 },
  { text: "shot 4?", x: 220, y: 680, angle: 5, size: 22, tone: "ink", opacity: 0.15 },
  { text: "open on fog", x: 16, y: 256, angle: -6, size: 22, tone: "ink", opacity: 0.14 },
  { text: "her hands", x: 240, y: 318, angle: 6, size: 20, tone: "accent", opacity: 0.18 },
  { text: "end on the light", x: 120, y: 790, angle: -2, size: 22, tone: "ink", opacity: 0.15 },
];

export default function DoodleBackground() {
  return (
    <div className="doodle-background" aria-hidden="true">
      <svg width="100%" height="100%">
        <defs>
          {/* patternUnits="userSpaceOnUse" means the tile is measured in pixels, not percentages */}
          <pattern id="doodle-tile" width="390" height="844" patternUnits="userSpaceOnUse">
            {/* Pencil-grey sketches */}
            <g fill="none" style={{ stroke: "var(--ink)" }} strokeOpacity="0.16" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round">
              <Frame x={230} y={20} angle={4} />
              <Frame x={-20} y={300} angle={-5} />
              <Frame x={250} y={560} angle={-3} />
              <Frame x={20} y={690} angle={6} />
              <path d="M40 120c30-18 70-18 90 4" /> {/* curved arrow */}
              <path d="M122 118l8 6l2-10" /> {/* its arrowhead */}
              <path d="M300 250c-8 14 0 30 16 30s22-18 12-26s-24 0-18 10" /> {/* spiral */}
              <path d="M60 520l6-14l6 14l-14-9h16z" /> {/* star */}
              <path d="M180 800c40-10 80 6 120-4" /> {/* squiggle */}
              <path d="M200 400c10-8 24-8 30 2" />
            </g>
            {/* Purple marks: a circled word and an arrow */}
            <g fill="none" style={{ stroke: "var(--accent)" }} strokeOpacity="0.22" strokeWidth="1.6" strokeLinecap="round">
              <ellipse cx="96" cy="452" rx="58" ry="18" transform="rotate(-8 96 452)" />
              <path d="M330 400c10 30-10 60-40 70M296 468l-8 2l6 6" />
            </g>
            {/* Handwritten notes */}
            {NOTES.map((note) => (
              <text
                key={note.text}
                x={note.x}
                y={note.y}
                transform={`rotate(${note.angle} ${note.x} ${note.y})`}
                fontSize={note.size}
                // CSS variables only work inside style, not in plain SVG attributes
                style={{ fontFamily: "var(--font-hand)", fill: note.tone === "accent" ? "var(--accent)" : "var(--ink)" }}
                opacity={note.opacity}
              >
                {note.text}
              </text>
            ))}
          </pattern>
        </defs>
        {/* One rectangle the size of the window, painted with the repeating tile */}
        <rect width="100%" height="100%" fill="url(#doodle-tile)" />
      </svg>
    </div>
  );
}
