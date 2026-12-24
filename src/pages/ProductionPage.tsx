// File: ProductionPage.tsx
// The production pack (films): everything for the shoot in one place, as
// four views (kept in the address as ?view=..., so links and Back work):
//   Shot list  - every shot, scene by scene
//   Storyboard - the frames, in order
//   Breakdown  - what each scene needs, and which scenes each person,
//                place and prop is in
//   Props      - the list of props, to name, describe and remove
// Each of the first three can be saved as a PDF to take to the shoot.

import { useState, type ReactNode } from "react";
import { Link, useParams, useSearchParams } from "react-router-dom";
import PremiseStrip from "../components/PremiseStrip.tsx";
import TextField from "../components/TextField.tsx";
import { useCharacters } from "../data/characters.ts";
import { useIdea } from "../data/ideas.ts";
import {
  breakdownByScene,
  createProp,
  deleteProp,
  numberRuns,
  scenesFor,
  SHOT_SIZE_NAMES,
  shotName,
  updateProp,
  useIdeaShots,
  useProps,
} from "../data/production.ts";
import { sceneHeading, useLocations, useScenes } from "../data/scenes.ts";
import { breakdownPdf, shotListPdf, storyboardPdf, type ProductionData } from "../lib/productionExport.ts";
import { fileName, shareOrDownload } from "../lib/scriptExport.ts";
import NotFoundPage from "./NotFoundPage.tsx";

const VIEWS = [
  { view: "shots", label: "Shot list" },
  { view: "storyboard", label: "Storyboard" },
  { view: "breakdown", label: "Breakdown" },
  { view: "props", label: "Props" },
] as const;
type View = (typeof VIEWS)[number]["view"];

export default function ProductionPage() {
  const { ideaId } = useParams();
  const idea = useIdea(ideaId);
  const scenes = useScenes(ideaId);
  const shots = useIdeaShots(ideaId);
  const cast = useCharacters(ideaId);
  const locations = useLocations(ideaId);
  const props = useProps(ideaId);
  const [params, setParams] = useSearchParams();
  const [busy, setBusy] = useState(false); // a PDF is being made
  const [newProp, setNewProp] = useState("");

  if (!idea || !scenes || !shots || !cast || !locations || !props) {
    return idea === null ? <NotFoundPage /> : null;
  }

  const view: View = VIEWS.find((v) => v.view === params.get("view"))?.view ?? "shots";
  const data: ProductionData = { title: idea.title, scenes, shots, cast, locations, props };
  const rows = breakdownByScene(scenes, cast, locations, props, shots);
  const sceneShots = (sceneId: string) => shots.filter((shot) => shot.sceneId === sceneId);
  const shotsLink = (sceneId: string) => `/ideas/${idea.id}/scenes/s/${sceneId}?tab=shots`;
  const heading = (i: number) =>
    sceneHeading(
      scenes[i],
      locations.find((l) => l.id === scenes[i].locationId),
    );

  // Make a PDF and hand it over (share sheet on a phone, download on a computer).
  async function save(kind: "shots" | "storyboard" | "breakdown") {
    setBusy(true);
    try {
      const blob =
        kind === "shots"
          ? await shotListPdf(data)
          : kind === "storyboard"
            ? await storyboardPdf(data)
            : await breakdownPdf(data, rows);
      const what = kind === "shots" ? "Shot list" : kind === "storyboard" ? "Storyboard" : "Breakdown";
      await shareOrDownload(blob, fileName(`${idea!.title} - ${what}`, "pdf"));
    } finally {
      setBusy(false);
    }
  }

  const pdfButton = (kind: "shots" | "storyboard" | "breakdown") => (
    <button type="button" className="button" disabled={busy} onClick={() => save(kind)}>
      {busy ? "Making the PDF…" : "Save as PDF"}
    </button>
  );

  // A scene's heading row, used by the shot list and the storyboard.
  const sceneHead = (i: number, right?: ReactNode) => (
    <div className="page-head prod-scene-head">
      <Link to={shotsLink(scenes[i].id)} className="prod-scene-title">
        <span className="scene-number">{i + 1}</span> {scenes[i].title || "Untitled scene"}
        {heading(i) ? <span className="scene-heading"> {heading(i)}</span> : null}
      </Link>
      {right}
    </div>
  );

  return (
    <section className="page">
      <PremiseStrip idea={idea} />
      <h1 className="page-title on-paper">Production</h1>
      <nav className="segmented cast-nav" aria-label="Production views">
        {VIEWS.map((v) => (
          <button
            key={v.view}
            type="button"
            className={view === v.view ? "segment selected" : "segment"}
            onClick={() => setParams(v.view === "shots" ? {} : { view: v.view }, { replace: true })}
          >
            {v.label}
          </button>
        ))}
      </nav>

      {scenes.length === 0 ? (
        <div className="card">
          <p>
            The production pack is built from your <Link to={`/ideas/${idea.id}/scenes`}>scenes</Link>. Add some, then
            plan each one's shots on its Shots tab.
          </p>
        </div>
      ) : view === "shots" ? (
        // ---- Shot list ----
        <div className="stack">
          <div className="card whole-bar">
            <p className="small muted">
              {shots.length} {shots.length === 1 ? "shot" : "shots"} in{" "}
              {scenes.filter((s) => sceneShots(s.id).length).length} of {scenes.length} scenes ·{" "}
              {shots.filter((shot) => shot.done).length} filmed
            </p>
            <div className="button-row">{pdfButton("shots")}</div>
          </div>
          {scenes.map((scene, i) => {
            const list = sceneShots(scene.id);
            return (
              <div key={scene.id} className="card stack">
                {sceneHead(
                  i,
                  <Link to={shotsLink(scene.id)} className="button">
                    {list.length ? "Edit shots" : "Plan shots"}
                  </Link>,
                )}
                {list.length === 0 ? (
                  <p className="muted small">No shots yet.</p>
                ) : (
                  <ol className="prod-shots">
                    {list.map((shot, n) => (
                      <li key={shot.id} className={shot.done ? "prod-shot shot-done" : "prod-shot"}>
                        <span className="shot-number">{shotName(shot, i, n)}</span>
                        {shot.image ? (
                          <img className="prod-thumb" src={shot.image} alt="" />
                        ) : (
                          <span className="prod-thumb" />
                        )}
                        <span className="prod-shot-text">
                          <strong>
                            {[shot.size, shot.angle, shot.movement, shot.lens].filter(Boolean).join(" · ") || "-"}
                          </strong>
                          <span className="small">{shot.description}</span>
                          <span className="small muted">
                            {cast
                              .filter((c) => shot.characterIds.includes(c.id))
                              .map((c) => c.name)
                              .join(", ")}
                          </span>
                        </span>
                        {shot.done ? <span className="small prod-done">✓ Shot</span> : null}
                      </li>
                    ))}
                  </ol>
                )}
              </div>
            );
          })}
        </div>
      ) : view === "storyboard" ? (
        // ---- Storyboard ----
        <div className="stack">
          <div className="card whole-bar">
            <p className="small muted">
              {shots.filter((shot) => shot.image).length} of {shots.length} shots have a frame. Tap a frame to work on
              its scene's shots.
            </p>
            <div className="button-row">{pdfButton("storyboard")}</div>
          </div>
          {scenes.map((scene, i) =>
            sceneShots(scene.id).length === 0 ? null : (
              <div key={scene.id} className="card stack">
                {sceneHead(i)}
                <div className="board-grid">
                  {sceneShots(scene.id).map((shot, n) => (
                    <Link key={shot.id} to={shotsLink(scene.id)} className="board-cell">
                      <span className="shot-frame">
                        {shot.image ? (
                          <img src={shot.image} alt="" />
                        ) : (
                          <span className="muted small">No frame yet</span>
                        )}
                      </span>
                      <span className="small">
                        <strong>{shotName(shot, i, n)}</strong> {SHOT_SIZE_NAMES[shot.size] ?? shot.size}
                      </span>
                      {shot.description ? <span className="small muted">{shot.description}</span> : null}
                    </Link>
                  ))}
                </div>
              </div>
            ),
          )}
          {shots.length === 0 ? (
            <p className="muted on-paper">No shots yet. Open a scene's Shots tab to add some.</p>
          ) : null}
        </div>
      ) : view === "breakdown" ? (
        // ---- Breakdown ----
        <div className="stack">
          <div className="card whole-bar">
            <p className="small muted">What each scene needs, and which scenes each person, place and prop is in.</p>
            <div className="button-row">{pdfButton("breakdown")}</div>
          </div>
          <div className="card">
            <h2 className="card-title">By scene</h2>
            <ol className="breakdown-list">
              {rows.map((row) => (
                <li key={row.scene.id} className="breakdown-row">
                  {sceneHead(row.number - 1)}
                  <dl className="breakdown-facts small">
                    <dt>Cast</dt>
                    <dd>{row.cast.map((c) => c.name).join(", ") || "-"}</dd>
                    <dt>Props</dt>
                    <dd>{row.props.map((p) => p.name).join(", ") || "-"}</dd>
                    <dt>Shots</dt>
                    <dd>{row.shots}</dd>
                  </dl>
                </li>
              ))}
            </ol>
          </div>
          <div className="breakdown-columns">
            <ByScene
              title="Cast"
              items={scenesFor(cast, scenes, (s, c) => s.characterIds.includes(c.id)).map((r) => ({
                id: r.thing.id,
                name: r.thing.name,
                numbers: r.numbers,
              }))}
            />
            <ByScene
              title="Locations"
              items={scenesFor(locations, scenes, (s, l) => s.locationId === l.id).map((r) => ({
                id: r.thing.id,
                name: `${r.thing.setting}. ${r.thing.name}`,
                numbers: r.numbers,
              }))}
            />
            <ByScene
              title="Props"
              items={scenesFor(props, scenes, (s, p) => (s.propIds ?? []).includes(p.id)).map((r) => ({
                id: r.thing.id,
                name: r.thing.name,
                numbers: r.numbers,
              }))}
            />
          </div>
        </div>
      ) : (
        // ---- Props ----
        <div className="card stack">
          <p className="small muted">
            Things someone uses or that matter on screen. Pick which scenes need each one on the scene's Details tab.
          </p>
          <form
            className="button-row"
            onSubmit={async (e) => {
              e.preventDefault();
              if (!newProp.trim()) return;
              await createProp(idea.id, newProp);
              setNewProp("");
            }}
          >
            <input
              className="input grow"
              value={newProp}
              placeholder="New prop, e.g. Lifeguard whistle"
              aria-label="New prop"
              onChange={(e) => setNewProp(e.target.value)}
            />
            <button type="submit" className="button button-primary" disabled={!newProp.trim()}>
              Add
            </button>
          </form>
          {props.length === 0 ? <p className="muted small">No props yet.</p> : null}
          {scenesFor(props, scenes, (s, p) => (s.propIds ?? []).includes(p.id)).map(({ thing: prop, numbers }) => (
            <div key={prop.id} className="prop-row">
              <div className="prop-fields">
                <TextField label="Name" value={prop.name} onSave={(name) => updateProp(prop.id, { name })} />
                <TextField
                  label="Notes"
                  value={prop.notes}
                  placeholder="Where it comes from, what it looks like"
                  onSave={(notes) => updateProp(prop.id, { notes })}
                />
              </div>
              <div className="prop-side small">
                <span className="muted">
                  {numbers.length
                    ? `${numbers.length === 1 ? "Scene" : "Scenes"} ${numberRuns(numbers)}`
                    : "In no scenes yet"}
                </span>
                <button type="button" className="link-button shot-delete" onClick={() => deleteProp(prop.id)}>
                  Delete
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}

// One "which scenes is it in" list for the breakdown.
function ByScene({ title, items }: { title: string; items: { id: string; name: string; numbers: number[] }[] }) {
  return (
    <div className="card stack">
      <h2 className="card-title">{title}</h2>
      {items.length === 0 ? <p className="muted small">None yet.</p> : null}
      <ul className="byscene-list">
        {items.map((item) => (
          <li key={item.id}>
            <span>{item.name}</span>
            <span className="muted small">{item.numbers.length ? numberRuns(item.numbers) : "no scenes"}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}
