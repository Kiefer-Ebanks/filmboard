// File: CharacterPage.tsx
// One character's profile: portrait, name, role, colour, and the fields
// writers use most (want, need, flaw, secret, voice, and where their arc
// starts and ends). Below that, every timeline event they're in, with the
// arc note and feeling for each, which the arc timeline draws.
// Everything saves as you type.

import { useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import EmotionPicker from "../components/EmotionPicker.tsx";
import Portrait from "../components/Portrait.tsx";
import PortraitEditor from "../components/PortraitEditor.tsx";
import Sheet from "../components/Sheet.tsx";
import TextField from "../components/TextField.tsx";
import {
  CHARACTER_COLORS,
  deleteCharacter,
  ROLES,
  updateCharacter,
  updateParticipant,
  useCharacter,
  useParticipants,
} from "../data/characters.ts";
import type { Character } from "../data/db.ts";
import { useEvents } from "../data/events.ts";
import { useIdea } from "../data/ideas.ts";
import NotFoundPage from "./NotFoundPage.tsx";

// The profile fields, in the order they show, with a hint for each.
const PROFILE_FIELDS: { key: keyof Character; label: string; hint: string }[] = [
  { key: "want", label: "Want", hint: "What they're after, out loud" },
  { key: "need", label: "Need", hint: "What they actually need, often without knowing" },
  { key: "flaw", label: "Flaw or wound", hint: "What holds them back, or what hurt them" },
  { key: "secret", label: "Secret", hint: "What they hide, and from whom" },
  { key: "voice", label: "Voice", hint: "How they talk: short sentences, jokes, never swears..." },
  { key: "arcStart", label: "Arc start", hint: "Who they are at the start, in a line" },
  { key: "arcEnd", label: "Arc end", hint: "Who they are by the end" },
];

export default function CharacterPage() {
  const { ideaId, characterId } = useParams();
  const idea = useIdea(ideaId);
  const character = useCharacter(characterId);
  const events = useEvents(ideaId);
  const links = useParticipants(ideaId);
  const navigate = useNavigate();
  const [drawing, setDrawing] = useState(false);

  if (idea === undefined || character === undefined || events === undefined || links === undefined) return null;
  if (idea === null || character === null) return <NotFoundPage />;

  const save = (changes: Partial<Character>) => updateCharacter(character.id, changes);
  // Their events in story order, each with its link (for the arc note).
  const theirs = events.flatMap((event) => {
    const link = links.find((l) => l.eventId === event.id && l.characterId === character.id);
    return link ? [{ event, link }] : [];
  });

  return (
    <section className="page">
      <Link to={`/ideas/${idea.id}/cast`} className="button back-link">
        ← Cast
      </Link>

      {/* ---- Who they are ---- */}
      <div className="card stack">
        <div className="character-head">
          <button
            type="button"
            className="portrait-button"
            onClick={() => setDrawing(true)}
            aria-label="Change portrait"
          >
            <Portrait character={character} size={96} />
            <span className="muted small">{character.portrait ? "Change" : "Draw or add a photo"}</span>
          </button>
          <div className="stack character-head-fields">
            <TextField label="Name" value={character.name} onSave={(name) => save({ name })} />
            <TextField
              label="Role"
              value={character.role}
              suggestions={ROLES}
              placeholder="Protagonist, mentor..."
              onSave={(role) => save({ role })}
            />
          </div>
        </div>
        <fieldset className="field">
          <legend>Colour</legend>
          <div className="swatch-row">
            {CHARACTER_COLORS.map((color) => (
              <button
                key={color}
                type="button"
                className={`swatch ${character.color === color ? "selected" : ""}`}
                style={{ background: color }}
                aria-label={`Colour ${color}`}
                onClick={() => save({ color })}
              />
            ))}
          </div>
        </fieldset>
        <TextField
          label="Description"
          multiline
          value={character.description}
          placeholder="Age, look, job, what people notice first."
          onSave={(description) => save({ description })}
        />
      </div>

      {/* ---- Profile ---- */}
      <div className="card stack">
        <h2 className="card-title">Profile</h2>
        {PROFILE_FIELDS.map((field) => (
          <TextField
            key={field.key}
            label={field.label}
            value={character[field.key] as string}
            placeholder={field.hint}
            onSave={(value) => save({ [field.key]: value })}
          />
        ))}
      </div>

      {/* ---- Their events ---- */}
      <div className="card stack">
        <div className="page-head">
          <h2 className="card-title">On the timeline</h2>
          <Link to={`/ideas/${idea.id}/cast/arcs`} className="button">
            See arcs
          </Link>
        </div>
        {theirs.length === 0 ? (
          <p className="muted">
            Not in any events yet. Open an event on the timeline and add {character.name || "them"} to it.
          </p>
        ) : (
          <ol className="character-events">
            {theirs.map(({ event, link }) => (
              <li key={event.id} className="stack">
                <strong>
                  {event.storyTime ? <span className="tl-time">{event.storyTime} · </span> : null}
                  {event.title}
                </strong>
                <TextField
                  label="Arc note"
                  value={link.arcNote}
                  placeholder="How this changes them, e.g. trusts her, breaks"
                  onSave={(arcNote) => updateParticipant(link.id, { arcNote })}
                />
                <EmotionPicker value={link.emotion} onChange={(emotion) => updateParticipant(link.id, { emotion })} />
              </li>
            ))}
          </ol>
        )}
      </div>

      <button
        type="button"
        className="button button-danger"
        onClick={async () => {
          await deleteCharacter(character.id);
          navigate(`/ideas/${idea.id}/cast`);
        }}
      >
        Delete {character.name || "character"}
      </button>

      <Sheet open={drawing} onClose={() => setDrawing(false)} title="Portrait">
        <PortraitEditor character={character} onDone={() => setDrawing(false)} />
      </Sheet>
    </section>
  );
}
