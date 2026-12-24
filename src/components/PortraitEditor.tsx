// File: PortraitEditor.tsx
// Make a character's portrait: draw it with your finger (or mouse or pen),
// or pick a photo.
//
// Drawing uses perfect-freehand (free, MIT licence), which turns the points
// your finger passes through into a smooth, natural-looking stroke. Phones
// don't report finger pressure, so it fakes pressure from speed: fast
// strokes come out thinner, like a real pen.
//
// What gets saved:
//   - portrait: a small JPEG (256 x 256) of the drawing or photo, used
//     everywhere the character's picture shows;
//   - portraitStrokes: the drawing's strokes, so you can come back and keep
//     drawing (a photo clears them).

import { getStroke } from "perfect-freehand";
import { useEffect, useRef, useState, type ChangeEvent, type PointerEvent } from "react";
import type { Character } from "../data/db.ts";
import { updateCharacter } from "../data/characters.ts";

// One stroke: the points it passed through (x, y, pressure), its colour and
// size. colour "eraser" rubs out what's under it.
type Stroke = { points: [number, number, number][]; color: string; size: number };

const CANVAS_SIZE = 320; // drawing area, in CSS pixels
const SAVED_SIZE = 256; // the saved picture, in pixels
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
function paint(canvas: HTMLCanvasElement, strokes: Stroke[], scale: number) {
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
  ctx.fillRect(0, 0, CANVAS_SIZE, CANVAS_SIZE);
  ctx.globalCompositeOperation = "source-over";
}

// Turn a photo file into a square 256 x 256 JPEG, cut from its middle.
async function photoToPortrait(file: File): Promise<string> {
  const bitmap = await createImageBitmap(file);
  const side = Math.min(bitmap.width, bitmap.height);
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = SAVED_SIZE;
  canvas
    .getContext("2d")!
    .drawImage(bitmap, (bitmap.width - side) / 2, (bitmap.height - side) / 2, side, side, 0, 0, SAVED_SIZE, SAVED_SIZE);
  return canvas.toDataURL("image/jpeg", 0.85);
}

export default function PortraitEditor({ character, onDone }: { character: Character; onDone: () => void }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const [strokes, setStrokes] = useState<Stroke[]>(() => character.portraitStrokes as Stroke[]);
  const [current, setCurrent] = useState<Stroke | null>(null); // the stroke being drawn right now
  const [pen, setPen] = useState(PENS[0]);
  const [size, setSize] = useState(SIZES[1].size);
  const scale = typeof window === "undefined" ? 1 : window.devicePixelRatio || 1;

  // Redraw whenever the strokes change (sharp on high-resolution screens).
  useEffect(() => {
    if (canvas.current) paint(canvas.current, current ? [...strokes, current] : strokes, scale);
  }, [strokes, current, scale]);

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

  async function save() {
    const out = document.createElement("canvas");
    out.width = out.height = SAVED_SIZE;
    paint(out, strokes, SAVED_SIZE / CANVAS_SIZE);
    await updateCharacter(character.id, {
      portrait: strokes.length ? out.toDataURL("image/jpeg", 0.85) : "",
      portraitStrokes: strokes,
    });
    onDone();
  }

  async function usePhoto(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    await updateCharacter(character.id, { portrait: await photoToPortrait(file), portraitStrokes: [] });
    onDone();
  }

  return (
    <div className="stack">
      <canvas
        ref={canvas}
        className="sketch-pad"
        width={CANVAS_SIZE * scale}
        height={CANVAS_SIZE * scale}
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
        Save drawing
      </button>

      {/* Or a photo from the camera roll (or the camera, on a phone) */}
      <label className="button portrait-photo">
        Use a photo instead
        <input type="file" accept="image/*" onChange={usePhoto} hidden />
      </label>
    </div>
  );
}
