// File: IdeaOverviewPage.tsx
// The first screen inside an idea: its premise, a glance at the roadmap, and
// the notes filed to it. Every field saves as you type (see TextField.tsx).

import { Link, useParams } from "react-router-dom";
import TextField from "../components/TextField.tsx";
import { STATUS_LABELS, useBeats } from "../data/beats.ts";
import type { BeatStatus, IdeaFormat, IdeaStage } from "../data/db.ts";
import { useEvents } from "../data/events.ts";
import { FORMAT_LABELS, STAGE_LABELS, updateIdea, useIdea } from "../data/ideas.ts";
import { deleteNote, useIdeaNotes } from "../data/notes.ts";
import { useRevisionNotes } from "../data/revisions.ts";
import { SCENE_STATUSES, useScenes } from "../data/scenes.ts";
import NotFoundPage from "./NotFoundPage.tsx";

export default function IdeaOverviewPage() {
  const { ideaId } = useParams(); // the :ideaId part of the URL
  const idea = useIdea(ideaId);
  const beats = useBeats(ideaId);
  const events = useEvents(ideaId);
  const notes = useIdeaNotes(ideaId);
  const scenes = useScenes(ideaId);
  const fixes = useRevisionNotes(ideaId);

  if (idea === undefined) return null; // still loading
  if (idea === null) return <NotFoundPage />;

  // Shortcut so each field only says which property it changes.
  const save = (changes: Parameters<typeof updateIdea>[1]) => updateIdea(idea.id, changes);

  // How many beats are in each status, e.g. { planned: 5, drafting: 2, done: 1 }.
  const counts = (beats ?? []).reduce<Record<BeatStatus, number>>(
    (total, beat) => ({ ...total, [beat.status]: total[beat.status] + 1 }),
    { planned: 0, drafting: 0, done: 0 },
  );

  return (
    <section className="page">
      {/* ---- Title, format and stage ---- */}
      <div className="card stack">
        <TextField label="Title" value={idea.title} onSave={(title) => save({ title })} />
        <div className="field-row">
          <label className="field">
            <span>Format</span>
            <select
              className="input"
              value={idea.format}
              onChange={(e) => save({ format: e.target.value as IdeaFormat })}
            >
              {Object.entries(FORMAT_LABELS).map(([value, label]) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
            </select>
          </label>
          <label className="field">
            <span>Stage</span>
            <select className="input" value={idea.stage} onChange={(e) => save({ stage: e.target.value as IdeaStage })}>
              {Object.entries(STAGE_LABELS).map(([value, label]) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
            </select>
          </label>
        </div>
      </div>

      {/* ---- Premise: the ideas every scene gets checked against ---- */}
      <div className="card stack">
        <h2 className="card-title">Premise</h2>
        <TextField
          label="Logline"
          multiline
          rows={2}
          value={idea.logline}
          onSave={(logline) => save({ logline })}
          placeholder="One sentence: who wants what, and what stands in the way."
        />
        <TextField
          label="Central question"
          value={idea.centralQuestion}
          onSave={(centralQuestion) => save({ centralQuestion })}
          placeholder="The question the ending answers, e.g. Will she carry him across?"
        />
        <TextField
          label="Theme"
          value={idea.theme}
          onSave={(theme) => save({ theme })}
          placeholder="What it's really about, e.g. guilt, letting go"
        />
        <TextField
          label="Genre"
          value={idea.genre}
          onSave={(genre) => save({ genre })}
          placeholder="e.g. drama, thriller"
        />
      </div>

      {/* ---- Roadmap at a glance ---- */}
      <div className="card stack">
        <div className="page-head">
          <h2 className="card-title">Roadmap</h2>
          <Link to={`/ideas/${idea.id}/roadmap`} className="button">
            Open roadmap
          </Link>
        </div>
        {beats && beats.length > 0 ? (
          <p className="muted">
            {beats.length} beats ·{" "}
            {(Object.keys(counts) as BeatStatus[])
              .map((status) => `${counts[status]} ${STATUS_LABELS[status].toLowerCase()}`)
              .join(" · ")}
          </p>
        ) : (
          <p className="muted">No beats yet. Start from a template like three-act or Save the Cat.</p>
        )}
      </div>

      {/* ---- Timeline at a glance ---- */}
      <div className="card stack">
        <div className="page-head">
          <h2 className="card-title">Timeline</h2>
          <Link to={`/ideas/${idea.id}/timeline`} className="button">
            Open timeline
          </Link>
        </div>
        <p className="muted">
          {events && events.length > 0
            ? `${events.length} ${events.length === 1 ? "event" : "events"}, from "${events[0].title}" to "${events.at(-1)!.title}"`
            : "No events yet. Add what happens, in the order it really happens."}
        </p>
      </div>

      {/* ---- Scenes at a glance: how many, and how far along ---- */}
      <div className="card stack">
        <div className="page-head">
          <h2 className="card-title">Scenes</h2>
          <Link to={`/ideas/${idea.id}/scenes`} className="button">
            Open scenes
          </Link>
        </div>
        <p className="muted">
          {scenes && scenes.length > 0
            ? `${scenes.length} ${scenes.length === 1 ? "scene" : "scenes"}: ` +
              SCENE_STATUSES.map(({ status, label }) => [
                label,
                scenes.filter((scene) => scene.status === status).length,
              ])
                .filter(([, count]) => count)
                .map(([label, count]) => `${count} ${String(label).toLowerCase()}`)
                .join(" · ")
            : "No scenes yet. Add them in the order the audience will see them."}
        </p>
      </div>

      {/* ---- Mood board (on a phone, this is the way in) ---- */}
      <div className="card stack">
        <div className="page-head">
          <h2 className="card-title">Mood board</h2>
          <Link to={`/ideas/${idea.id}/mood`} className="button">
            Open mood board
          </Link>
        </div>
        <p className="muted">Pictures, colours and words for the look and feel of the story.</p>
      </div>

      {/* ---- Production pack (films; on a phone, this is the way in) ---- */}
      {idea.format !== "short_story" ? (
        <div className="card stack">
          <div className="page-head">
            <h2 className="card-title">Production</h2>
            <Link to={`/ideas/${idea.id}/production`} className="button">
              Open production
            </Link>
          </div>
          <p className="muted">Shot lists, storyboards, props and breakdowns for the shoot.</p>
        </div>
      ) : null}

      {/* ---- Revisions: notes to fix and continuity checks (on a phone, this is the way in) ---- */}
      <div className="card stack">
        <div className="page-head">
          <h2 className="card-title">Revisions</h2>
          <Link to={`/ideas/${idea.id}/revisions`} className="button">
            Open revisions
          </Link>
        </div>
        <p className="muted">
          {fixes && fixes.some((note) => note.done === 0)
            ? `${fixes.filter((note) => note.done === 0).length} to fix, plus continuity checks.`
            : "Notes to fix and continuity checks, all in one place."}
        </p>
      </div>

      {/* ---- Notes filed to this idea ---- */}
      <div className="card stack">
        <h2 className="card-title">Notes</h2>
        {notes && notes.length > 0 ? (
          <ul className="note-list">
            {notes.map((note) => (
              <li key={note.id} className="note">
                <p className="note-body">{note.body}</p>
                <button type="button" className="link-button" onClick={() => deleteNote(note.id)}>
                  Remove
                </button>
              </li>
            ))}
          </ul>
        ) : (
          <p className="muted">Tap + to jot a note. Notes made here are filed to this idea.</p>
        )}
      </div>
    </section>
  );
}
