// File: ScenesPage.tsx
// The corkboard: every scene as an index card, in TELLING order (the order
// the audience sees things). Drag a card to move it; the timeline's story
// order doesn't change, which is how a flashback stays a flashback.
//
// Each card shows its number, scene heading (INT. PLACE - DAY), title, a
// bit of the summary, its status, its threads (coloured stripes) and who's
// in it. Tap a thread under "Show" to fade every card not in it, to see
// whether a subplot goes quiet for too long. Tap a card to open the scene.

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
import { rectSortingStrategy, SortableContext, sortableKeyboardCoordinates, useSortable } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { useRef, useState, type FormEvent } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import PremiseStrip from "../components/PremiseStrip.tsx";
import { EventFaces } from "../components/EventCast.tsx";
import SceneNav from "../components/SceneNav.tsx";
import { useCharacters } from "../data/characters.ts";
import type { Character, Location, Scene, Thread } from "../data/db.ts";
import { useIdea } from "../data/ideas.ts";
import {
  createScene,
  moveScene,
  SCENE_STATUSES,
  sceneHeading,
  useLocations,
  useScenes,
  useThreads,
} from "../data/scenes.ts";
import NotFoundPage from "./NotFoundPage.tsx";

// One index card. useSortable wires it into drag and drop.
function SceneCard({
  scene,
  number,
  location,
  threads,
  faces,
  faded,
  onOpen,
}: {
  scene: Scene;
  number: number;
  location: Location | undefined;
  threads: Thread[];
  faces: Character[];
  faded: boolean;
  onOpen: () => void;
}) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id: scene.id });
  const heading = sceneHeading(scene, location);
  return (
    <li
      ref={setNodeRef}
      className={`scene-card card ${isDragging ? "dragging" : ""} ${faded ? "faded" : ""}`}
      style={{ transform: CSS.Transform.toString(transform), transition }}
      {...attributes}
      {...listeners}
      onClick={onOpen}
      onKeyDown={(e) => {
        if (e.key === "Enter") onOpen();
        listeners?.onKeyDown?.(e);
      }}
      aria-label={`Scene ${number}: ${scene.title || "untitled"}. Drag to reorder, Enter to open.`}
    >
      {/* Thread stripes down the left edge */}
      <span className="scene-stripes" aria-hidden="true">
        {threads.map((thread) => (
          <span key={thread.id} style={{ background: thread.color }} />
        ))}
      </span>
      <span className="scene-card-top">
        <span className="scene-number">{number}</span>
        <span className={`scene-status status-${scene.status}`}>
          {SCENE_STATUSES.find((s) => s.status === scene.status)?.label}
        </span>
      </span>
      {heading ? <span className="scene-heading">{heading}</span> : null}
      <strong className="scene-title">{scene.title || "Untitled scene"}</strong>
      {scene.summary ? <span className="scene-summary muted small">{scene.summary}</span> : null}
      <EventFaces cast={faces} />
    </li>
  );
}

export default function ScenesPage() {
  const { ideaId } = useParams();
  const idea = useIdea(ideaId);
  const scenes = useScenes(ideaId);
  const locations = useLocations(ideaId);
  const threads = useThreads(ideaId);
  const cast = useCharacters(ideaId);
  const navigate = useNavigate();
  const [title, setTitle] = useState("");
  const [only, setOnly] = useState<string | null>(null); // thread filter
  const justDragged = useRef(false);

  // Mouse: drag after 6px. Touch: hold briefly first, so swiping still scrolls.
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
    useSensor(TouchSensor, { activationConstraint: { delay: 250, tolerance: 6 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );

  if (idea === undefined || scenes === undefined || locations === undefined || threads === undefined || !cast) {
    return null;
  }
  if (idea === null) return <NotFoundPage />;

  async function add(e: FormEvent) {
    e.preventDefault();
    if (!title.trim()) return;
    await createScene(idea!.id, { title });
    setTitle("");
  }

  function handleDragEnd(drag: DragEndEvent) {
    justDragged.current = true;
    window.setTimeout(() => (justDragged.current = false), 100);
    if (!drag.over || drag.active.id === drag.over.id) return;
    const toIndex = scenes!.findIndex((scene) => scene.id === drag.over!.id);
    moveScene(idea!.id, String(drag.active.id), toIndex);
  }

  return (
    <section className="page">
      <PremiseStrip idea={idea} />
      <h1 className="page-title on-paper">Scenes</h1>
      <SceneNav ideaId={idea.id} story={idea.format === "short_story"} />

      {threads.length > 0 && scenes.length > 0 ? (
        <div className="arc-controls">
          <span className="muted small">Show:</span>
          {threads.map((thread) => (
            <button
              key={thread.id}
              type="button"
              className={`cast-chip ${only === thread.id ? "selected" : ""}`}
              style={only === thread.id ? { borderColor: thread.color } : undefined}
              aria-pressed={only === thread.id}
              onClick={() => setOnly(only === thread.id ? null : thread.id)}
            >
              <span className="thread-dot" style={{ background: thread.color }} />
              {thread.name}
            </button>
          ))}
        </div>
      ) : null}

      {scenes.length === 0 ? (
        <div className="card">
          <p>
            Scenes are the story in the order the audience sees it. Add your first one below, then link it to its beat,
            the events it shows and who's in it.
          </p>
        </div>
      ) : (
        <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={handleDragEnd}>
          <SortableContext items={scenes.map((scene) => scene.id)} strategy={rectSortingStrategy}>
            <ol className="corkboard">
              {scenes.map((scene, i) => (
                <SceneCard
                  key={scene.id}
                  scene={scene}
                  number={i + 1}
                  location={locations.find((l) => l.id === scene.locationId)}
                  threads={threads.filter((t) => scene.threadIds.includes(t.id))}
                  faces={cast.filter((c) => scene.characterIds.includes(c.id))}
                  faded={only !== null && !scene.threadIds.includes(only)}
                  onOpen={() => {
                    if (!justDragged.current) navigate(`/ideas/${idea.id}/scenes/s/${scene.id}`);
                  }}
                />
              ))}
            </ol>
          </SortableContext>
        </DndContext>
      )}

      {scenes.length > 1 ? (
        <p className="muted on-paper small">Drag a card to change the order the audience sees the scenes in.</p>
      ) : null}

      <form className="card stack" onSubmit={add}>
        <label className="field">
          <span>Add a scene</span>
          <input
            className="input"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="e.g. Jess freezes at the rip"
          />
        </label>
        <button type="submit" className="button button-primary" disabled={!title.trim()}>
          Add scene
        </button>
      </form>

      {threads.length === 0 && scenes.length > 0 ? (
        <p className="muted on-paper small">
          Tip: add <Link to={`/ideas/${idea.id}/scenes/threads`}>threads</Link> (A-story, B-story…) to colour-code your
          scenes.
        </p>
      ) : null}
    </section>
  );
}
