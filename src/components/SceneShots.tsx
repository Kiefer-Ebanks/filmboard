// File: SceneShots.tsx
// A scene's shot list (films): the "Shots" tab of the scene page.
// Each shot has a number (1A, 1B... from the scene's number and its place
// in the list, or any name you type over it, like "2" or "3B"), a storyboard frame you draw or photograph, the shot size,
// angle, movement and lens, what we see, and who's in it. Drag the ⋮⋮
// handle to reorder. Tick "Shot" on the day once it's done.

import {
  closestCenter,
  DndContext,
  KeyboardSensor,
  PointerSensor,
  TouchSensor,
  useSensor,
  useSensors,
  type DragEndEvent,
} from "@dnd-kit/core";
import {
  SortableContext,
  sortableKeyboardCoordinates,
  useSortable,
  verticalListSortingStrategy,
} from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { useState } from "react";
import type { Character, Scene, Shot } from "../data/db.ts";
import {
  createShot,
  deleteShot,
  moveShot,
  SHOT_ANGLES,
  SHOT_MOVES,
  SHOT_SIZE_NAMES,
  SHOT_SIZES,
  shotNumber,
  updateShot,
  useSceneShots,
} from "../data/production.ts";
import { toggled } from "../data/scenes.ts";
import { shrunkPhoto } from "../lib/images.ts";
import Portrait from "./Portrait.tsx";
import Sheet from "./Sheet.tsx";
import SketchPad from "./SketchPad.tsx";
import TextField from "./TextField.tsx";

const FRAME_WIDTH = 640; // saved width of a storyboard frame, in pixels (16:9)

// One shot's card. useSortable wires it into drag and drop; only the handle
// starts a drag, so typing in the boxes works as usual.
function ShotCard({
  shot,
  number,
  cast,
  onFrame,
}: {
  shot: Shot;
  number: string; // its automatic number, shown until you name it yourself
  cast: Character[]; // the scene's cast, to pick who's in the shot
  onFrame: () => void;
}) {
  const { attributes, listeners, setNodeRef, setActivatorNodeRef, transform, transition, isDragging } = useSortable({
    id: shot.id,
  });
  const [deleting, setDeleting] = useState(false);
  const [label, setLabel] = useState(shot.label ?? ""); // typed here, so the cursor doesn't jump
  return (
    <li
      ref={setNodeRef}
      className={`shot-card card ${isDragging ? "dragging" : ""} ${shot.done ? "shot-done" : ""}`}
      style={{ transform: CSS.Transform.toString(transform), transition }}
    >
      <div className="shot-top">
        <button
          type="button"
          ref={setActivatorNodeRef}
          className="icon-button drag-handle"
          aria-label={`Move shot ${label || number}`}
          {...attributes}
          {...listeners}
        >
          ⋮⋮
        </button>
        {/* The shot's name: type over the automatic number to rename it */}
        <input
          className="shot-number shot-name"
          value={label}
          placeholder={number}
          aria-label={`Shot name (leave empty for ${number})`}
          title="Rename this shot"
          onChange={(e) => {
            setLabel(e.target.value);
            updateShot(shot.id, { label: e.target.value });
          }}
        />
        <span className="muted small grow">{SHOT_SIZE_NAMES[shot.size] ?? shot.size}</span>
        <label className="shot-shot small">
          <input
            type="checkbox"
            checked={shot.done === 1}
            onChange={() => updateShot(shot.id, { done: shot.done ? 0 : 1 })}
          />
          Shot
        </label>
      </div>

      <div className="shot-body">
        {/* The storyboard frame: tap to draw (or keep drawing) */}
        <button
          type="button"
          className="shot-frame"
          onClick={onFrame}
          aria-label={`Storyboard frame for ${label || number}`}
        >
          {shot.image ? <img src={shot.image} alt="" /> : <span className="muted small">+ Draw the frame</span>}
        </button>

        <div className="shot-fields">
          <div className="shot-grid">
            <TextField
              label="Size"
              value={shot.size}
              suggestions={SHOT_SIZES}
              onSave={(size) => updateShot(shot.id, { size })}
            />
            <TextField
              label="Angle"
              value={shot.angle}
              suggestions={SHOT_ANGLES}
              onSave={(angle) => updateShot(shot.id, { angle })}
            />
            <TextField
              label="Movement"
              value={shot.movement}
              suggestions={SHOT_MOVES}
              onSave={(movement) => updateShot(shot.id, { movement })}
            />
            <TextField
              label="Lens"
              value={shot.lens}
              placeholder="e.g. 35mm"
              onSave={(lens) => updateShot(shot.id, { lens })}
            />
          </div>
          <TextField
            label="What we see"
            multiline
            rows={2}
            value={shot.description}
            onSave={(description) => updateShot(shot.id, { description })}
          />
          {cast.length > 0 ? (
            <div className="cast-chips">
              {cast.map((character) => {
                const on = shot.characterIds.includes(character.id);
                return (
                  <button
                    key={character.id}
                    type="button"
                    className={`cast-chip small-chip ${on ? "selected" : ""}`}
                    style={on ? { borderColor: character.color } : undefined}
                    aria-pressed={on}
                    onClick={() => updateShot(shot.id, { characterIds: toggled(shot.characterIds, character.id) })}
                  >
                    <Portrait character={character} size={18} />
                    {character.name}
                  </button>
                );
              })}
            </div>
          ) : null}
          <button
            type="button"
            className="link-button shot-delete"
            onBlur={() => setDeleting(false)}
            onClick={() => (deleting ? deleteShot(shot.id) : setDeleting(true))}
          >
            {deleting ? "Tap again to delete this shot" : "Delete shot"}
          </button>
        </div>
      </div>
    </li>
  );
}

export default function SceneShots({
  scene,
  sceneIndex,
  cast,
}: {
  scene: Scene;
  sceneIndex: number; // its place in the telling order, for shot numbers
  cast: Character[]; // the scene's cast
}) {
  const shots = useSceneShots(scene.id);
  const [framing, setFraming] = useState<Shot | null>(null); // the shot whose frame is being drawn

  // Mouse: drag after 6px. Touch: hold briefly first, so swiping still scrolls.
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
    useSensor(TouchSensor, { activationConstraint: { delay: 200, tolerance: 6 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );

  if (!shots) return null;

  function handleDragEnd(drag: DragEndEvent) {
    if (!drag.over || drag.active.id === drag.over.id || !shots) return;
    const to = shots.findIndex((shot) => shot.id === drag.over!.id);
    moveShot(scene.id, String(drag.active.id), to);
  }

  return (
    <div className="stack">
      <div className="page-head">
        <h2 className="writing-title">{scene.title || "Untitled scene"}</h2>
        <span className="muted small">
          {shots.length} {shots.length === 1 ? "shot" : "shots"}
          {shots.length > 0 ? ` · ${shots.filter((shot) => shot.done).length} filmed` : ""}
        </span>
      </div>

      {shots.length === 0 ? (
        <div className="card">
          <p className="muted">
            Plan how this scene is filmed, one shot at a time: how big, from where, how the camera moves, and a
            storyboard frame of each.
          </p>
        </div>
      ) : (
        <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={handleDragEnd}>
          <SortableContext items={shots.map((shot) => shot.id)} strategy={verticalListSortingStrategy}>
            <ol className="shot-list">
              {shots.map((shot, i) => (
                <ShotCard
                  key={shot.id}
                  shot={shot}
                  number={shotNumber(sceneIndex, i)}
                  cast={cast}
                  onFrame={() => setFraming(shot)}
                />
              ))}
            </ol>
          </SortableContext>
        </DndContext>
      )}

      <div className="button-row">
        <button type="button" className="button button-primary" onClick={() => createShot(scene)}>
          + Add a shot
        </button>
        {shots.length === 0 ? (
          // A quick start: the usual coverage of a dialogue scene
          <button
            type="button"
            className="button"
            onClick={async () => {
              await createShot(scene, { size: "WS", description: "Establishing: where we are" });
              await createShot(scene, { size: "MS", description: "" });
              await createShot(scene, { size: "CU", description: "" });
            }}
          >
            Start with wide, medium, close-up
          </button>
        ) : null}
      </div>

      {/* Draw the storyboard frame, or use a photo */}
      <Sheet open={framing !== null} onClose={() => setFraming(null)} title="Storyboard frame">
        {framing ? (
          <div className="stack">
            <SketchPad
              wide
              initialStrokes={framing.strokes}
              savedSize={FRAME_WIDTH}
              saveLabel="Save frame"
              onSave={async (image, strokes) => {
                await updateShot(framing.id, { image, strokes });
                setFraming(null);
              }}
              onPhoto={async (file) => {
                await updateShot(framing.id, { image: await shrunkPhoto(file, FRAME_WIDTH), strokes: [] });
                setFraming(null);
              }}
            />
            {framing.image ? (
              <button
                type="button"
                className="button button-danger"
                onClick={async () => {
                  await updateShot(framing.id, { image: "", strokes: [] });
                  setFraming(null);
                }}
              >
                Remove frame
              </button>
            ) : null}
          </div>
        ) : null}
      </Sheet>
    </div>
  );
}
