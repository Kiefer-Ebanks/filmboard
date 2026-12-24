// File: ArcsPage.tsx
// The character arc timeline: the same events as the story timeline, laid
// out as one lane per character, like tracks in a video editor.
//
//   - Each character's line runs along their lane. Their events are dots in
//     their colour, with their arc note ("trusts her") underneath.
//   - An event with two or more of the shown characters is an INTERACTION:
//     their lines bend towards each other and meet at a single purple dot,
//     and a soft purple column with the event's name runs down the whole
//     timeline at that moment.
//   - Tap a dot to focus it: everyone not in it fades slightly, the lanes in
//     it go bold, and a label beside the dot shows what happens, with a
//     button to edit who's in it and how it changes them.
//   - Drag a dot left or right to move the event in time (the story timeline
//     changes too). Drag it onto another character's lane to put them in it.
//   - A thin line through each character's "feeling" values (set per event,
//     -5 to +5) draws the rise and fall of their arc.
//   - Tap names in "Show" to hide or show lanes, to focus on two or three
//     characters. Zoom with − and +.
//
// Only events with at least one character in them get a column here.
// Everything is positioned in code (see the constants below); the lines are
// drawn as SVG underneath, and the dots and labels are HTML on top so they
// can be tapped and dragged.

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
import { useRef, useState } from "react";
import { Link, useParams } from "react-router-dom";
import CastNav from "../components/CastNav.tsx";
import EmotionPicker from "../components/EmotionPicker.tsx";
import EventScenes from "../components/EventScenes.tsx";
import { EventCastPicker } from "../components/EventCast.tsx";
import Portrait from "../components/Portrait.tsx";
import PremiseStrip from "../components/PremiseStrip.tsx";
import Sheet from "../components/Sheet.tsx";
import TextField from "../components/TextField.tsx";
import { addParticipant, updateParticipant, useCharacters, useParticipants } from "../data/characters.ts";
import type { Character, EventParticipant, StoryEvent } from "../data/db.ts";
import { moveEvent, useEvents } from "../data/events.ts";
import { useIdea } from "../data/ideas.ts";
import { useScenes } from "../data/scenes.ts";
import { useIsDesktop } from "../lib/useIsDesktop.ts";
import NotFoundPage from "./NotFoundPage.tsx";

// Sizes in pixels.
const NAMES_WIDTH = 112; // the column of names pinned on the left (outside the scrolling board)
const NAMES_WIDTH_PHONE = 48; // on a phone, just the portraits
const LABEL_ROOM = 84; // empty room under the last lane, so a focus label never gets cut off
const PAD = 20; // room at the board's left edge before the first column
const HEADER = 56; // room at the top for time labels and event names
const LANE = 84; // height of each character's lane
const BEND = 0.38; // how far before and after an interaction the lines start to bend, as a share of a column
const EMOTION_SPAN = 26; // how far the feeling line moves up or down at +5 or -5
const INTERACTION_COLOR = "#5b5bd6"; // the plan's interaction purple
const ZOOMS = [72, 96, 128, 168]; // column widths you can zoom between

// One column: an event that has someone in it.
type Column = { event: StoryEvent; x: number; links: EventParticipant[] };

// A smooth path through points, curving with flat ends, so lines ease into
// and out of bends rather than zigzagging.
function smoothPath(points: [number, number][]): string {
  if (points.length === 0) return "";
  let d = `M ${points[0][0]} ${points[0][1]}`;
  for (let i = 1; i < points.length; i++) {
    const [x1, y1] = points[i - 1];
    const [x2, y2] = points[i];
    const mid = (x1 + x2) / 2;
    d += ` C ${mid} ${y1} ${mid} ${y2} ${x2} ${y2}`;
  }
  return d;
}

// ---------------------------------------------------------------------------
// A dot you can tap and drag. One per solo event (on its character's lane),
// one per interaction (where the lines meet).
// ---------------------------------------------------------------------------
function Dot({
  id,
  x,
  y,
  color,
  big,
  label,
  onTap,
}: {
  id: string;
  x: number;
  y: number;
  color: string;
  big: boolean;
  label: string;
  onTap: () => void;
}) {
  const { attributes, listeners, setNodeRef, transform, isDragging } = useDraggable({ id });
  const size = big ? 20 : 14;
  return (
    <button
      ref={setNodeRef}
      type="button"
      className={`arc-dot ${isDragging ? "dragging" : ""}`}
      style={{ left: x - 18, top: y - 18, transform: CSS.Translate.toString(transform) }}
      aria-label={label}
      onClick={onTap}
      {...attributes}
      {...listeners}
    >
      <span style={{ width: size, height: size, background: color }} />
    </button>
  );
}

// ---------------------------------------------------------------------------
// The sheet for an event on the arc timeline: who's in it, and how it
// changes each of them.
// ---------------------------------------------------------------------------
function ArcEventEditor({ event, cast, links }: { event: StoryEvent; cast: Character[]; links: EventParticipant[] }) {
  const inEvent = new Set(links.map((link) => link.characterId));
  return (
    <div className="stack">
      <p>
        {event.storyTime ? <span className="tl-time">{event.storyTime} · </span> : null}
        <strong>{event.title}</strong>
      </p>
      {event.summary ? <p className="muted">{event.summary}</p> : null}
      <EventCastPicker event={event} cast={cast} inEvent={inEvent} />
      {links.map((link) => {
        const character = cast.find((c) => c.id === link.characterId);
        if (!character) return null;
        return (
          <div key={link.id} className="card stack arc-person">
            <strong style={{ color: character.color }}>{character.name}</strong>
            <TextField
              label="Arc note"
              value={link.arcNote}
              placeholder="How this changes them, e.g. trusts her, breaks"
              onSave={(arcNote) => updateParticipant(link.id, { arcNote })}
            />
            <EmotionPicker value={link.emotion} onChange={(emotion) => updateParticipant(link.id, { emotion })} />
          </div>
        );
      })}
      <EventScenes event={event} />
      <Link to={`/ideas/${event.ideaId}/timeline`} className="button">
        Open the story timeline
      </Link>
    </div>
  );
}

export default function ArcsPage() {
  const { ideaId } = useParams();
  const idea = useIdea(ideaId);
  const cast = useCharacters(ideaId);
  const events = useEvents(ideaId);
  const links = useParticipants(ideaId);
  const scenes = useScenes(ideaId); // for the "scene" link beside a focused dot
  const [hidden, setHidden] = useState<Set<string>>(new Set()); // lanes switched off
  const [focus, setFocus] = useState<string | null>(null); // the tapped event
  const [editing, setEditing] = useState<string | null>(null); // event open in the sheet
  const [zoom, setZoom] = useState(2);
  const board = useRef<HTMLDivElement>(null);
  const isDesktop = useIsDesktop();
  const justDragged = useRef(false);

  // Mouse: drag after 6px. Touch: hold briefly first, so swiping still scrolls.
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
    useSensor(TouchSensor, { activationConstraint: { delay: 250, tolerance: 6 } }),
    useSensor(KeyboardSensor),
  );

  if (idea === undefined || cast === undefined || events === undefined || links === undefined || !scenes) return null;
  if (idea === null) return <NotFoundPage />;

  const col = ZOOMS[zoom];
  const lanes = cast.filter((character) => !hidden.has(character.id));
  const laneY = new Map(lanes.map((character, i) => [character.id, HEADER + i * LANE + LANE / 2]));

  // Columns: events with at least one shown character, in story order.
  const columns: Column[] = [];
  for (const event of events) {
    const inIt = links.filter((link) => link.eventId === event.id && laneY.has(link.characterId));
    if (inIt.length > 0) columns.push({ event, x: PAD + col * (columns.length + 0.5), links: inIt });
  }
  const width = PAD + col * (columns.length + 1);
  const height = HEADER + lanes.length * LANE + LABEL_ROOM;

  // Where an interaction's lines meet: halfway between the lanes in it. If
  // that lands on the lane of someone NOT in it (Jess and Mum meeting across
  // Theo's lane), nudge it off their line, so it doesn't look like they're in it.
  const meetY = (column: Column) => {
    const middle = column.links.reduce((sum, link) => sum + laneY.get(link.characterId)!, 0) / column.links.length;
    const inIt = new Set(column.links.map((link) => link.characterId));
    const onSomeoneElse = lanes.some(
      (character) => !inIt.has(character.id) && Math.abs(laneY.get(character.id)! - middle) < 16,
    );
    return onSomeoneElse ? middle + LANE * 0.32 : middle;
  };
  const isInteraction = (column: Column) => column.links.length > 1;

  // The focused event's column (if any), and who's in it.
  const focused = columns.find((column) => column.event.id === focus);
  const focusedIds = new Set(focused?.links.map((link) => link.characterId));
  const faded = (characterId: string) => focused !== undefined && !focusedIds.has(characterId);

  // Each character's line: along their lane, bending into interactions.
  function lineOf(character: Character): string {
    const y = laneY.get(character.id)!;
    const points: [number, number][] = [[0, y]];
    for (const column of columns) {
      if (!isInteraction(column) || !column.links.some((link) => link.characterId === character.id)) continue;
      points.push([column.x - col * BEND, y], [column.x, meetY(column)], [column.x + col * BEND, y]);
    }
    points.push([width, y]);
    return smoothPath(points);
  }

  // Each character's feeling line, through the events where it's set.
  function feelingOf(character: Character): string {
    const y = laneY.get(character.id)!;
    const points: [number, number][] = [];
    for (const column of columns) {
      const link = column.links.find((l) => l.characterId === character.id);
      if (link?.emotion !== null && link?.emotion !== undefined) {
        points.push([column.x, y - (link.emotion / 5) * EMOTION_SPAN]);
      }
    }
    return points.length > 1 ? smoothPath(points) : "";
  }

  // Story time labels in the header, where the time changes.
  const timeLabels: { x: number; text: string; width: number }[] = [];
  let lastTime = "";
  for (const column of columns) {
    if (column.event.storyTime && column.event.storyTime !== lastTime) {
      timeLabels.push({ x: column.x, text: column.event.storyTime, width: 0 });
      lastTime = column.event.storyTime;
    }
  }

  // Each label is as wide as the room before the next one.
  timeLabels.forEach((label, i) => (label.width = (timeLabels[i + 1]?.x ?? width) - label.x - 6));

  // A dot was let go: moved sideways = new time; dropped on another lane =
  // put that character in the event too.
  function handleDragEnd(drag: DragEndEvent) {
    justDragged.current = true;
    window.setTimeout(() => (justDragged.current = false), 100);
    const [eventId, fromLane] = String(drag.active.id).split("|");
    const index = columns.findIndex((column) => column.event.id === eventId);
    if (index < 0) return;
    const column = columns[index];
    const startY = fromLane ? laneY.get(fromLane)! : meetY(column);

    const target = Math.max(0, Math.min(columns.length - 1, Math.round(index + drag.delta.x / col)));
    if (target !== index) {
      // Slot it just before or after the event now in that column.
      const others = events!.filter((event) => event.id !== eventId);
      const at = others.findIndex((event) => event.id === columns[target].event.id);
      moveEvent(idea!.id, eventId, target > index ? at + 1 : at);
      return;
    }
    const lane = lanes[Math.floor((startY + drag.delta.y - HEADER) / LANE)];
    if (lane && !column.links.some((link) => link.characterId === lane.id)) {
      addParticipant(idea!.id, eventId, lane.id);
    }
  }

  function tap(eventId: string) {
    if (justDragged.current) return;
    setFocus((current) => (current === eventId ? null : eventId));
  }

  const editingEvent = events.find((event) => event.id === editing);

  return (
    <section className="page page-canvas">
      <PremiseStrip idea={idea} />
      <h1 className="page-title on-paper">Cast</h1>
      <CastNav ideaId={idea.id} />

      {cast.length === 0 || columns.length === 0 ? (
        <div className="card stack">
          <p>
            {cast.length === 0
              ? "Add characters to your cast first."
              : "Nobody is in any events yet. Open an event on the timeline and tap the characters who are in it."}
          </p>
          <Link to={`/ideas/${idea.id}/${cast.length === 0 ? "cast" : "timeline"}`} className="button">
            {cast.length === 0 ? "Go to the cast" : "Go to the timeline"}
          </Link>
        </div>
      ) : null}

      {cast.length > 0 ? (
        <div className="arc-controls">
          <span className="muted small">Show:</span>
          {cast.map((character) => (
            <button
              key={character.id}
              type="button"
              className={`cast-chip ${hidden.has(character.id) ? "" : "selected"}`}
              style={hidden.has(character.id) ? undefined : { borderColor: character.color }}
              aria-pressed={!hidden.has(character.id)}
              onClick={() =>
                setHidden((set) => {
                  const next = new Set(set);
                  if (next.has(character.id)) next.delete(character.id);
                  else next.add(character.id);
                  return next;
                })
              }
            >
              <Portrait character={character} size={22} />
              {character.name}
            </button>
          ))}
          <span className="arc-zoom">
            <button
              type="button"
              className="button"
              disabled={zoom === 0}
              onClick={() => setZoom(zoom - 1)}
              aria-label="Zoom out"
            >
              −
            </button>
            <button
              type="button"
              className="button"
              disabled={zoom === ZOOMS.length - 1}
              onClick={() => setZoom(zoom + 1)}
              aria-label="Zoom in"
            >
              +
            </button>
          </span>
        </div>
      ) : null}

      {columns.length > 0 && lanes.length > 0 ? (
        <div className="card arc-wrap">
          {/* Names pinned on the left; the board beside them scrolls sideways */}
          <div className="arc-names" style={{ width: isDesktop ? NAMES_WIDTH : NAMES_WIDTH_PHONE, height }}>
            {lanes.map((character) => (
              <span
                key={`name-${character.id}`}
                className="arc-lane-name"
                style={{ top: laneY.get(character.id)! - 22, opacity: faded(character.id) ? 0.4 : 1 }}
              >
                <Portrait character={character} size={28} />
                {isDesktop ? <span style={{ color: character.color }}>{character.name}</span> : null}
              </span>
            ))}
          </div>
          <div className="arc-scroll">
            <DndContext sensors={sensors} onDragEnd={handleDragEnd}>
              <div
                ref={board}
                className="arc-board"
                style={{ width, height }}
                onClick={(e) => {
                  // A tap on empty space clears the focus.
                  if (!(e.target as HTMLElement).closest(".arc-dot, .arc-focus-label")) setFocus(null);
                }}
              >
                <svg width={width} height={height} className="arc-lines" aria-hidden="true">
                  {/* Spotlight columns behind everything, one per interaction */}
                  {columns.filter(isInteraction).map((column) => (
                    <rect
                      key={column.event.id}
                      x={column.x - col * 0.32}
                      y={HEADER - 22}
                      width={col * 0.64}
                      height={height - HEADER + 18}
                      rx={10}
                      fill={INTERACTION_COLOR}
                      opacity={focus === column.event.id ? 0.16 : 0.08}
                    />
                  ))}
                  {/* Lane guides */}
                  {lanes.map((character) => (
                    <line
                      key={`guide-${character.id}`}
                      x1={0}
                      x2={width}
                      y1={laneY.get(character.id)! + LANE / 2}
                      y2={laneY.get(character.id)! + LANE / 2}
                      className="arc-guide"
                    />
                  ))}
                  {/* Each character's line, and their feeling line */}
                  {lanes.map((character) => (
                    <g key={character.id} opacity={faded(character.id) ? 0.3 : 1}>
                      <path
                        d={lineOf(character)}
                        fill="none"
                        stroke={character.color}
                        strokeWidth={focused && focusedIds.has(character.id) ? 5 : 3}
                        strokeLinecap="round"
                      />
                      {feelingOf(character) ? (
                        <path
                          d={feelingOf(character)}
                          fill="none"
                          stroke={character.color}
                          strokeWidth={1.5}
                          strokeDasharray="2 4"
                          opacity={0.7}
                        />
                      ) : null}
                    </g>
                  ))}
                </svg>

                {/* Story time labels along the top */}
                {timeLabels.map((label) => (
                  <span
                    key={`${label.x}`}
                    className="arc-time tl-time"
                    style={{ left: label.x - col / 2 + 4, width: label.width }}
                  >
                    {label.text}
                  </span>
                ))}

                {/* Interaction names at the top of their spotlight column */}
                {columns.filter(isInteraction).map((column) => (
                  <span
                    key={`name-${column.event.id}`}
                    className="arc-event-name"
                    style={{ left: column.x - col / 2 + 2, width: col - 4, top: HEADER - 20 }}
                  >
                    {column.event.title}
                  </span>
                ))}

                {/* Dots: one per interaction, one per character for solo events */}
                {columns.map((column) =>
                  isInteraction(column) ? (
                    <Dot
                      key={column.event.id}
                      id={column.event.id}
                      x={column.x}
                      y={meetY(column)}
                      color={INTERACTION_COLOR}
                      big
                      label={`${column.event.title}: ${column.links.length} characters. Tap to focus, drag to move.`}
                      onTap={() => tap(column.event.id)}
                    />
                  ) : (
                    column.links.map((link) => (
                      <span key={`${column.event.id}-${link.characterId}`}>
                        <Dot
                          id={`${column.event.id}|${link.characterId}`}
                          x={column.x}
                          y={laneY.get(link.characterId)!}
                          color={cast.find((c) => c.id === link.characterId)?.color ?? INTERACTION_COLOR}
                          big={false}
                          label={`${column.event.title}. Tap to focus, drag to move.`}
                          onTap={() => tap(column.event.id)}
                        />
                        <span
                          className="arc-note"
                          style={{
                            left: column.x - col / 2,
                            width: col,
                            top: laneY.get(link.characterId)! + 14,
                            opacity: faded(link.characterId) ? 0.3 : 1,
                          }}
                        >
                          {link.arcNote || column.event.title}
                        </span>
                      </span>
                    ))
                  ),
                )}

                {/* The label beside the focused dot */}
                {focused ? (
                  <div
                    className="arc-focus-label"
                    style={{
                      left: focused.x + 18,
                      top: (isInteraction(focused) ? meetY(focused) : laneY.get(focused.links[0].characterId)!) - 18,
                      // Near the right edge, open to the left of the dot instead.
                      ...(focused.x + 260 > width ? { left: undefined, right: width - focused.x + 18 } : {}),
                    }}
                  >
                    <strong>{focused.event.title}</strong>
                    <span className="muted small">
                      {focused.links
                        .map((link) => {
                          const name = cast.find((c) => c.id === link.characterId)?.name ?? "";
                          return link.arcNote ? `${name}: ${link.arcNote}` : name;
                        })
                        .join(" · ")}
                    </span>
                    {/* The scenes that show this moment */}
                    {scenes
                      .filter((scene) => scene.eventIds.includes(focused.event.id))
                      .map((scene) => (
                        <Link key={scene.id} className="small" to={`/ideas/${idea.id}/scenes/s/${scene.id}`}>
                          Scene: {scene.title || "Untitled"}
                        </Link>
                      ))}
                    <button type="button" className="button small-button" onClick={() => setEditing(focused.event.id)}>
                      Edit
                    </button>
                  </div>
                ) : null}
              </div>
            </DndContext>
          </div>
        </div>
      ) : null}

      <p className="muted on-paper small">
        Tap a dot to focus it. Drag a dot sideways to move it in time, or onto another lane to add that character.
      </p>

      <Sheet open={editingEvent !== undefined} onClose={() => setEditing(null)} title="Event">
        {editingEvent ? (
          <ArcEventEditor
            event={editingEvent}
            cast={cast}
            links={links.filter((link) => link.eventId === editingEvent.id)}
          />
        ) : null}
      </Sheet>
    </section>
  );
}
