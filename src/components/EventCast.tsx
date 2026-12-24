// File: EventCast.tsx
// Two small pieces for showing who's in a timeline event:
//   EventCastPicker - in the event's editor: tap characters to put them in
//                     the event or take them out.
//   EventFaces      - on the event's card: a row of tiny portraits.

import { Link } from "react-router-dom";
import { addParticipant, removeParticipant } from "../data/characters.ts";
import type { Character, StoryEvent } from "../data/db.ts";
import Portrait from "./Portrait.tsx";

export function EventCastPicker({
  event,
  cast,
  inEvent,
}: {
  event: StoryEvent;
  cast: Character[];
  inEvent: Set<string>; // ids of the characters already in it
}) {
  if (cast.length === 0) {
    return (
      <p className="muted small">
        No cast yet. <Link to={`/ideas/${event.ideaId}/cast`}>Add characters</Link> to put them in events.
      </p>
    );
  }
  return (
    <fieldset className="field">
      <legend>Who's in it</legend>
      <div className="cast-chips">
        {cast.map((character) => {
          const isIn = inEvent.has(character.id);
          return (
            <button
              key={character.id}
              type="button"
              className={`cast-chip ${isIn ? "selected" : ""}`}
              style={isIn ? { borderColor: character.color } : undefined}
              aria-pressed={isIn}
              onClick={() =>
                isIn ? removeParticipant(event.id, character.id) : addParticipant(event.ideaId, event.id, character.id)
              }
            >
              <Portrait character={character} size={24} />
              {character.name || "Unnamed"}
            </button>
          );
        })}
      </div>
      {inEvent.size > 1 ? (
        <p className="muted small">With two or more people, this is an interaction on the arc timeline.</p>
      ) : null}
    </fieldset>
  );
}

// A row of tiny portraits; shows at most `max`, then "+2".
export function EventFaces({ cast, max = 4 }: { cast: Character[]; max?: number }) {
  if (cast.length === 0) return null;
  return (
    <span className="event-faces" aria-label={`With ${cast.map((c) => c.name).join(", ")}`}>
      {cast.slice(0, max).map((character) => (
        <Portrait key={character.id} character={character} size={22} />
      ))}
      {cast.length > max ? <span className="muted small">+{cast.length - max}</span> : null}
    </span>
  );
}
