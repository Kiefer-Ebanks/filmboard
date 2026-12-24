// File: TimelineAcross.tsx
// The desktop timeline: one line across the screen, with event cards above
// and below it. Cards on opposite sides may overlap sideways, so a busy
// timeline takes much less room than a single row of cards.
//
//   - Click anywhere on the board to add an event there. Where you click
//     sideways decides when it happens (between which events); clicking
//     above or below the line decides which side its card goes on.
//   - Drag a card left or right to move it in time, or across the line to
//     switch sides.
//   - Or grab an event's dot on the line and slide it along: the event moves
//     earlier or later and stays on its side.
//   - Click a card to edit it.
//
// Positions are worked out here, in code, from the events' order (see
// layoutCards), rather than left to the browser, because the two rows of
// cards have to interleave.

import {
  DndContext,
  KeyboardSensor,
  PointerSensor,
  TouchSensor,
  useDraggable,
  useSensor,
  useSensors,
  type DragEndEvent,
} from "@dnd-kit/core";
import { CSS } from "@dnd-kit/utilities";
import { useRef, useState, type MouseEvent } from "react";
import type { Character, EventSide, StoryEvent } from "../data/db.ts";
import { EventFaces } from "./EventCast.tsx";

// Sizes in pixels.
const CARD_WIDTH = 220;
const CARD_HEIGHT = 150; // the most a card grows to; longer details are cut off
const DOT_OFFSET = 22; // how far from a card's left edge its dot sits
const MIN_STEP = 64; // the least room between two neighbouring dots
const SAME_SIDE_GAP = 14; // the least room between two cards on the same side
const STEM = 26; // the short line from a card to its dot
const LINE_Y = CARD_HEIGHT + STEM + 18; // where the line runs, from the board's top
const BOARD_HEIGHT = LINE_Y * 2;
const START_X = 16; // left margin before the first card
const END_ROOM = 260; // empty room after the last card, to click and add more

// Where each card's left edge goes, in timeline order.
// Each card goes as far left as it can, as long as
//   - its dot is at least MIN_STEP after the previous event's dot, and
//   - it doesn't overlap the previous card on the same side.
function layoutCards(sides: EventSide[]): number[] {
  const xs: number[] = [];
  const sideEnd: Record<EventSide, number> = { above: -Infinity, below: -Infinity };
  for (const [index, side] of sides.entries()) {
    const afterPrevious = index === 0 ? START_X : xs[index - 1] + MIN_STEP;
    const x = Math.max(afterPrevious, sideEnd[side] + SAME_SIDE_GAP);
    xs.push(x);
    sideEnd[side] = x + CARD_WIDTH;
  }
  return xs;
}

// How many events have their dot left of `x`: the index a new or moved
// event at `x` should get.
function indexAt(x: number, dotXs: number[]): number {
  return dotXs.filter((dotX) => dotX < x).length;
}

// ---------------------------------------------------------------------------
// One card, with its stem and dot on the line. Both can be dragged:
//   the card (id = event id): anywhere, including across the line;
//   the dot (id = "dot:" + event id): only along the line, and the card and
//   stem slide with it.
// ---------------------------------------------------------------------------
const DOT_PREFIX = "dot:";

function Card({
  event,
  x,
  showTime,
  faces,
  onOpen,
}: {
  event: StoryEvent;
  x: number;
  showTime: boolean;
  faces: Character[];
  onOpen: () => void;
}) {
  const { attributes, listeners, setNodeRef, transform, isDragging } = useDraggable({ id: event.id });
  const dot = useDraggable({ id: DOT_PREFIX + event.id });
  const above = event.side === "above";
  const place = above ? { bottom: BOARD_HEIGHT - LINE_Y + STEM } : { top: LINE_Y + STEM };

  // While the dot is dragged, everything slides sideways with it (never up or down).
  const slide = dot.transform ? `translateX(${dot.transform.x}px)` : undefined;
  const cardMove = dot.transform ? slide : CSS.Translate.toString(transform);

  return (
    <>
      {/* The stem stays put while the card alone is dragged, so you can see where it came from */}
      <span
        className="ta-stem"
        style={{ left: x + DOT_OFFSET - 1, top: above ? LINE_Y - STEM : LINE_Y, height: STEM, transform: slide }}
        aria-hidden="true"
      />
      {/* The dot: a bigger invisible button around the small visible dot, so it's easy to grab */}
      <button
        ref={dot.setNodeRef}
        type="button"
        className={`ta-dot-handle ${dot.isDragging ? "dragging" : ""}`}
        style={{ left: x + DOT_OFFSET - 14, top: LINE_Y - 14, transform: slide }}
        aria-label={`Slide ${event.title || "this event"} earlier or later`}
        {...dot.attributes}
        {...dot.listeners}
      >
        <span className={`tl-dot ${event.offscreen ? "ta-dot-hollow" : ""}`} aria-hidden="true" />
      </button>
      <button
        ref={setNodeRef}
        type="button"
        className={`card ta-card ${above ? "ta-above" : "ta-below"} ${event.offscreen ? "tl-offscreen" : ""} ${
          isDragging || dot.isDragging ? "dragging" : ""
        }`}
        style={{
          left: x,
          width: CARD_WIDTH,
          maxHeight: CARD_HEIGHT,
          ...place,
          transform: cardMove,
        }}
        onClick={onOpen}
        aria-label={`${event.title || "Untitled event"}. Click to edit, or drag to move.`}
        {...attributes}
        {...listeners}
      >
        {showTime ? <span className="tl-time">{event.storyTime}</span> : null}
        <strong>{event.title || "Untitled event"}</strong>
        {event.summary ? <span className="ta-summary">{event.summary}</span> : null}
        {event.offscreen ? <span className="chip tl-chip">Off screen</span> : null}
        <EventFaces cast={faces} />
      </button>
    </>
  );
}

export default function TimelineAcross({
  events,
  showTime,
  facesOf,
  onOpen,
  onAdd,
  onMove,
}: {
  events: StoryEvent[];
  showTime: boolean[];
  facesOf: Map<string, Character[]>; // who's in each event

  onOpen: (eventId: string) => void;
  onAdd: (atIndex: number, side: EventSide) => void;
  onMove: (eventId: string, toIndex: number, side: EventSide) => void;
}) {
  const board = useRef<HTMLDivElement>(null);
  // Where the pointer is on the board, for the "add here" marker.
  const [hover, setHover] = useState<{ x: number; side: EventSide } | null>(null);
  // A drag ends with a click on the card; this stops that click opening it.
  const justDragged = useRef(false);

  // Mouse: drag after moving 6px. Touch screens: hold briefly first.
  // Keyboard: Space to pick up a card, arrow keys to move it, Space to drop.
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
    useSensor(TouchSensor, { activationConstraint: { delay: 250, tolerance: 6 } }),
    useSensor(KeyboardSensor),
  );

  const xs = layoutCards(events.map((event) => event.side));
  const dotXs = xs.map((x) => x + DOT_OFFSET);
  const width = (xs.at(-1) ?? 0) + CARD_WIDTH + END_ROOM;

  // The pointer's spot on the board (the board scrolls, so measure from its own edge).
  function spotOf(e: { clientX: number; clientY: number }) {
    const rect = board.current!.getBoundingClientRect();
    return { x: e.clientX - rect.left, y: e.clientY - rect.top };
  }

  // Is the pointer over empty board, rather than a card?
  function onEmptyBoard(e: MouseEvent) {
    return !(e.target as HTMLElement).closest(".ta-card, .ta-dot-handle");
  }

  function handleClick(e: MouseEvent) {
    if (!onEmptyBoard(e)) return;
    const { x, y } = spotOf(e);
    onAdd(indexAt(x, dotXs), y < LINE_Y ? "above" : "below");
  }

  function handleMouseMove(e: MouseEvent) {
    if (!onEmptyBoard(e)) return setHover(null);
    const { x, y } = spotOf(e);
    setHover({ x, side: y < LINE_Y ? "above" : "below" });
  }

  // A card was let go: work out its new place in time from where its dot
  // would now be, and its side from where the middle of the card ended up.
  function handleDragEnd(drag: DragEndEvent) {
    justDragged.current = true;
    window.setTimeout(() => (justDragged.current = false), 100);
    const draggedId = String(drag.active.id);
    const byDot = draggedId.startsWith(DOT_PREFIX); // the dot was dragged, not the card
    const eventId = byDot ? draggedId.slice(DOT_PREFIX.length) : draggedId;
    const index = events.findIndex((event) => event.id === eventId);
    if (index < 0 || !board.current) return;
    const otherDots = dotXs.filter((_, i) => i !== index);
    const newDotX = dotXs[index] + drag.delta.x;
    if (byDot) return onMove(eventId, indexAt(newDotX, otherDots), events[index].side);
    const moved = drag.active.rect.current.translated;
    const middleY = moved ? moved.top + moved.height / 2 - board.current.getBoundingClientRect().top : LINE_Y;
    const side: EventSide = middleY < LINE_Y ? "above" : "below";
    onMove(events[index].id, indexAt(newDotX, otherDots), side);
  }

  return (
    <div className="timeline-scroll">
      <DndContext sensors={sensors} onDragEnd={handleDragEnd}>
        <div
          ref={board}
          className="ta-board"
          style={{ width, height: BOARD_HEIGHT }}
          onClick={handleClick}
          onMouseMove={handleMouseMove}
          onMouseLeave={() => setHover(null)}
        >
          {/* The line itself */}
          <span className="ta-line" style={{ top: LINE_Y - 1 }} aria-hidden="true" />

          {/* The "add here" marker that follows the pointer over empty board */}
          {hover ? (
            <span
              className={`ta-ghost ${hover.side === "above" ? "ta-ghost-above" : "ta-ghost-below"}`}
              style={{ left: hover.x, top: LINE_Y }}
              aria-hidden="true"
            >
              <span className="ta-ghost-label">+ Add event here</span>
            </span>
          ) : null}

          {events.map((event, index) => (
            <Card
              key={event.id}
              event={event}
              x={xs[index]}
              showTime={showTime[index]}
              faces={facesOf.get(event.id) ?? []}
              onOpen={() => {
                if (!justDragged.current) onOpen(event.id);
              }}
            />
          ))}
        </div>
      </DndContext>
    </div>
  );
}
