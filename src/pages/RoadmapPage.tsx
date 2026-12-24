// File: RoadmapPage.tsx
// An idea's roadmap: the story's turning points ("beats"), grouped into acts.
//
//   - Empty roadmap: pick a template (three-act, Save the Cat, ...) or start blank.
//   - Tap a beat to edit it in a sheet; tap its status to move it along
//     (Planned > Drafting > Done).
//   - Drag the ⠿ handle to reorder. Dropping a beat inside another act's
//     group moves it into that act. On a phone, press and hold the handle
//     briefly before dragging, so ordinary scrolling still works.
//   - Tap an act's name to rename it.
//   - "Change template" switches to another story shape and keeps your work
//     (see components/ChangeTemplate.tsx).
//
// Drag and drop uses dnd-kit, which handles mouse, touch and keyboard.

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
import { useState, type FormEvent } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import ChangeTemplate from "../components/ChangeTemplate.tsx";
import PremiseStrip from "../components/PremiseStrip.tsx";
import Sheet from "../components/Sheet.tsx";
import TextField from "../components/TextField.tsx";
import {
  addBeat,
  applyTemplate,
  deleteBeat,
  groupByAct,
  moveBeat,
  NEXT_STATUS,
  STATUS_LABELS,
  updateBeat,
  useBeats,
} from "../data/beats.ts";
import type { Beat, BeatStatus } from "../data/db.ts";
import { useIdea } from "../data/ideas.ts";
import { createScene, scenesPerBeat, useScenes } from "../data/scenes.ts";
import { ROADMAP_TEMPLATES } from "../data/templates.ts";
import NotFoundPage from "./NotFoundPage.tsx";

// ---------------------------------------------------------------------------
// One beat card. useSortable wires it into the drag and drop list.
// ---------------------------------------------------------------------------
function BeatCard({
  beat,
  number,
  sceneCount,
  onOpen,
}: {
  beat: Beat;
  number: number;
  sceneCount: number; // scenes filed under this beat; 0 is flagged so gaps stand out
  onOpen: () => void;
}) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id: beat.id });
  const style = {
    transform: CSS.Transform.toString(transform), // moves the card while dragging
    transition,
  };

  return (
    <li ref={setNodeRef} style={style} className={`card beat-card beat-${beat.status} ${isDragging ? "dragging" : ""}`}>
      {/* The handle is the only part that starts a drag ({...listeners}) */}
      <button type="button" className="beat-handle" aria-label={`Move ${beat.title}`} {...attributes} {...listeners}>
        ⠿
      </button>
      <span className="beat-number" aria-hidden="true">
        {number}
      </span>
      <button type="button" className="beat-main" onClick={onOpen}>
        <strong>{beat.title || "Untitled beat"}</strong>
        {/* Your summary if you've written one, otherwise the template's hint in grey */}
        {beat.summary ? <span className="beat-summary">{beat.summary}</span> : null}
        {!beat.summary && beat.prompt ? <span className="beat-summary muted">{beat.prompt}</span> : null}
        <span className={`beat-scenes small ${sceneCount === 0 ? "none" : ""}`}>
          {sceneCount === 0 ? "No scenes yet" : `${sceneCount} ${sceneCount === 1 ? "scene" : "scenes"}`}
        </span>
      </button>
      <button
        type="button"
        className={`status-chip status-${beat.status}`}
        aria-label={`Status: ${STATUS_LABELS[beat.status]}. Tap to change.`}
        onClick={() => updateBeat(beat.id, { status: NEXT_STATUS[beat.status] })}
      >
        {STATUS_LABELS[beat.status]}
      </button>
    </li>
  );
}

// ---------------------------------------------------------------------------
// The sheet for editing one beat.
// ---------------------------------------------------------------------------
function BeatEditor({ beat, acts, onClose }: { beat: Beat; acts: string[]; onClose: () => void }) {
  const scenes = useScenes(beat.ideaId);
  const navigate = useNavigate();
  const filed = (scenes ?? []).filter((scene) => scene.beatId === beat.id);
  return (
    <div className="stack">
      <TextField label="Title" value={beat.title} onSave={(title) => updateBeat(beat.id, { title })} />
      <TextField
        label="Summary"
        multiline
        rows={4}
        value={beat.summary}
        onSave={(summary) => updateBeat(beat.id, { summary })}
        placeholder={beat.prompt || "What happens, and why it matters."}
      />
      {/* The scenes filed under this beat, and a quick way to add one */}
      <span className="rel-label">Scenes</span>
      {filed.length > 0 ? (
        <ul className="rel-shared">
          {filed.map((scene) => (
            <li key={scene.id}>
              <Link to={`/ideas/${beat.ideaId}/scenes/s/${scene.id}`}>{scene.title || "Untitled scene"}</Link>
            </li>
          ))}
        </ul>
      ) : (
        <p className="muted small">No scenes are filed under this beat yet.</p>
      )}
      <button
        type="button"
        className="button"
        onClick={async () => {
          const scene = await createScene(beat.ideaId, { title: beat.title, beatId: beat.id });
          navigate(`/ideas/${beat.ideaId}/scenes/s/${scene.id}`);
        }}
      >
        Add a scene for this beat
      </button>
      <label className="field">
        <span>Act</span>
        <select className="input" value={beat.act} onChange={(e) => updateBeat(beat.id, { act: e.target.value })}>
          {acts.map((act) => (
            <option key={act} value={act}>
              {act}
            </option>
          ))}
        </select>
      </label>
      <fieldset className="field">
        <legend>Status</legend>
        <div className="segmented">
          {(Object.keys(STATUS_LABELS) as BeatStatus[]).map((status) => (
            <button
              key={status}
              type="button"
              className={beat.status === status ? "segment selected" : "segment"}
              onClick={() => updateBeat(beat.id, { status })}
            >
              {STATUS_LABELS[status]}
            </button>
          ))}
        </div>
      </fieldset>
      <button
        type="button"
        className="button button-danger"
        onClick={async () => {
          await deleteBeat(beat.id);
          onClose();
        }}
      >
        Delete beat
      </button>
    </div>
  );
}

// ---------------------------------------------------------------------------
// A one-field form inside a sheet, used for "Add beat", "Add act" and "Rename act".
// ---------------------------------------------------------------------------
function NameForm({
  label,
  initial = "",
  submitLabel,
  onSubmit,
}: {
  label: string;
  initial?: string;
  submitLabel: string;
  onSubmit: (value: string) => void;
}) {
  const [value, setValue] = useState(initial);
  function handle(event: FormEvent) {
    event.preventDefault();
    if (value.trim()) onSubmit(value.trim());
  }
  return (
    <form className="stack" onSubmit={handle}>
      <label className="field">
        <span>{label}</span>
        <input className="input" value={value} onChange={(e) => setValue(e.target.value)} autoFocus />
      </label>
      <button type="submit" className="button button-primary" disabled={!value.trim()}>
        {submitLabel}
      </button>
    </form>
  );
}

// ---------------------------------------------------------------------------
// What the sheet is currently showing (only one at a time).
// ---------------------------------------------------------------------------
type SheetState =
  | { kind: "edit"; beatId: string }
  | { kind: "add-beat"; act: string }
  | { kind: "add-act" }
  | { kind: "rename-act"; act: string; beatIds: string[] }
  | { kind: "change-template" }
  | null;

export default function RoadmapPage() {
  const { ideaId } = useParams();
  const idea = useIdea(ideaId);
  const beats = useBeats(ideaId);
  const scenes = useScenes(ideaId);
  const [sheet, setSheet] = useState<SheetState>(null);

  // Sensors decide what counts as starting a drag:
  //   mouse: move 6px with the button down (so a click is still a click)
  //   touch: hold 250ms first (so a swipe still scrolls the page)
  //   keyboard: focus the handle, Space to pick up, arrows to move, Space to drop
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
    useSensor(TouchSensor, { activationConstraint: { delay: 250, tolerance: 6 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );

  if (idea === undefined || beats === undefined) return null; // still loading
  if (idea === null) return <NotFoundPage />;

  const groups = groupByAct(beats);
  const acts = [...new Set(beats.map((beat) => beat.act))];
  const editing = sheet?.kind === "edit" ? beats.find((beat) => beat.id === sheet.beatId) : undefined;

  // Called when you let go of a dragged beat.
  function handleDragEnd(event: DragEndEvent) {
    const { active, over } = event;
    if (!over || active.id === over.id) return;
    const toIndex = beats!.findIndex((beat) => beat.id === over.id);
    moveBeat(idea!.id, String(active.id), toIndex);
  }

  // ---- Empty roadmap: choose a starting shape ----
  if (beats.length === 0) {
    return (
      <section className="page">
        <PremiseStrip idea={idea} />
        <h1 className="page-title on-paper">Roadmap</h1>
        <div className="card stack">
          <p>Start from a story shape, then rename, reorder and add beats to fit your story.</p>
          <div className="template-grid">
            {ROADMAP_TEMPLATES.map((template) => (
              <button
                key={template.id}
                type="button"
                className="template-card"
                onClick={() => applyTemplate(idea.id, template)}
              >
                <strong>{template.name}</strong>
                <span className="muted">{template.description}</span>
              </button>
            ))}
            <button
              type="button"
              className="template-card"
              onClick={() => setSheet({ kind: "add-beat", act: "Act 1" })}
            >
              <strong>Start blank</strong>
              <span className="muted">Add your own beats one by one.</span>
            </button>
          </div>
        </div>
        <Sheet open={sheet?.kind === "add-beat"} onClose={() => setSheet(null)} title="First beat">
          <NameForm
            label="Beat title"
            submitLabel="Add beat"
            onSubmit={async (title) => {
              await addBeat(idea.id, { act: "Act 1", title });
              setSheet(null);
            }}
          />
        </Sheet>
      </section>
    );
  }

  // ---- The roadmap ----
  // Each beat's number across the whole roadmap (1, 2, 3...), not restarting per act.
  const numberOf = new Map(beats.map((beat, index) => [beat.id, index + 1]));
  // How many scenes each beat has (phase 4); beats with none are flagged.
  const sceneCounts = scenesPerBeat(beats, scenes ?? []);
  return (
    <section className="page">
      <PremiseStrip idea={idea} />
      <div className="page-head">
        <h1 className="page-title on-paper">Roadmap</h1>
        <button type="button" className="button" onClick={() => setSheet({ kind: "change-template" })}>
          Change template
        </button>
      </div>

      <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={handleDragEnd}>
        <SortableContext items={beats.map((beat) => beat.id)} strategy={verticalListSortingStrategy}>
          {groups.map((group, groupIndex) => (
            <div key={`${group.act}-${groupIndex}`} className="act-group">
              <button
                type="button"
                className="act-title on-paper"
                aria-label={`Rename ${group.act || "this act"}`}
                onClick={() => setSheet({ kind: "rename-act", act: group.act, beatIds: group.beats.map((b) => b.id) })}
              >
                {group.act || "Untitled act"}
              </button>
              <ol className="beat-list">
                {group.beats.map((beat) => (
                  <BeatCard
                    key={beat.id}
                    beat={beat}
                    number={numberOf.get(beat.id)!}
                    sceneCount={sceneCounts.get(beat.id) ?? 0}
                    onOpen={() => setSheet({ kind: "edit", beatId: beat.id })}
                  />
                ))}
              </ol>
              <button
                type="button"
                className="button add-beat"
                onClick={() => setSheet({ kind: "add-beat", act: group.act })}
              >
                + Add beat to {group.act || "this act"}
              </button>
            </div>
          ))}
        </SortableContext>
      </DndContext>

      <button type="button" className="button" onClick={() => setSheet({ kind: "add-act" })}>
        + Add act
      </button>

      {/* ---- Sheets ---- */}
      <Sheet open={sheet?.kind === "edit" && editing !== undefined} onClose={() => setSheet(null)} title="Edit beat">
        {editing ? <BeatEditor beat={editing} acts={acts} onClose={() => setSheet(null)} /> : null}
      </Sheet>

      <Sheet open={sheet?.kind === "add-beat"} onClose={() => setSheet(null)} title="Add beat">
        {sheet?.kind === "add-beat" ? (
          <NameForm
            label="Beat title"
            submitLabel="Add beat"
            onSubmit={async (title) => {
              await addBeat(idea.id, { act: sheet.act, title });
              setSheet(null);
            }}
          />
        ) : null}
      </Sheet>

      <Sheet open={sheet?.kind === "add-act"} onClose={() => setSheet(null)} title="Add act">
        <NameForm
          label="Act name"
          initial={`Act ${acts.length + 1}`}
          submitLabel="Add act with one beat"
          onSubmit={async (act) => {
            await addBeat(idea.id, { act, title: "New beat" });
            setSheet(null);
          }}
        />
      </Sheet>

      <Sheet open={sheet?.kind === "change-template"} onClose={() => setSheet(null)} title="Change template">
        <ChangeTemplate idea={idea} beats={beats} onDone={() => setSheet(null)} />
      </Sheet>

      <Sheet open={sheet?.kind === "rename-act"} onClose={() => setSheet(null)} title="Rename act">
        {sheet?.kind === "rename-act" ? (
          <NameForm
            label="Act name"
            initial={sheet.act}
            submitLabel="Rename"
            onSubmit={async (act) => {
              // Renaming an act renames it on every beat in that group.
              for (const id of sheet.beatIds) await updateBeat(id, { act });
              setSheet(null);
            }}
          />
        ) : null}
      </Sheet>
    </section>
  );
}
