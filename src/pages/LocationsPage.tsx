// File: LocationsPage.tsx
// The places an idea's scenes happen. Each location is inside (INT),
// outside (EXT) or both, which gives scenes their heading
// ("EXT. BEACH - DAY"), and can have a reference photo and notes.
// Later phases use this list for where you need to shoot.

import { useState, type FormEvent } from "react";
import { Link, useParams } from "react-router-dom";
import PremiseStrip from "../components/PremiseStrip.tsx";
import SceneNav from "../components/SceneNav.tsx";
import TextField from "../components/TextField.tsx";
import type { LocationSetting } from "../data/db.ts";
import { useIdea } from "../data/ideas.ts";
import { createLocation, deleteLocation, updateLocation, useLocations, useScenes } from "../data/scenes.ts";
import { shrunkPhoto } from "../lib/images.ts";
import NotFoundPage from "./NotFoundPage.tsx";

const SETTINGS: { setting: LocationSetting; label: string }[] = [
  { setting: "INT", label: "INT (inside)" },
  { setting: "EXT", label: "EXT (outside)" },
  { setting: "INT/EXT", label: "Both" },
];

export default function LocationsPage() {
  const { ideaId } = useParams();
  const idea = useIdea(ideaId);
  const locations = useLocations(ideaId);
  const scenes = useScenes(ideaId);
  const [name, setName] = useState("");

  if (idea === undefined || locations === undefined || scenes === undefined) return null;
  if (idea === null) return <NotFoundPage />;

  async function add(e: FormEvent) {
    e.preventDefault();
    if (!name.trim()) return;
    await createLocation(idea!.id, name);
    setName("");
  }

  return (
    <section className="page">
      <PremiseStrip idea={idea} />
      <h1 className="page-title on-paper">Scenes</h1>
      <SceneNav ideaId={idea.id} story={idea.format === "short_story"} />

      {locations.length === 0 ? (
        <div className="card">
          <p>Where does your story happen? Add places below, then pick one on each scene.</p>
        </div>
      ) : null}

      {locations.map((place) => {
        const here = scenes.filter((scene) => scene.locationId === place.id);
        return (
          <div key={place.id} className="card stack location-card">
            <div className="location-top">
              {place.photo ? <img className="location-photo" src={place.photo} alt="" /> : null}
              <div className="stack location-fields">
                <TextField
                  label="Name"
                  value={place.name}
                  onSave={(value) => updateLocation(place.id, { name: value })}
                />
                <div className="segmented wrap" role="group" aria-label="Inside or outside">
                  {SETTINGS.map(({ setting, label }) => (
                    <button
                      key={setting}
                      type="button"
                      className={place.setting === setting ? "segment selected" : "segment"}
                      aria-pressed={place.setting === setting}
                      onClick={() => updateLocation(place.id, { setting })}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              </div>
            </div>
            <TextField
              label="Notes"
              multiline
              value={place.description}
              placeholder="What it's like: light, sound, what's there"
              onSave={(description) => updateLocation(place.id, { description })}
            />
            <span className="muted small">
              {here.length === 0
                ? "No scenes here yet."
                : `Scenes here: ${here.map((scene) => scene.title || "Untitled").join(", ")}`}
            </span>
            <div className="button-row">
              <label className="button">
                {place.photo ? "Change photo" : "Add a photo"}
                <input
                  type="file"
                  accept="image/*"
                  hidden
                  onChange={async (e) => {
                    const file = e.target.files?.[0];
                    e.target.value = "";
                    if (file) await updateLocation(place.id, { photo: await shrunkPhoto(file, 960) });
                  }}
                />
              </label>
              {place.photo ? (
                <button type="button" className="button" onClick={() => updateLocation(place.id, { photo: "" })}>
                  Remove photo
                </button>
              ) : null}
              <button type="button" className="button button-danger" onClick={() => deleteLocation(place.id)}>
                Delete
              </button>
            </div>
          </div>
        );
      })}

      <form className="card stack" onSubmit={add}>
        <label className="field">
          <span>Add a location</span>
          <input
            className="input"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="e.g. Lifeguard tower"
          />
        </label>
        <button type="submit" className="button button-primary" disabled={!name.trim()}>
          Add location
        </button>
      </form>
      <p className="muted on-paper small">
        Pick a scene's location on the scene itself, from the <Link to={`/ideas/${idea.id}/scenes`}>corkboard</Link>.
      </p>
    </section>
  );
}
