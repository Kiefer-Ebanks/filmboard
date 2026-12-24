// File: RelationshipsPage.tsx
// The relationship board: the cast's portraits on a big board, with lines
// between the ones who have a relationship.
//
//   - Drag a portrait to move it (where you put it is saved).
//   - Tap one portrait, then another, to draw a line between them (a
//     relationship). Tap a line to set its type
//     and note, see the events the two share, and pin changes to events.
//   - Each type is drawn its own way: family thick green, enemies thick red,
//     secret dashed grey, and so on (see RELATIONSHIP_TYPES).
//   - The story slider shows the board as it was at each event: lines
//     change type at the events their changes are pinned to, and the
//     people in that event are ringed.
//   - When two characters keep meeting on the timeline but have no line,
//     the board suggests one.
//
// On a phone it starts as a list grouped by character, with the full board
// one tap away (pinch or use − and + to zoom).

import { useRef, useState, type PointerEvent as ReactPointerEvent } from "react";
import { Link, useParams } from "react-router-dom";
import CastNav from "../components/CastNav.tsx";
import Portrait from "../components/Portrait.tsx";
import PremiseStrip from "../components/PremiseStrip.tsx";
import Sheet from "../components/Sheet.tsx";
import TextField from "../components/TextField.tsx";
import { deleteRelationshipLine, updateCharacter, useCharacters, useParticipants } from "../data/characters.ts";
import type { Character, EventParticipant, Relationship, RelationshipChange, StoryEvent } from "../data/db.ts";
import { useEvents } from "../data/events.ts";
import { useIdea } from "../data/ideas.ts";
import {
  addRelationshipChange,
  createRelationship,
  deleteRelationshipChange,
  RELATIONSHIP_TYPES,
  relationshipAt,
  sharedEvents,
  styleOf,
  suggestedPairs,
  updateRelationship,
  updateRelationshipChange,
  useRelationshipChanges,
  useRelationships,
} from "../data/relationships.ts";
import { useScenes } from "../data/scenes.ts";
import { useIsDesktop } from "../lib/useIsDesktop.ts";
import NotFoundPage from "./NotFoundPage.tsx";

// The board's own size, in board units (pixels at 100% zoom).
const BOARD_W = 1000;
const BOARD_H = 640;
const FACE = 64; // portrait size on the board

// Where a character sits: their saved spot, or (until moved) a place on a
// circle, so a new cast is spread out rather than piled up.
function spotOf(character: Character, index: number, count: number): { x: number; y: number } {
  if (character.boardX !== null && character.boardY !== null) return { x: character.boardX, y: character.boardY };
  const angle = (index / Math.max(count, 1)) * Math.PI * 2 - Math.PI / 2;
  return { x: BOARD_W / 2 + Math.cos(angle) * 230, y: BOARD_H / 2 + Math.sin(angle) * 210 };
}

// ---------------------------------------------------------------------------
// Type picker: chips for the built-in types, plus a box for your own.
// ---------------------------------------------------------------------------
function TypePicker({ value, onChange }: { value: string; onChange: (type: string) => void }) {
  const builtIn = RELATIONSHIP_TYPES.some((t) => t.type === value.toLowerCase());
  return (
    <div className="stack">
      <div className="cast-chips">
        {RELATIONSHIP_TYPES.map(({ type, style }) => (
          <button
            key={type}
            type="button"
            className={`cast-chip ${value.toLowerCase() === type ? "selected" : ""}`}
            aria-pressed={value.toLowerCase() === type}
            onClick={() => onChange(type)}
          >
            <svg width="22" height="8" aria-hidden="true">
              <line
                x1="1"
                x2="21"
                y1="4"
                y2="4"
                stroke={style.color}
                strokeWidth={Math.min(style.width, 4)}
                strokeDasharray={style.dash}
              />
            </svg>
            {type}
          </button>
        ))}
      </div>
      <TextField
        label="Or your own type"
        value={builtIn ? "" : value}
        placeholder="e.g. cousins, exes, boss"
        onSave={(type) => type.trim() && onChange(type.trim())}
      />
    </div>
  );
}

// The scenes both characters are in, as links.
function SharedScenes({ line }: { line: Relationship }) {
  const scenes = useScenes(line.ideaId);
  if (!scenes) return null;
  const both = scenes.filter(
    (scene) => scene.characterIds.includes(line.fromId) && scene.characterIds.includes(line.toId),
  );
  return (
    <>
      <span className="rel-label">Scenes they share ({both.length})</span>
      {both.length === 0 ? (
        <p className="muted small">None yet. Put them both in a scene.</p>
      ) : (
        <ul className="rel-shared">
          {both.map((scene) => (
            <li key={scene.id}>
              <Link to={`/ideas/${line.ideaId}/scenes/s/${scene.id}`}>{scene.title || "Untitled scene"}</Link>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}

// ---------------------------------------------------------------------------
// The sheet for one line: type, note, shared events, changes over time.
// ---------------------------------------------------------------------------
function LineEditor({
  line,
  cast,
  events,
  links,
  changes,
  onDeleted,
}: {
  line: Relationship;
  cast: Character[];
  events: StoryEvent[];
  links: EventParticipant[];
  changes: RelationshipChange[];
  onDeleted: () => void;
}) {
  const from = cast.find((c) => c.id === line.fromId);
  const to = cast.find((c) => c.id === line.toId);
  const shared = sharedEvents(line.fromId, line.toId, events, links);
  const order = new Map(events.map((event, i) => [event.id, i]));
  const mine = changes
    .filter((change) => change.relationshipId === line.id)
    .sort((a, b) => (order.get(a.eventId) ?? 0) - (order.get(b.eventId) ?? 0));
  const [newAt, setNewAt] = useState("");

  return (
    <div className="stack">
      <p>
        <strong style={{ color: from?.color }}>{from?.name}</strong> and{" "}
        <strong style={{ color: to?.color }}>{to?.name}</strong>
      </p>
      <span className="rel-label">At the start</span>
      <TypePicker value={line.type} onChange={(type) => updateRelationship(line.id, { type })} />
      <TextField
        label="Note"
        value={line.note}
        placeholder="e.g. sisters who haven't spoken in years"
        onSave={(note) => updateRelationship(line.id, { note })}
      />

      <span className="rel-label">Events they share ({shared.length})</span>
      {shared.length === 0 ? (
        <p className="muted small">None yet. Put them both on an event on the timeline.</p>
      ) : (
        <ul className="rel-shared">
          {shared.map((event) => (
            <li key={event.id}>
              <Link to={`/ideas/${line.ideaId}/timeline`}>
                {event.storyTime ? <span className="tl-time">{event.storyTime} · </span> : null}
                {event.title}
              </Link>
            </li>
          ))}
        </ul>
      )}

      <SharedScenes line={line} />

      <span className="rel-label">How it changes</span>
      {mine.map((change) => (
        <div key={change.id} className="card stack rel-change">
          <label className="field">
            <span className="rel-label">From this event on</span>
            <select
              className="input"
              value={change.eventId}
              onChange={(e) => updateRelationshipChange(change.id, { eventId: e.target.value })}
            >
              {events.map((event) => (
                <option key={event.id} value={event.id}>
                  {event.title}
                </option>
              ))}
            </select>
          </label>
          <TypePicker value={change.type} onChange={(type) => updateRelationshipChange(change.id, { type })} />
          <TextField
            label="Note"
            value={change.note}
            placeholder="What changed"
            onSave={(note) => updateRelationshipChange(change.id, { note })}
          />
          <button type="button" className="button button-danger" onClick={() => deleteRelationshipChange(change.id)}>
            Remove this change
          </button>
        </div>
      ))}
      {events.length === 0 ? (
        <p className="muted small">Add events to the timeline to pin changes to them.</p>
      ) : (
        <div className="rel-pick">
          <select className="input" value={newAt} onChange={(e) => setNewAt(e.target.value)} aria-label="Event">
            <option value="">Pick an event…</option>
            {(shared.length > 0 ? shared : events).map((event) => (
              <option key={event.id} value={event.id}>
                {event.title}
              </option>
            ))}
          </select>
          <button
            type="button"
            className="button"
            disabled={!newAt}
            onClick={() => {
              addRelationshipChange(line.ideaId, line.id, newAt, line.type);
              setNewAt("");
            }}
          >
            Add a change
          </button>
        </div>
      )}

      <button
        type="button"
        className="button button-danger"
        onClick={() => {
          deleteRelationshipLine(line.id);
          onDeleted();
        }}
      >
        Delete this relationship
      </button>
    </div>
  );
}

export default function RelationshipsPage() {
  const { ideaId } = useParams();
  const idea = useIdea(ideaId);
  const cast = useCharacters(ideaId);
  const events = useEvents(ideaId);
  const links = useParticipants(ideaId);
  const lines = useRelationships(ideaId);
  const changes = useRelationshipChanges(ideaId);
  const isDesktop = useIsDesktop();

  const [showBoard, setShowBoard] = useState(false); // phone: list or board
  const [from, setFrom] = useState<string | null>(null); // the first person tapped, for a new line
  const [dragging, setDragging] = useState<{ id: string; x: number; y: number } | null>(null);
  const [atIndex, setAtIndex] = useState<number | null>(null); // story slider (null = the end)
  const [open, setOpen] = useState<string | null>(null); // the line in the sheet
  const [zoom, setZoom] = useState(1);
  const boardRef = useRef<HTMLDivElement>(null);
  const pinch = useRef<{ distance: number; zoom: number } | null>(null);
  const touches = useRef(new Map<number, { x: number; y: number }>());
  // While dragging a portrait: where on it you grabbed, and whether it moved.
  const dragOffset = useRef({ x: 0, y: 0, moved: false });

  if (
    idea === undefined ||
    cast === undefined ||
    events === undefined ||
    links === undefined ||
    lines === undefined ||
    changes === undefined
  ) {
    return null;
  }
  if (idea === null) return <NotFoundPage />;

  // Where everyone is right now (the one being dragged follows the finger).
  const spots = new Map(
    cast.map((character, i) => [
      character.id,
      dragging?.id === character.id ? { x: dragging.x, y: dragging.y } : spotOf(character, i, cast.length),
    ]),
  );
  const nameOf = (id: string) => cast.find((c) => c.id === id)?.name ?? "";
  const atEvent = atIndex === null ? undefined : events[atIndex];
  const inAtEvent = new Set(
    atEvent ? links.filter((link) => link.eventId === atEvent.id).map((link) => link.characterId) : [],
  );
  const suggestions = suggestedPairs(
    cast.map((c) => c.id),
    events,
    links,
    lines,
  );
  const openLine = lines.find((line) => line.id === open);

  // A point on the board, in board units, from a pointer event.
  function boardPoint(e: { clientX: number; clientY: number }) {
    const rect = boardRef.current!.getBoundingClientRect();
    return { x: (e.clientX - rect.left) / zoom, y: (e.clientY - rect.top) / zoom };
  }

  async function connect(a: string, b: string) {
    if (a === b) return;
    const line = await createRelationship(idea!.id, a, b);
    setOpen(line.id);
  }

  // --- A portrait: drag it to move it, tap it to start or finish a line ---
  function faceDown(e: ReactPointerEvent, character: Character) {
    if (touches.current.size > 0) return; // a second finger is a pinch
    e.stopPropagation();
    (e.target as HTMLElement).setPointerCapture(e.pointerId);
    const spot = spots.get(character.id)!;
    const start = boardPoint(e);
    setDragging({ id: character.id, x: spot.x, y: spot.y });
    dragOffset.current = { x: start.x - spot.x, y: start.y - spot.y, moved: false };
  }

  function faceMove(e: ReactPointerEvent) {
    if (!dragging) return;
    const point = boardPoint(e);
    const x = Math.max(FACE / 2, Math.min(BOARD_W - FACE / 2, point.x - dragOffset.current.x));
    const y = Math.max(FACE / 2, Math.min(BOARD_H - FACE / 2, point.y - dragOffset.current.y));
    // Only count it as a drag once it has moved a few pixels, so a slightly
    // shaky tap is still a tap.
    if (Math.abs(x - dragging.x) + Math.abs(y - dragging.y) > 4) dragOffset.current.moved = true;
    if (dragOffset.current.moved) setDragging({ ...dragging, x, y });
  }

  function faceUp(character: Character) {
    if (dragging && dragOffset.current.moved) {
      updateCharacter(character.id, { boardX: dragging.x, boardY: dragging.y });
    }
    setDragging(null);
  }

  // A tap (not a drag): the first tap picks someone, a tap on someone else
  // draws the line and opens it, a second tap on the same person un-picks.
  function faceClick(character: Character) {
    if (dragOffset.current.moved) {
      dragOffset.current.moved = false; // that was the end of a drag
      return;
    }
    if (from === null) setFrom(character.id);
    else if (from === character.id) setFrom(null);
    else {
      connect(from, character.id);
      setFrom(null);
    }
  }

  // --- Two-finger pinch on the board to zoom ---
  function boardDown(e: ReactPointerEvent) {
    if (e.pointerType !== "touch") return;
    touches.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (touches.current.size === 2) {
      const [a, b] = [...touches.current.values()];
      pinch.current = { distance: Math.hypot(a.x - b.x, a.y - b.y), zoom };
    }
  }
  function boardMove(e: ReactPointerEvent) {
    if (!touches.current.has(e.pointerId)) return;
    touches.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pinch.current && touches.current.size === 2) {
      const [a, b] = [...touches.current.values()];
      const scale = Math.hypot(a.x - b.x, a.y - b.y) / pinch.current.distance;
      setZoom(Math.max(0.4, Math.min(2, pinch.current.zoom * scale)));
    }
  }
  function boardUp(e: ReactPointerEvent) {
    touches.current.delete(e.pointerId);
    if (touches.current.size < 2) pinch.current = null;
  }

  const board = (
    <>
      <div className="rel-toolbar">
        <p className={`small rel-hint ${from ? "rel-hint-picked" : "muted"}`}>
          {from
            ? `Now tap the person ${nameOf(from)} has a relationship with (or tap ${nameOf(from)} again to cancel).`
            : "Tap two people to draw a line between them. Drag a portrait to move it."}
        </p>
        <span className="arc-zoom">
          <button
            type="button"
            className="button"
            onClick={() => setZoom((z) => Math.max(0.4, z - 0.2))}
            aria-label="Zoom out"
          >
            −
          </button>
          <button
            type="button"
            className="button"
            onClick={() => setZoom((z) => Math.min(2, z + 0.2))}
            aria-label="Zoom in"
          >
            +
          </button>
        </span>
      </div>

      <div className="card rel-scroll">
        <div
          ref={boardRef}
          className="rel-board"
          style={{ width: BOARD_W * zoom, height: BOARD_H * zoom }}
          onPointerDown={boardDown}
          onPointerMove={boardMove}
          onPointerUp={boardUp}
          onPointerCancel={boardUp}
          onClick={(e) => {
            // A tap on empty board un-picks the first person of a new line.
            if (!(e.target as HTMLElement).closest(".rel-face, .rel-line")) setFrom(null);
          }}
        >
          <div className="rel-inner" style={{ width: BOARD_W, height: BOARD_H, transform: `scale(${zoom})` }}>
            <svg width={BOARD_W} height={BOARD_H} className="rel-lines">
              {lines.map((line) => {
                const a = spots.get(line.fromId);
                const b = spots.get(line.toId);
                if (!a || !b) return null;
                const state = relationshipAt(line, changes, events, atIndex);
                const style = styleOf(state.type);
                const midX = (a.x + b.x) / 2;
                const midY = (a.y + b.y) / 2;
                return (
                  <g
                    key={line.id}
                    className="rel-line"
                    role="button"
                    tabIndex={0}
                    aria-label={`${nameOf(line.fromId)} and ${nameOf(line.toId)}: ${state.type}`}
                    onClick={() => setOpen(line.id)}
                    onKeyDown={(e) => e.key === "Enter" && setOpen(line.id)}
                  >
                    {/* A wide invisible line, so it's easy to tap */}
                    <line x1={a.x} y1={a.y} x2={b.x} y2={b.y} stroke="transparent" strokeWidth={24} />
                    <line
                      x1={a.x}
                      y1={a.y}
                      x2={b.x}
                      y2={b.y}
                      stroke={style.color}
                      strokeWidth={state.changedHere ? style.width + 3 : style.width}
                      strokeDasharray={style.dash}
                      strokeLinecap="round"
                    />
                    <foreignObject x={midX - 70} y={midY - 14} width={140} height={28}>
                      <span
                        className={`rel-tag ${state.changedHere ? "changed" : ""}`}
                        style={{ borderColor: style.color }}
                      >
                        {state.type}
                      </span>
                    </foreignObject>
                  </g>
                );
              })}
            </svg>

            {cast.map((character) => {
              const spot = spots.get(character.id)!;
              return (
                <button
                  key={character.id}
                  type="button"
                  data-character={character.id}
                  className={`rel-face ${from === character.id ? "picked" : ""} ${inAtEvent.has(character.id) ? "in-event" : ""} ${dragging?.id === character.id ? "dragging" : ""}`}
                  style={{ left: spot.x - FACE / 2, top: spot.y - FACE / 2, ["--ring" as string]: character.color }}
                  onPointerDown={(e) => faceDown(e, character)}
                  onPointerMove={faceMove}
                  onPointerUp={() => faceUp(character)}
                  onClick={() => faceClick(character)}
                  aria-pressed={from === character.id}
                  aria-label={`${character.name}. Tap to draw a line to or from them, drag to move.`}
                >
                  <Portrait character={character} size={FACE} />
                  <span style={{ color: character.color }}>{character.name}</span>
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </>
  );

  // The story slider: the board as it was at each event.
  // With no events yet, say what the slider needs instead of hiding it.
  const slider =
    events.length === 0 ? (
      <div className="card rel-slider">
        <p className="muted small">
          Story time slider: add events on the <Link to={`/ideas/${idea.id}/timeline`}>timeline</Link> to see how these
          relationships change over the story.
        </p>
      </div>
    ) : (
      <div className="card stack rel-slider">
        <label className="field">
          <span className="rel-label">
            Story time:{" "}
            {atEvent ? (
              <strong>
                {atEvent.storyTime ? `${atEvent.storyTime} · ` : ""}
                {atEvent.title}
              </strong>
            ) : (
              <strong>the end</strong>
            )}
          </span>
          <input
            type="range"
            min={0}
            max={events.length}
            value={atIndex ?? events.length}
            onChange={(e) => {
              const value = Number(e.target.value);
              setAtIndex(value === events.length ? null : value);
            }}
          />
        </label>
        <p className="muted small">Slide to see the board as it was at each event on the timeline.</p>
      </div>
    );

  // Phone list: each character, with their relationships under them.
  const list = (
    <div className="stack">
      {cast.map((character) => {
        const theirs = lines.filter((line) => line.fromId === character.id || line.toId === character.id);
        return (
          <div key={character.id} className="card stack">
            <div className="rel-pick">
              <Portrait character={character} size={36} />
              <strong style={{ color: character.color }}>{character.name}</strong>
            </div>
            {theirs.length === 0 ? <p className="muted small">No relationships yet.</p> : null}
            {theirs.map((line) => {
              const other = line.fromId === character.id ? line.toId : line.fromId;
              const state = relationshipAt(line, changes, events, atIndex);
              const style = styleOf(state.type);
              return (
                <button key={line.id} type="button" className="rel-row" onClick={() => setOpen(line.id)}>
                  <svg width="28" height="8" aria-hidden="true">
                    <line
                      x1="1"
                      x2="27"
                      y1="4"
                      y2="4"
                      stroke={style.color}
                      strokeWidth={Math.min(style.width, 4)}
                      strokeDasharray={style.dash}
                    />
                  </svg>
                  <span>
                    <strong>{state.type}</strong> with {nameOf(other)}
                    {state.note ? <span className="muted"> · {state.note}</span> : null}
                  </span>
                </button>
              );
            })}
          </div>
        );
      })}
    </div>
  );

  return (
    <section className="page page-canvas">
      <PremiseStrip idea={idea} />
      <h1 className="page-title on-paper">Cast</h1>
      <CastNav ideaId={idea.id} />

      {cast.length < 2 ? (
        <div className="card stack">
          <p>Add at least two characters to draw relationships between them.</p>
          <Link to={`/ideas/${idea.id}/cast`} className="button">
            Go to the cast
          </Link>
        </div>
      ) : (
        <>
          {suggestions.slice(0, 3).map((pair) => (
            <div key={`${pair.a}-${pair.b}`} className="card rel-suggestion">
              <span>
                <strong>{nameOf(pair.a)}</strong> and <strong>{nameOf(pair.b)}</strong> meet in {pair.count} events.
                What's their relationship?
              </span>
              <button type="button" className="button" onClick={() => connect(pair.a, pair.b)}>
                Add
              </button>
            </div>
          ))}
          {!isDesktop ? (
            <button
              type="button"
              className="button"
              onClick={() => {
                // Open the board zoomed out to fit the screen's width
                // (but not so far that faces get tiny); pinch to zoom in.
                if (!showBoard) setZoom(Math.max(0.5, Math.min(1, (window.innerWidth - 40) / BOARD_W)));
                setShowBoard(!showBoard);
              }}
            >
              {showBoard ? "Show as a list" : "Open the board"}
            </button>
          ) : null}
          {slider}
          {isDesktop || showBoard ? board : list}
        </>
      )}

      <Sheet open={openLine !== undefined} onClose={() => setOpen(null)} title="Relationship">
        {openLine ? (
          <LineEditor
            line={openLine}
            cast={cast}
            events={events}
            links={links}
            changes={changes}
            onDeleted={() => setOpen(null)}
          />
        ) : null}
      </Sheet>
    </section>
  );
}
