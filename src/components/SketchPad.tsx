// File: SketchPad.tsx
// A sketch pad for drawing with your finger (or mouse or pen): pens, an
// eraser, sizes, a big Undo and Clear. Used for character portraits and
// scene reference sketches, and (wide, 16:9) for storyboard frames.
//
// Drawing uses perfect-freehand (free, MIT licence), which turns the points
// your finger passes through into a smooth, natural-looking stroke. Phones
// don't report finger pressure, so it fakes pressure from speed: fast
// strokes come out thinner, like a real pen.
//
// It gives back two things when you save: a JPEG of the drawing, and the
// strokes themselves, so the drawing can be opened and drawn on again later.

import { getStroke } from "perfect-freehand";
import { useEffect, useRef, useState, type ChangeEvent, type PointerEvent } from "react";

// One stroke: the points it passed through (x, y, pressure), its colour and
// size. colour "eraser" rubs out what's under it.
type Stroke = { points: [number, number, number][]; color: string; size: number };

const CANVAS_SIZE = 320; // drawing area's width, in CSS pixels (and the strokes' coordinates)
const WIDE_HEIGHT = 180; // a wide pad's height: 16:9, like a film frame
const PENS = ["#1b2333", "#6b7280", "#5b5bd6", "#d6455b", "#c98a5a", "#1f8a70"];
const SIZES = [
  { label: "Thin", size: 4 },
  { label: "Medium", size: 8 },
  { label: "Thick", size: 16 },
];

// The outline of a stroke, from perfect-freehand, as a shape the canvas can fill.
function strokePath(stroke: Stroke): Path2D {
  const outline = getStroke(stroke.points, {
    size: stroke.size,
    thinning: 0.5,
    smoothing: 0.5,
    streamline: 0.5,
    simulatePressure: true,
  });
  const path = new Path2D();
  outline.forEach(([x, y], index) => (index === 0 ? path.moveTo(x, y) : path.lineTo(x, y)));
  path.closePath();
  return path;
}

// Draw strokes onto a canvas, scaled to its size. Eraser strokes cut holes;
// the white background is added underneath afterwards, so they show white.
function paint(canvas: HTMLCanvasElement, strokes: Stroke[], scale: number, height = CANVAS_SIZE) {
  const ctx = canvas.getContext("2d")!;
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  ctx.setTransform(scale, 0, 0, scale, 0, 0);
  for (const stroke of strokes) {
    ctx.globalCompositeOperation = stroke.color === "eraser" ? "destination-out" : "source-over";
    ctx.fillStyle = stroke.color === "eraser" ? "#000" : stroke.color;
    ctx.fill(strokePath(stroke));
  }
  ctx.globalCompositeOperation = "destination-over"; // paint the background behind everything
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, CANVAS_SIZE, height);
  ctx.globalCompositeOperation = "source-over";
}

type SketchPadProps = {
  initialStrokes: unknown[]; // strokes saved last time, to keep drawing on
  savedSize: number; // the saved picture's width (and height, unless wide), in pixels
  wide?: boolean; // a 16:9 frame instead of a square
  saveLabel?: string;
  photoLabel?: string;
  // Called with the finished picture (a JPEG data URL, "" if empty) and its strokes.
  onSave: (image: string, strokes: unknown[]) => void | Promise<void>;
  // Called with a photo the person picked instead (omit to hide the button).
  onPhoto?: (file: File) => void | Promise<void>;
};

export default function SketchPad({
  initialStrokes,
  savedSize,
  wide = false,
  saveLabel = "Save drawing",
  photoLabel = "Use a photo instead",
  onSave,
  onPhoto,
}: SketchPadProps) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const [strokes, setStrokes] = useState<Stroke[]>(() => initialStrokes as Stroke[]);
  const [current, setCurrent] = useState<Stroke | null>(null); // the stroke being drawn right now
  const [pen, setPen] = useState(PENS[0]);
  const [size, setSize] = useState(SIZES[1].size);
  const scale = typeof window === "undefined" ? 1 : window.devicePixelRatio || 1;
  const height = wide ? WIDE_HEIGHT : CANVAS_SIZE;

  // Redraw whenever the strokes change (sharp on high-resolution screens).
  useEffect(() => {
    if (canvas.current) paint(canvas.current, current ? [...strokes, current] : strokes, scale, height);
  }, [strokes, current, scale, height]);

  // Where the pointer is, in drawing coordinates.
  function pointOf(e: PointerEvent<HTMLCanvasElement>): [number, number, number] {
    const rect = e.currentTarget.getBoundingClientRect();
    const k = CANVAS_SIZE / rect.width;
    return [(e.clientX - rect.left) * k, (e.clientY - rect.top) * k, e.pressure || 0.5];
  }

  function start(e: PointerEvent<HTMLCanvasElement>) {
    e.currentTarget.setPointerCapture(e.pointerId); // keep the stroke even if the finger leaves the canvas
    setCurrent({ points: [pointOf(e)], color: pen, size: pen === "eraser" ? size * 2 : size });
  }

  function move(e: PointerEvent<HTMLCanvasElement>) {
    if (!current) return;
    const point = pointOf(e);
    setCurrent((stroke) => (stroke ? { ...stroke, points: [...stroke.points, point] } : stroke));
  }

  function end() {
    if (current) setStrokes((list) => [...list, current]);
    setCurrent(null);
  }

  // Draw the strokes again at the saved size and hand back a JPEG.
  async function save() {
    const out = document.createElement("canvas");
    out.width = savedSize;
    out.height = Math.round((savedSize * height) / CANVAS_SIZE);
    paint(out, strokes, savedSize / CANVAS_SIZE, height);
    await onSave(strokes.length ? out.toDataURL("image/jpeg", 0.85) : "", strokes);
  }

  async function usePhoto(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (file && onPhoto) await onPhoto(file);
  }

  return (
    <div className="stack">
      <canvas
        ref={canvas}
        className={wide ? "sketch-pad sketch-pad-wide" : "sketch-pad"}
        width={CANVAS_SIZE * scale}
        height={height * scale}
        onPointerDown={start}
        onPointerMove={move}
        onPointerUp={end}
        onPointerCancel={end}
        aria-label="Drawing area"
      />

      {/* Pens, eraser and sizes */}
      <div className="sketch-tools" role="group" aria-label="Pen">
        {PENS.map((color) => (
          <button
            key={color}
            type="button"
            className={`swatch ${pen === color ? "selected" : ""}`}
            style={{ background: color }}
            aria-label={`Pen colour ${color}`}
            onClick={() => setPen(color)}
          />
        ))}
        <button
          type="button"
          className={`button sketch-eraser ${pen === "eraser" ? "selected" : ""}`}
          onClick={() => setPen("eraser")}
        >
          Eraser
        </button>
      </div>
      <div className="segmented">
        {SIZES.map((option) => (
          <button
            key={option.size}
            type="button"
            className={size === option.size ? "segment selected" : "segment"}
            onClick={() => setSize(option.size)}
          >
            {option.label}
          </button>
        ))}
      </div>

      {/* A big undo button, since fingers slip */}
      <div className="button-row">
        <button
          type="button"
          className="button sketch-undo"
          disabled={strokes.length === 0}
          onClick={() => setStrokes((list) => list.slice(0, -1))}
        >
          ↶ Undo
        </button>
        <button type="button" className="button" disabled={strokes.length === 0} onClick={() => setStrokes([])}>
          Clear
        </button>
      </div>

      <button type="button" className="button button-primary" onClick={save}>
        {saveLabel}
      </button>

      {/* Or a photo from the camera roll (or the camera, on a phone) */}
      {onPhoto ? (
        <label className="button portrait-photo">
          {photoLabel}
          <input type="file" accept="image/*" onChange={usePhoto} hidden />
        </label>
      ) : null}
    </div>
  );
}
