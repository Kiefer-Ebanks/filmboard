// File: RevisionsPage.tsx
// The revision queue: everything you've noted to fix, in one place.
//   - Notes to fix: notes on the whole story, then each scene's notes in
//     telling order (including "note to self" lines inside the scripts).
//     Tick one off when it's dealt with; ticked ones move to "Done".
//   - Continuity checks: likely mistakes worked out from the story itself
//     (see data/continuity.ts), each with a link to where to fix it.

import { useState } from "react";
import { Link, useParams } from "react-router-dom";
import PremiseStrip from "../components/PremiseStrip.tsx";
import RevisionNoteItem from "../components/RevisionNoteItem.tsx";
import { useBeats } from "../data/beats.ts";
import { useCharacters } from "../data/characters.ts";
import { continuityChecks } from "../data/continuity.ts";
import { useEvents } from "../data/events.ts";
import { useIdea } from "../data/ideas.ts";
import { addRevisionNote, useRevisionNotes } from "../data/revisions.ts";
import { useScenes, useThreads } from "../data/scenes.ts";
import { chosenScript, useIdeaScripts } from "../data/scripts.ts";
import NotFoundPage from "./NotFoundPage.tsx";

export default function RevisionsPage() {
  const { ideaId } = useParams();
  const idea = useIdea(ideaId);
  const scenes = useScenes(ideaId);
  const scripts = useIdeaScripts(ideaId);
  const notes = useRevisionNotes(ideaId);
  const cast = useCharacters(ideaId);
  const beats = useBeats(ideaId);
  const events = useEvents(ideaId);
  const threads = useThreads(ideaId);
  const [draft, setDraft] = useState(""); // a new note on the whole story

  if ([idea, scenes, scripts, notes, cast, beats, events, threads].includes(undefined)) return null;
  if (idea === null) return <NotFoundPage />;
  // (All loaded from here on; the ! marks say so to TypeScript.)

  const open = notes!.filter((note) => note.done === 0);
  const done = notes!.filter((note) => note.done === 1);
  const checks = continuityChecks({
    ideaId: idea!.id,
    scenes: scenes!,
    scripts: scripts!,
    cast: cast!,
    beats: beats!,
    events: events!,
    threads: threads!,
  });
  const sceneIds = new Set(scenes!.map((scene) => scene.id));
  const wholeStory = open.filter((note) => !note.sceneId || !sceneIds.has(note.sceneId));
  const writeLink = (sceneId: string) => `/ideas/${idea!.id}/scenes/s/${sceneId}?tab=write`;

  // Each scene with its open notes and the "note to self" lines in its draft.
  const byScene = scenes!
    .map((scene, index) => ({
      scene,
      index,
      notes: open.filter((note) => note.sceneId === scene.id),
      inScript: (chosenScript(scene, scripts!)?.lines ?? []).filter((line) => line.type === "note" && line.text.trim()),
    }))
    .filter((group) => group.notes.length > 0 || group.inScript.length > 0);
  const total = open.length + byScene.reduce((sum, group) => sum + group.inScript.length, 0);

  return (
    <section className="page">
      <PremiseStrip idea={idea!} />
      <h1 className="page-title on-paper">Revisions</h1>

      {/* ---- The queue ---- */}
      <div className="card stack">
        <h2 className="card-title">Notes to fix {total > 0 ? <span className="count-bubble">{total}</span> : null}</h2>
        <form
          className="button-row"
          onSubmit={async (e) => {
            e.preventDefault();
            if (!draft.trim()) return;
            await addRevisionNote({ ideaId: idea!.id, text: draft });
            setDraft("");
          }}
        >
          <input
            className="input grow"
            value={draft}
            placeholder="A note on the whole story, e.g. The middle sags"
            aria-label="New note on the whole story"
            onChange={(e) => setDraft(e.target.value)}
          />
          <button type="submit" className="button button-primary" disabled={!draft.trim()}>
            Add
          </button>
        </form>

        {total === 0 ? (
          <p className="muted small">
            Nothing to fix. In a scene's script or draft, use ✎ Add fix note to leave yourself a note on a line.
          </p>
        ) : null}

        {wholeStory.length > 0 ? (
          <div className="stack">
            <h3 className="queue-head">The whole story</h3>
            <ul className="rnote-list">
              {wholeStory.map((note) => (
                <RevisionNoteItem key={note.id} note={note} />
              ))}
            </ul>
          </div>
        ) : null}

        {byScene.map(({ scene, index, notes: sceneNotes, inScript }) => (
          <div key={scene.id} className="stack">
            <h3 className="queue-head">
              <Link to={writeLink(scene.id)}>
                {index + 1}. {scene.title || "Untitled scene"}
              </Link>
            </h3>
            <ul className="rnote-list">
              {sceneNotes.map((note) => (
                <RevisionNoteItem key={note.id} note={note} />
              ))}
              {/* "Note to self" lines typed into the script itself */}
              {inScript.map((line) => (
                <li key={line.id} className="rnote">
                  <span className="rnote-mark" aria-hidden="true">
                    ✎
                  </span>
                  <div className="rnote-body">
                    <div className="small rnote-where">In the script</div>
                    <div>{line.text}</div>
                  </div>
                </li>
              ))}
            </ul>
          </div>
        ))}

        {done.length > 0 ? (
          <details className="draft-settings">
            <summary>Done ({done.length})</summary>
            <ul className="rnote-list">
              {done.map((note) => (
                <RevisionNoteItem key={note.id} note={note} />
              ))}
            </ul>
          </details>
        ) : null}
      </div>

      {/* ---- Continuity checks ---- */}
      <div className="card stack">
        <h2 className="card-title">
          Continuity checks {checks.length > 0 ? <span className="count-bubble">{checks.length}</span> : null}
        </h2>
        {checks.length === 0 ? (
          <p className="muted small">No problems found. These checks update by themselves as you write.</p>
        ) : (
          <ul className="check-list">
            {checks.map((check) => (
              <li key={check.id} className="check-row">
                <span className="check-mark" aria-hidden="true">
                  !
                </span>
                <span className="grow">{check.text}</span>
                <Link to={check.link.to} className="button">
                  {check.link.label}
                </Link>
              </li>
            ))}
          </ul>
        )}
      </div>
    </section>
  );
}
