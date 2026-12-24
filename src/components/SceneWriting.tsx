// File: SceneWriting.tsx
// The writing tab of a scene: its drafts, and the editor for the one you're
// on. Films get the screenplay editor (ScriptEditor.tsx); short stories get a
// plain page for prose, with a word count.
//
// A scene can have several drafts ("Draft 1", "Shorter version"...). The
// one with the ✓ is the one the whole script and the exports use; the
// others are kept for comparing. "Compare with" puts another draft beside
// the one you're writing. Otherwise, on desktop, the scene's summary, cast,
// reference pictures and notes to fix sit beside the page.
//
// Revision tools (phase 6): "History" saves snapshots of a draft to compare
// with or go back to, and "Fix note" pins a note to a line (or to selected
// prose). Notes are listed beside the page and on the Revisions page.

import { useLiveQuery } from "dexie-react-hooks";
import { useRef, useState } from "react";
import { db, type Character, type Idea, type Scene, type ScenePicture } from "../data/db.ts";
import { addRevisionNote, restoreSnapshot, useSceneNotes } from "../data/revisions.ts";
import { updateScene } from "../data/scenes.ts";
import {
  chosenScript,
  copyScript,
  createScript,
  deleteScript,
  updateScript,
  useSceneScripts,
  wordCount,
} from "../data/scripts.ts";
import ChangesView from "./ChangesView.tsx";
import DraftView from "./DraftView.tsx";
import NoteSheet from "./NoteSheet.tsx";
import ProseEditor from "./ProseEditor.tsx";
import Portrait from "./Portrait.tsx";
import RevisionNoteItem from "./RevisionNoteItem.tsx";
import ScriptEditor from "./ScriptEditor.tsx";
import SnapshotsSheet from "./SnapshotsSheet.tsx";
import TextField from "./TextField.tsx";

export default function SceneWriting({
  idea,
  scene,
  heading,
  cast,
  pictures,
}: {
  idea: Idea;
  scene: Scene;
  heading: string; // the scene heading, to start a new screenplay draft with
  cast: Character[];
  pictures: ScenePicture[];
}) {
  const scripts = useSceneScripts(scene.id);
  const [openId, setOpenId] = useState<string | null>(null); // the draft on screen
  const [compareId, setCompareId] = useState<string>(""); // a draft shown beside it ("" = none)
  const [deleting, setDeleting] = useState(false); // true after the first tap on Delete, asking to tap again
  const [snapshotId, setSnapshotId] = useState<string | null>(null); // a snapshot compared with the draft
  const [historyOpen, setHistoryOpen] = useState(false);
  // The note being written: which line (or none, for the whole scene) and its words.
  const [noting, setNoting] = useState<{ lineId: string | null; quote: string } | null>(null);
  const prosePage = useRef<HTMLDivElement>(null);
  const notes = useSceneNotes(scene.id);
  const snapshot = useLiveQuery(() => (snapshotId ? db.snapshots.get(snapshotId) : undefined), [snapshotId]);
  if (!scripts) return null;

  const prose = idea.format === "short_story";
  const counts = chosenScript(scene, scripts);
  const open = scripts.find((script) => script.id === openId) ?? counts;
  const inScene = cast.filter((c) => scene.characterIds.includes(c.id));
  const compare = scripts.find((script) => script.id === compareId && script.id !== open?.id);
  const openNotes = (notes ?? []).filter((note) => note.done === 0);
  // Open notes by the line they're on, so the editor can highlight those lines.
  const lineNotes = new Map<string, typeof openNotes>();
  for (const note of openNotes) {
    if (note.lineId) lineNotes.set(note.lineId, [...(lineNotes.get(note.lineId) ?? []), note]);
  }
  // A snapshot is only compared with the draft it came from.
  const comparingSnapshot = snapshot && snapshot.scriptId === open?.id ? snapshot : undefined;

  // Put the draft back the way a snapshot has it.
  async function goBack(id: string) {
    const saved = await db.snapshots.get(id);
    if (!saved) return;
    setOpenId(await restoreSnapshot(saved, scene));
    setSnapshotId(null);
    setHistoryOpen(false);
  }

  // A note on the prose: on the selected words if there are any.
  function noteOnProse() {
    const box = prosePage.current?.querySelector("textarea");
    const quote = box ? box.value.slice(box.selectionStart, box.selectionEnd) : "";
    setNoting({ lineId: null, quote });
  }

  async function start() {
    const script = await createScript(scene, { heading: prose ? undefined : heading });
    setOpenId(script.id);
  }

  // No drafts yet: one button to start.
  if (!open) {
    return (
      <div className="card stack">
        <p>{prose ? "Write this scene as prose." : "Write this scene as a screenplay."}</p>
        <button type="button" className="button button-primary" onClick={start}>
          {prose ? "Start the draft" : "Start the script"}
        </button>
      </div>
    );
  }

  return (
    <div className={compare || comparingSnapshot ? "writing comparing" : "writing"}>
      <div className="writing-main stack">
        {/* Which scene this is, so you always know where you are */}
        <h2 className="writing-title">{scene.title || "Untitled scene"}</h2>

        {/* The drafts, and what you can do with the one that's open */}
        <div className="draft-bar">
          <div className="segmented" role="tablist" aria-label="Drafts">
            {scripts.map((script) => (
              <button
                key={script.id}
                type="button"
                role="tab"
                aria-selected={script.id === open.id}
                className={script.id === open.id ? "segment selected" : "segment"}
                onClick={() => setOpenId(script.id)}
              >
                {script.title || "Untitled"}
                {script.id === counts?.id && scripts.length > 1 ? <span className="draft-counts">✓</span> : null}
              </button>
            ))}
          </div>
          <div className="button-row">
            <button type="button" className="button" onClick={start}>
              + New
            </button>
            <button
              type="button"
              className="button"
              onClick={async () => setOpenId((await copyScript(scene, open)).id)}
            >
              Copy
            </button>
            <button type="button" className="button" onClick={() => setHistoryOpen(true)}>
              History
            </button>
            {/* Delete takes two taps, so a draft isn't lost by accident */}
            <button
              type="button"
              className="button button-danger"
              onBlur={() => setDeleting(false)}
              onClick={async () => {
                if (!deleting) return setDeleting(true);
                await deleteScript(open.id);
                if (scene.scriptId === open.id) await updateScene(scene.id, { scriptId: null });
                setDeleting(false);
                setOpenId(null);
              }}
            >
              {deleting ? "Tap again to delete" : "Delete"}
            </button>
            {scripts.length > 1 ? (
              <select
                className="input compare-pick"
                aria-label="Compare with another draft"
                value={compare?.id ?? ""}
                onChange={(e) => {
                  setCompareId(e.target.value);
                  setSnapshotId(null);
                }}
              >
                <option value="">Compare with…</option>
                {scripts
                  .filter((script) => script.id !== open.id)
                  .map((script) => (
                    <option key={script.id} value={script.id}>
                      {script.title || "Untitled"}
                    </option>
                  ))}
              </select>
            ) : null}
            {scripts.length > 1 && open.id !== counts?.id ? (
              <button type="button" className="button" onClick={() => updateScene(scene.id, { scriptId: open.id })}>
                Make this the one that counts
              </button>
            ) : null}
          </div>
        </div>
        {scripts.length > 1 ? (
          <p className="muted small">
            {open.id === counts?.id
              ? "✓ This draft counts: the whole script and exports use it."
              : "This draft is kept for comparing. The ✓ one counts."}
          </p>
        ) : null}

        {prose ? (
          <div className="prose-page" ref={prosePage}>
            <ProseEditor
              key={open.id}
              label={open.title}
              value={open.prose}
              notes={openNotes.filter((note) => note.scriptId === open.id)}
              onSave={(text) => updateScript(open.id, { prose: text })}
            />
            <div className="prose-foot">
              <span className="muted small">{wordCount(open.prose)} words</span>
              {/* Doesn't take focus, so the selected words stay selected */}
              <button type="button" className="button" onMouseDown={(e) => e.preventDefault()} onClick={noteOnProse}>
                ✎ Add fix note
              </button>
            </div>
          </div>
        ) : (
          // key: a fresh editor for each draft, so lines never mix between them
          <ScriptEditor
            key={open.id}
            script={open}
            scene={scene}
            cast={cast}
            lineNotes={lineNotes}
            onNote={(line) => setNoting({ lineId: line.id, quote: line.text })}
          />
        )}

        <details className="draft-settings">
          <summary>Rename this draft</summary>
          <div className="stack">
            <TextField
              key={open.id}
              label="Draft name"
              value={open.title}
              onSave={(title) => updateScript(open.id, { title })}
            />
          </div>
        </details>
      </div>

      {comparingSnapshot ? (
        // A snapshot next to the draft, with what's changed since marked
        <aside className="writing-compare stack">
          <div className="draft-bar">
            <strong>Changes since “{comparingSnapshot.name}”</strong>
            <div className="button-row">
              <button type="button" className="button" onClick={() => goBack(comparingSnapshot.id)}>
                Go back to this
              </button>
              <button type="button" className="button" onClick={() => setSnapshotId(null)}>
                Close
              </button>
            </div>
          </div>
          <p className="small muted">
            <span className="chg-removed">Struck out</span>: only in the snapshot.{" "}
            <span className="chg-added">Marked</span>: new since.
          </p>
          <div className={prose ? "prose-whole" : "script-page whole-page"}>
            <ChangesView before={comparingSnapshot} after={open} prose={prose} />
          </div>
        </aside>
      ) : compare ? (
        // Another draft, read-only, to compare with the one being written
        <aside className="writing-compare stack">
          <div className="draft-bar">
            <strong>
              {compare.title || "Untitled"}
              {compare.id === counts?.id ? <span className="draft-counts">✓</span> : null}
            </strong>
            <div className="button-row">
              <button type="button" className="button" onClick={() => setOpenId(compare.id)}>
                Edit this one
              </button>
              <button type="button" className="button" onClick={() => setCompareId("")}>
                Close
              </button>
            </div>
          </div>
          <div className={prose ? "prose-whole" : "script-page whole-page"}>
            <DraftView script={compare} prose={prose} />
          </div>
        </aside>
      ) : (
        /* Beside the page on desktop (below it on a phone): the scene at a glance */
        <aside className="writing-side card stack">
          {heading ? <p className="scene-heading big">{heading}</p> : null}
          {scene.summary ? <p className="small">{scene.summary}</p> : <p className="muted small">No summary yet.</p>}
          {inScene.length > 0 ? (
            <div className="cast-chips">
              {inScene.map((character) => (
                <span key={character.id} className="cast-chip">
                  <Portrait character={character} size={20} />
                  {character.name}
                </span>
              ))}
            </div>
          ) : null}
          {pictures.length > 0 ? (
            <div className="writing-pictures">
              {pictures.map((picture) => (
                <img key={picture.id} src={picture.image} alt={picture.caption || "Reference"} />
              ))}
            </div>
          ) : null}
          {/* Notes to fix in this scene (ticked-off ones are on the Revisions page) */}
          <h3 className="writing-notes-title">Notes to fix</h3>
          {openNotes.length > 0 ? (
            <ul className="rnote-list">
              {openNotes.map((note) => (
                <RevisionNoteItem key={note.id} note={note} />
              ))}
            </ul>
          ) : (
            <p className="small muted">None. Use ✎ Add fix note on a line to leave yourself one.</p>
          )}
          <button type="button" className="button" onClick={() => setNoting({ lineId: null, quote: "" })}>
            + Note on this scene
          </button>
        </aside>
      )}

      <SnapshotsSheet
        open={historyOpen}
        script={open}
        onClose={() => setHistoryOpen(false)}
        onCompare={(id) => {
          setSnapshotId(id);
          setCompareId("");
          setHistoryOpen(false);
        }}
        onRestore={goBack}
      />
      <NoteSheet
        open={noting !== null}
        quote={noting?.quote ?? ""}
        onClose={() => setNoting(null)}
        onSave={(text) =>
          addRevisionNote({
            ideaId: idea.id,
            sceneId: scene.id,
            scriptId: noting?.lineId || noting?.quote ? open.id : null,
            lineId: noting?.lineId ?? null,
            quote: noting?.quote ?? "",
            text,
          })
        }
      />
    </div>
  );
}
