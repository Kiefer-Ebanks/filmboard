// File: SceneWriting.tsx
// The writing tab of a scene: its drafts, and the editor for the one you're
// on. Films get the screenplay editor (ScriptEditor.tsx); short stories get a
// plain page for prose, with a word count.
//
// A scene can have several drafts side by side ("Draft 1", "Shorter
// version"...). The one marked "Counts" is the one the whole script and the
// exports use; the others are kept for comparing. On desktop, the scene's
// summary, cast and reference pictures sit beside the page.

import { useState } from "react";
import type { Character, Idea, Scene, ScenePicture } from "../data/db.ts";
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
import Portrait from "./Portrait.tsx";
import ScriptEditor from "./ScriptEditor.tsx";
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
  if (!scripts) return null;

  const prose = idea.format === "short_story";
  const counts = chosenScript(scene, scripts);
  const open = scripts.find((script) => script.id === openId) ?? counts;
  const inScene = cast.filter((c) => scene.characterIds.includes(c.id));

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
    <div className="writing">
      <div className="writing-main stack">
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
          <div className="prose-page">
            <TextField
              key={open.id}
              label={open.title}
              multiline
              rows={18}
              value={open.prose}
              placeholder="Write the scene…"
              onSave={(text) => updateScript(open.id, { prose: text })}
            />
            <span className="muted small">{wordCount(open.prose)} words</span>
          </div>
        ) : (
          // key: a fresh editor for each draft, so lines never mix between them
          <ScriptEditor key={open.id} script={open} scene={scene} cast={cast} />
        )}

        <details className="draft-settings">
          <summary>Draft settings</summary>
          <div className="stack">
            <TextField
              key={open.id}
              label="Draft name"
              value={open.title}
              onSave={(title) => updateScript(open.id, { title })}
            />
            <button
              type="button"
              className="button button-danger"
              onClick={async () => {
                await deleteScript(open.id);
                if (scene.scriptId === open.id) await updateScene(scene.id, { scriptId: null });
                setOpenId(null);
              }}
            >
              Delete this draft
            </button>
          </div>
        </details>
      </div>

      {/* Beside the page on desktop (below it on a phone): the scene at a glance */}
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
      </aside>
    </div>
  );
}
