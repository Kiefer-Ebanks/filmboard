// File: ScenePage.tsx
// One scene, with everything that ties it into the rest of the story:
//   - its heading (location, inside or outside, time of day) and status;
//   - what happens, and why it matters to the wider story;
//   - who's in it (tap chips from the cast);
//   - the roadmap beat it's filed under, and the timeline events it shows;
//   - the threads (subplots) it belongs to;
//   - reference pictures: sketches from the sketch pad, or photos.
// The "Script" tab (or "Draft", for a short story) is where the scene is
// written: see SceneWriting.tsx. Films also get a "Shots" tab, the scene's
// shot list with storyboard frames: see SceneShots.tsx. Which tab is open
// is kept in the address (?tab=write or ?tab=shots), so the back button
// and links work.
//
// Every field saves as you change it.

import { useState } from "react";
import { Link, useNavigate, useParams, useSearchParams } from "react-router-dom";
import Portrait from "../components/Portrait.tsx";
import PremiseStrip from "../components/PremiseStrip.tsx";
import SceneShots from "../components/SceneShots.tsx";
import SceneWriting from "../components/SceneWriting.tsx";
import Sheet from "../components/Sheet.tsx";
import SketchPad from "../components/SketchPad.tsx";
import TextField from "../components/TextField.tsx";
import { useBeats } from "../data/beats.ts";
import { useCharacters } from "../data/characters.ts";
import type { ScenePicture } from "../data/db.ts";
import { useEvents } from "../data/events.ts";
import { useIdea } from "../data/ideas.ts";
import {
  addScenePicture,
  createLocation,
  deleteScene,
  deleteScenePicture,
  SCENE_STATUSES,
  sceneHeading,
  TIMES_OF_DAY,
  toggleSceneLink,
  updateScene,
  updateScenePicture,
  useLocations,
  useScene,
  useScenePictures,
  useScenes,
  useThreads,
} from "../data/scenes.ts";
import { shrunkPhoto } from "../lib/images.ts";
import { createProp, useProps } from "../data/production.ts";
import NotFoundPage from "./NotFoundPage.tsx";

const SKETCH_SIZE = 640; // saved size of a scene sketch, in pixels

export default function ScenePage() {
  const { ideaId, sceneId } = useParams();
  const idea = useIdea(ideaId);
  const scene = useScene(sceneId);
  const cast = useCharacters(ideaId);
  const beats = useBeats(ideaId);
  const events = useEvents(ideaId);
  const locations = useLocations(ideaId);
  const threads = useThreads(ideaId);
  const pictures = useScenePictures(sceneId);
  const navigate = useNavigate();
  const [newPlace, setNewPlace] = useState<string | null>(null); // typing a new location's name
  const [sketching, setSketching] = useState<ScenePicture | "new" | null>(null);
  const [viewing, setViewing] = useState<string | null>(null); // picture shown large
  const [params, setParams] = useSearchParams();
  const scenes = useScenes(ideaId); // for this scene's number (shot numbers start with it)
  const props = useProps(ideaId);
  const [newProp, setNewProp] = useState("");
  // Which tab is open: details, writing, or (films) the shot list.
  const tab = params.get("tab") === "write" ? "write" : params.get("tab") === "shots" ? "shots" : "details";
  const writing = tab === "write";

  if (
    idea === undefined ||
    scene === undefined ||
    !cast ||
    !beats ||
    !events ||
    !locations ||
    !threads ||
    pictures === undefined ||
    !scenes ||
    !props
  ) {
    return null;
  }
  if (idea === null || scene === null || scene.ideaId !== idea.id) return <NotFoundPage />;

  const film = idea.format !== "short_story";
  const location = locations.find((l) => l.id === scene.locationId);
  const heading = sceneHeading(scene, location);
  const shown = pictures.find((p) => p.id === viewing);
  const back = `/ideas/${idea.id}/scenes`;

  // Beats grouped under their acts, for the beat picker.
  const acts: { act: string; beats: typeof beats }[] = [];
  for (const beat of beats) {
    const last = acts.at(-1);
    if (last && last.act === beat.act) last.beats.push(beat);
    else acts.push({ act: beat.act, beats: [beat] });
  }

  async function addPlace() {
    if (!newPlace?.trim()) return setNewPlace(null);
    const place = await createLocation(idea!.id, newPlace);
    await updateScene(scene!.id, { locationId: place.id });
    setNewPlace(null);
  }

  return (
    <section className="page">
      <PremiseStrip idea={idea} />
      <Link to={back} className="link-button back-link">
        ← All scenes
      </Link>

      {/* The tabs: the scene's details, writing it, and (films) its shots */}
      <div className="segmented scene-tabs" role="tablist">
        <button
          type="button"
          role="tab"
          aria-selected={tab === "details"}
          className={tab === "details" ? "segment selected" : "segment"}
          onClick={() => setParams({}, { replace: true })}
        >
          Details
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={writing}
          className={writing ? "segment selected" : "segment"}
          onClick={() => setParams({ tab: "write" }, { replace: true })}
        >
          {film ? "Script" : "Draft"}
        </button>
        {film ? (
          <button
            type="button"
            role="tab"
            aria-selected={tab === "shots"}
            className={tab === "shots" ? "segment selected" : "segment"}
            onClick={() => setParams({ tab: "shots" }, { replace: true })}
          >
            Shots
          </button>
        ) : null}
      </div>

      {writing ? (
        <SceneWriting idea={idea} scene={scene} heading={heading} cast={cast} pictures={pictures} />
      ) : tab === "shots" && film ? (
        <SceneShots
          scene={scene}
          sceneIndex={scenes.findIndex((s) => s.id === scene.id)}
          cast={cast.filter((c) => scene.characterIds.includes(c.id))}
        />
      ) : (
        <>
          <div className="card stack">
            {heading ? <p className="scene-heading big">{heading}</p> : null}
            <TextField label="Title" value={scene.title} onSave={(title) => updateScene(scene.id, { title })} />

            <fieldset className="field">
              <legend>Status</legend>
              <div className="segmented wrap">
                {SCENE_STATUSES.map(({ status, label }) => (
                  <button
                    key={status}
                    type="button"
                    className={scene.status === status ? "segment selected" : "segment"}
                    aria-pressed={scene.status === status}
                    onClick={() => updateScene(scene.id, { status })}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </fieldset>
          </div>

          {/* ---- Where and when: builds the scene heading ---- */}
          <div className="card stack">
            <h2 className="card-title">Where and when</h2>
            <label className="field">
              <span>Location</span>
              {newPlace === null ? (
                <select
                  className="input"
                  value={scene.locationId ?? ""}
                  onChange={(e) => {
                    if (e.target.value === "+new") setNewPlace("");
                    else updateScene(scene.id, { locationId: e.target.value || null });
                  }}
                >
                  <option value="">No location yet</option>
                  {locations.map((place) => (
                    <option key={place.id} value={place.id}>
                      {place.setting}. {place.name}
                    </option>
                  ))}
                  <option value="+new">+ New location…</option>
                </select>
              ) : (
                <span className="rel-pick">
                  <input
                    className="input"
                    autoFocus
                    value={newPlace}
                    placeholder="e.g. Lifeguard tower"
                    onChange={(e) => setNewPlace(e.target.value)}
                    onKeyDown={(e) => e.key === "Enter" && addPlace()}
                  />
                  <button type="button" className="button button-primary" onClick={addPlace}>
                    Add
                  </button>
                </span>
              )}
            </label>
            {location ? (
              <p className="muted small">
                {location.setting === "INT" ? "Inside" : location.setting === "EXT" ? "Outside" : "Inside and outside"}.
                Change it, or add a photo, under <Link to={`/ideas/${idea.id}/scenes/locations`}>Locations</Link>.
              </p>
            ) : null}
            <TextField
              label="Time of day"
              value={scene.timeOfDay}
              placeholder="DAY, NIGHT, CONTINUOUS…"
              suggestions={TIMES_OF_DAY}
              onSave={(timeOfDay) => updateScene(scene.id, { timeOfDay })}
            />
          </div>

          {/* ---- What happens ---- */}
          <div className="card stack">
            <TextField
              label="What happens"
              multiline
              rows={4}
              value={scene.summary}
              onSave={(summary) => updateScene(scene.id, { summary })}
            />
            <TextField
              label="Why it matters"
              multiline
              value={scene.whyItMatters}
              placeholder="How it moves the story or a character on"
              onSave={(whyItMatters) => updateScene(scene.id, { whyItMatters })}
            />
          </div>

          {/* ---- Who's in it ---- */}
          <div className="card stack">
            <h2 className="card-title">Who's in it</h2>
            {cast.length === 0 ? (
              <p className="muted small">
                Add characters in the <Link to={`/ideas/${idea.id}/cast`}>cast</Link> first.
              </p>
            ) : (
              <div className="cast-chips">
                {cast.map((character) => {
                  const on = scene.characterIds.includes(character.id);
                  return (
                    <button
                      key={character.id}
                      type="button"
                      className={`cast-chip ${on ? "selected" : ""}`}
                      style={on ? { borderColor: character.color } : undefined}
                      aria-pressed={on}
                      onClick={() => toggleSceneLink(scene.id, "characterIds", character.id)}
                    >
                      <Portrait character={character} size={22} />
                      {character.name}
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {/* ---- Props it needs (films, for the production breakdown) ---- */}
          {film ? (
            <div className="card stack">
              <h2 className="card-title">Props</h2>
              {props.length > 0 ? (
                <div className="cast-chips">
                  {props.map((prop) => {
                    const on = (scene.propIds ?? []).includes(prop.id);
                    return (
                      <button
                        key={prop.id}
                        type="button"
                        className={`cast-chip ${on ? "selected" : ""}`}
                        aria-pressed={on}
                        onClick={() => toggleSceneLink(scene.id, "propIds", prop.id)}
                      >
                        {prop.name}
                      </button>
                    );
                  })}
                </div>
              ) : (
                <p className="muted small">Things someone uses or that matter on screen: a whistle, a letter, a car.</p>
              )}
              <form
                className="button-row"
                onSubmit={async (e) => {
                  e.preventDefault();
                  if (!newProp.trim()) return;
                  const prop = await createProp(idea.id, newProp);
                  await toggleSceneLink(scene.id, "propIds", prop.id);
                  setNewProp("");
                }}
              >
                <input
                  className="input grow"
                  value={newProp}
                  placeholder="New prop"
                  aria-label="New prop"
                  onChange={(e) => setNewProp(e.target.value)}
                />
                <button type="submit" className="button" disabled={!newProp.trim()}>
                  Add
                </button>
              </form>
            </div>
          ) : null}

          {/* ---- Where it sits in the story ---- */}
          <div className="card stack">
            <h2 className="card-title">Where it sits in the story</h2>
            <label className="field">
              <span>Roadmap beat</span>
              <select
                className="input"
                value={scene.beatId ?? ""}
                onChange={(e) => updateScene(scene.id, { beatId: e.target.value || null })}
              >
                <option value="">Not filed under a beat</option>
                {acts.map((group) => (
                  <optgroup key={group.act} label={group.act}>
                    {group.beats.map((beat) => (
                      <option key={beat.id} value={beat.id}>
                        {beat.title}
                      </option>
                    ))}
                  </optgroup>
                ))}
              </select>
            </label>

            <span className="rel-label">Timeline events it shows</span>
            {events.length === 0 ? (
              <p className="muted small">
                Add events on the <Link to={`/ideas/${idea.id}/timeline`}>timeline</Link> to link them here.
              </p>
            ) : (
              <div className="cast-chips">
                {events.map((event) => {
                  const on = scene.eventIds.includes(event.id);
                  return (
                    <button
                      key={event.id}
                      type="button"
                      className={`cast-chip ${on ? "selected" : ""}`}
                      aria-pressed={on}
                      onClick={() => toggleSceneLink(scene.id, "eventIds", event.id)}
                    >
                      {event.storyTime ? <span className="tl-time">{event.storyTime}</span> : null}
                      {event.title}
                    </button>
                  );
                })}
              </div>
            )}

            <span className="rel-label">Threads</span>
            {threads.length === 0 ? (
              <p className="muted small">
                Add <Link to={`/ideas/${idea.id}/scenes/threads`}>threads</Link> (A-story, B-story…) to tag scenes with
                them.
              </p>
            ) : (
              <div className="cast-chips">
                {threads.map((thread) => {
                  const on = scene.threadIds.includes(thread.id);
                  return (
                    <button
                      key={thread.id}
                      type="button"
                      className={`cast-chip ${on ? "selected" : ""}`}
                      style={on ? { borderColor: thread.color } : undefined}
                      aria-pressed={on}
                      onClick={() => toggleSceneLink(scene.id, "threadIds", thread.id)}
                    >
                      <span className="thread-dot" style={{ background: thread.color }} />
                      {thread.name}
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {/* ---- Reference pictures ---- */}
          <div className="card stack">
            <h2 className="card-title">References</h2>
            {pictures.length > 0 ? (
              <ul className="picture-grid">
                {pictures.map((picture) => (
                  <li key={picture.id}>
                    <button type="button" className="picture-thumb" onClick={() => setViewing(picture.id)}>
                      <img src={picture.image} alt={picture.caption || "Reference picture"} />
                      {picture.caption ? <span className="small">{picture.caption}</span> : null}
                    </button>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="muted small">Sketch a frame, or add photos for the look of this scene.</p>
            )}
            <div className="button-row">
              <button type="button" className="button" onClick={() => setSketching("new")}>
                Draw a sketch
              </button>
              <label className="button">
                Add a photo
                <input
                  type="file"
                  accept="image/*"
                  hidden
                  onChange={async (e) => {
                    const file = e.target.files?.[0];
                    e.target.value = ""; // so picking the same photo again still works
                    if (file) await addScenePicture(idea.id, scene.id, await shrunkPhoto(file));
                  }}
                />
              </label>
            </div>
          </div>

          <button
            type="button"
            className="button button-danger"
            onClick={async () => {
              await deleteScene(scene.id);
              navigate(back);
            }}
          >
            Delete this scene
          </button>
        </>
      )}

      {/* Draw a new sketch, or keep drawing on one */}
      <Sheet open={sketching !== null} onClose={() => setSketching(null)} title="Sketch">
        {sketching !== null ? (
          <SketchPad
            initialStrokes={sketching === "new" ? [] : sketching.strokes}
            savedSize={SKETCH_SIZE}
            onSave={async (image, strokes) => {
              if (sketching === "new") {
                if (image) await addScenePicture(idea.id, scene.id, image, strokes);
              } else if (image) {
                await updateScenePicture(sketching.id, { image, strokes });
              } else {
                await deleteScenePicture(sketching.id); // drawn and then cleared
              }
              setSketching(null);
            }}
          />
        ) : null}
      </Sheet>

      {/* One picture, large, with its caption */}
      <Sheet open={shown !== undefined} onClose={() => setViewing(null)} title="Reference">
        {shown ? (
          <div className="stack">
            <img className="picture-large" src={shown.image} alt={shown.caption || "Reference picture"} />
            <TextField
              label="Caption"
              value={shown.caption}
              onSave={(caption) => updateScenePicture(shown.id, { caption })}
            />
            <div className="button-row">
              {shown.strokes.length > 0 ? (
                <button
                  type="button"
                  className="button"
                  onClick={() => {
                    setViewing(null);
                    setSketching(shown);
                  }}
                >
                  Keep drawing
                </button>
              ) : null}
              <button
                type="button"
                className="button button-danger"
                onClick={() => {
                  deleteScenePicture(shown.id);
                  setViewing(null);
                }}
              >
                Remove
              </button>
            </div>
          </div>
        ) : null}
      </Sheet>
    </section>
  );
}
