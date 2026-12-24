// File: TimelinePage.tsx
// An idea's story timeline: everything that happens in the story world, in
// the order it really happens (including backstory the audience never sees).
//
//   - Phone: a vertical line, read top to bottom. Tap anywhere on the line
//     (or in a gap between cards) to add an event at that point. Drag an
//     event's dot or its ⠿ handle to move it (hold it briefly first).
//   - Desktop: a horizontal line with cards above and below it, which scrolls
//     sideways (see components/TimelineAcross.tsx). Click anywhere on it to
//     add an event at that point and on that side; drag cards, or slide
//     their dots along the line, to move them.
//   - "Add event" at the bottom adds one at the end.
//   - Each event can carry a story time ("Day 3", "Ten years earlier"). The
//     label shows wherever the time changes.
//   - Tap an event to edit it in a sheet.
//
// The roadmap is the story's broad shape in telling order; this is the
// detailed record in story order. Scenes (phase 4) will link to these events.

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
import { useId, useState, type FormEvent, type MouseEvent } from "react";
import { useParams } from "react-router-dom";
import PremiseStrip from "../components/PremiseStrip.tsx";
import Sheet from "../components/Sheet.tsx";
import TextField from "../components/TextField.tsx";
import TimelineAcross from "../components/TimelineAcross.tsx";
import { EventCastPicker, EventFaces } from "../components/EventCast.tsx";
import EventScenes from "../components/EventScenes.tsx";
import { useCharacters, useParticipants } from "../data/characters.ts";
import type { Character, EventSide, StoryEvent } from "../data/db.ts";
import { addEvent, deleteEvent, moveEvent, updateEvent, useEvents } from "../data/events.ts";
import { useIdea } from "../data/ideas.ts";
import { useIsDesktop } from "../lib/useIsDesktop.ts";
import NotFoundPage from "./NotFoundPage.tsx";

// ---------------------------------------------------------------------------
// One event on the line. useSortable wires it into drag and drop.
// (Phone layout; the desktop one is in components/TimelineAcross.tsx.)
//   showTime: true when this event's story time differs from the one before,
//             so the label appears only where time moves on.
// ---------------------------------------------------------------------------
function EventItem({
  event,
  showTime,
  faces,
  onOpen,
}: {
  event: StoryEvent;
  showTime: boolean;
  faces: Character[]; // who's in it
  onOpen: () => void;
}) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id: event.id });
  const style = { transform: CSS.Transform.toString(transform), transition };

  return (
    <li ref={setNodeRef} style={style} className={`tl-item ${isDragging ? "dragging" : ""}`}>
      {/* The story time label, only where the time changes */}
      <span className="tl-time on-paper">{showTime ? event.storyTime : ""}</span>

      <div className={`card tl-card ${event.offscreen ? "tl-offscreen" : ""}`}>
        {/* The dot sits on the line itself. Hold and drag it, like the ⠿
            handle, to move the event up or down the timeline. */}
        <span className="tl-dot-grab" aria-hidden="true" {...listeners}>
          <span className="tl-dot" />
        </span>
        <button type="button" className="beat-handle" aria-label={`Move ${event.title}`} {...attributes} {...listeners}>
          ⠿
        </button>
        <button type="button" className="tl-main" onClick={onOpen}>
          <strong>{event.title || "Untitled event"}</strong>
          {event.summary ? <span className="beat-summary">{event.summary}</span> : null}
          {event.offscreen ? <span className="chip tl-chip">Off screen</span> : null}
          <EventFaces cast={faces} />
        </button>
      </div>
    </li>
  );
}

// ---------------------------------------------------------------------------
// The sheet for editing one event.
// ---------------------------------------------------------------------------
function EventEditor({
  event,
  timeLabels,
  cast,
  inEvent,
  onClose,
}: {
  event: StoryEvent;
  timeLabels: string[];
  cast: Character[];
  inEvent: Set<string>;
  onClose: () => void;
}) {
  return (
    <div className="stack">
      <TextField label="What happens" value={event.title} onSave={(title) => updateEvent(event.id, { title })} />
      <EventCastPicker event={event} cast={cast} inEvent={inEvent} />
      <TextField
        label="Story time"
        value={event.storyTime}
        placeholder="Day 3, Ten years earlier, 1994..."
        suggestions={timeLabels}
        onSave={(storyTime) => updateEvent(event.id, { storyTime })}
      />
      <TextField
        label="Details"
        multiline
        rows={4}
        value={event.summary}
        placeholder="Who's there, what changes, what it leads to."
        onSave={(summary) => updateEvent(event.id, { summary })}
      />
      <label className="check">
        <input
          type="checkbox"
          checked={event.offscreen === 1}
          onChange={(e) => updateEvent(event.id, { offscreen: e.target.checked ? 1 : 0 })}
        />
        <span>Off screen (it happens, but the audience never sees it)</span>
      </label>
      <EventScenes event={event} />
      <button
        type="button"
        className="button button-danger"
        onClick={async () => {
          await deleteEvent(event.id);
          onClose();
        }}
      >
        Delete event
      </button>
    </div>
  );
}

// ---------------------------------------------------------------------------
// A small form to add an event: a title and (optionally) its story time.
// ---------------------------------------------------------------------------
function AddEventForm({
  timeLabels,
  initialTime,
  onSubmit,
  autoFocus,
}: {
  timeLabels: string[];
  initialTime: string;
  onSubmit: (input: { title: string; storyTime: string }) => void;
  autoFocus?: boolean;
}) {
  const [title, setTitle] = useState("");
  const [storyTime, setStoryTime] = useState(initialTime);
  const listId = useId(); // links the time box to its suggestions
  function handle(e: FormEvent) {
    e.preventDefault();
    if (!title.trim()) return;
    onSubmit({ title, storyTime });
    setTitle(""); // ready for the next one
  }
  return (
    <form className="stack" onSubmit={handle}>
      <label className="field">
        <span>What happens</span>
        <input
          className="input"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="Maya finds the letter"
          autoFocus={autoFocus}
        />
      </label>
      <label className="field">
        <span>Story time (optional)</span>
        <input
          className="input"
          value={storyTime}
          onChange={(e) => setStoryTime(e.target.value)}
          placeholder="Day 3, Ten years earlier, 1994..."
          list={listId}
        />
      </label>
      {/* Time labels already used on this timeline, offered as you type */}
      <datalist id={listId}>
        {timeLabels.map((label) => (
          <option key={label} value={label} />
        ))}
      </datalist>
      <button type="submit" className="button button-primary" disabled={!title.trim()}>
        Add event
      </button>
    </form>
  );
}

// What the sheet is showing: editing an event, or adding one at a position.
type SheetState = { kind: "edit"; eventId: string } | { kind: "add"; atIndex: number; side?: EventSide } | null;

export default function TimelinePage() {
  const { ideaId } = useParams();
  const idea = useIdea(ideaId);
  const events = useEvents(ideaId);
  const cast = useCharacters(ideaId);
  const links = useParticipants(ideaId);
  const isDesktop = useIsDesktop();
  const [sheet, setSheet] = useState<SheetState>(null);

  // Same drag rules as the roadmap: mouse moves 6px, touch holds 250ms first,
  // keyboard uses Space and the arrow keys on the handle.
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
    useSensor(TouchSensor, { activationConstraint: { delay: 250, tolerance: 6 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );

  if (idea === undefined || events === undefined || cast === undefined || links === undefined) return null; // loading
  if (idea === null) return <NotFoundPage />;

  // Who's in each event: event id -> characters, in cast order.
  const facesOf = new Map<string, Character[]>();
  for (const character of cast) {
    for (const link of links) {
      if (link.characterId === character.id)
        facesOf.set(link.eventId, [...(facesOf.get(link.eventId) ?? []), character]);
    }
  }

  // Every distinct time label used so far, for suggestions.
  const timeLabels = [...new Set(events.map((event) => event.storyTime).filter(Boolean))];
  const editing = sheet?.kind === "edit" ? events.find((event) => event.id === sheet.eventId) : undefined;

  // Phone: a tap on the line or in a gap between cards adds an event there.
  // The new event goes before the first card whose middle is below the tap.
  function handleListTap(e: MouseEvent<HTMLOListElement>) {
    const target = e.target as HTMLElement;
    if (target.closest(".tl-card")) return; // a tap on a card opens it instead
    const cards = [...e.currentTarget.querySelectorAll(".tl-card")];
    const atIndex = cards.filter((card) => {
      const rect = card.getBoundingClientRect();
      return rect.top + rect.height / 2 < e.clientY;
    }).length;
    setSheet({ kind: "add", atIndex });
  }

  // Called when you let go of a dragged event (phone list).
  function handleDragEnd(drag: DragEndEvent) {
    const { active, over } = drag;
    if (!over || active.id === over.id) return;
    const toIndex = events!.findIndex((event) => event.id === over.id);
    moveEvent(idea!.id, String(active.id), toIndex);
  }

  // The time label a new event at `index` would most likely have: the label
  // in force just before it (the last non-empty one above).
  function timeBefore(index: number): string {
    for (let i = index - 1; i >= 0; i--) if (events![i].storyTime) return events![i].storyTime;
    return "";
  }

  // The time label to show on each event: only where it differs from the
  // label in force before it.
  const showTime = events.map((event, index) => event.storyTime !== "" && event.storyTime !== timeBefore(index));

  return (
    <section className="page">
      <PremiseStrip idea={idea} />
      <h1 className="page-title on-paper">Timeline</h1>

      {events.length === 0 ? (
        <>
          <div className="card stack">
            <p>
              Everything that happens in your story world, in the order it really happens, including backstory the
              audience never sees. Start with whatever you know and fill the gaps later.
            </p>
            <AddEventForm timeLabels={timeLabels} initialTime="" onSubmit={(input) => addEvent(idea.id, input)} />
          </div>
          {/* On desktop the empty line is already there to click on */}
          {isDesktop ? (
            <TimelineAcross
              events={[]}
              showTime={[]}
              facesOf={facesOf}
              onOpen={() => {}}
              onAdd={(atIndex, side) => setSheet({ kind: "add", atIndex, side })}
              onMove={() => {}}
            />
          ) : null}
        </>
      ) : (
        <>
          <p className="muted on-paper tl-hint">
            {isDesktop
              ? "Click anywhere above or below the line to add an event there. Drag a card, or slide its dot along the line, to move it."
              : "Tap anywhere on the line to add an event there. Hold and drag a dot to move its event."}
          </p>
          {isDesktop ? (
            <TimelineAcross
              events={events}
              showTime={showTime}
              facesOf={facesOf}
              onOpen={(eventId) => setSheet({ kind: "edit", eventId })}
              onAdd={(atIndex, side) => setSheet({ kind: "add", atIndex, side })}
              onMove={(eventId, toIndex, side) => moveEvent(idea.id, eventId, toIndex, side)}
            />
          ) : (
            <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={handleDragEnd}>
              <SortableContext items={events.map((event) => event.id)} strategy={verticalListSortingStrategy}>
                {/* The line itself, drawn down the left in CSS */}
                <ol className="timeline timeline-down" onClick={handleListTap}>
                  {events.map((event, index) => (
                    <EventItem
                      key={event.id}
                      event={event}
                      showTime={showTime[index]}
                      faces={facesOf.get(event.id) ?? []}
                      onOpen={() => setSheet({ kind: "edit", eventId: event.id })}
                    />
                  ))}
                </ol>
              </SortableContext>
            </DndContext>
          )}

          <div className="card">
            <AddEventForm
              timeLabels={timeLabels}
              initialTime={timeBefore(events.length)}
              onSubmit={(input) => addEvent(idea.id, input)}
            />
          </div>
        </>
      )}

      {/* ---- Sheets ---- */}
      <Sheet open={sheet?.kind === "edit" && editing !== undefined} onClose={() => setSheet(null)} title="Edit event">
        {editing ? (
          <EventEditor
            event={editing}
            timeLabels={timeLabels}
            cast={cast}
            inEvent={new Set((facesOf.get(editing.id) ?? []).map((character) => character.id))}
            onClose={() => setSheet(null)}
          />
        ) : null}
      </Sheet>

      <Sheet open={sheet?.kind === "add"} onClose={() => setSheet(null)} title="Add event here">
        {sheet?.kind === "add" ? (
          <AddEventForm
            timeLabels={timeLabels}
            initialTime={timeBefore(sheet.atIndex)}
            autoFocus
            onSubmit={async (input) => {
              await addEvent(idea.id, { ...input, atIndex: sheet.atIndex, side: sheet.side });
              setSheet(null);
            }}
          />
        ) : null}
      </Sheet>
    </section>
  );
}
