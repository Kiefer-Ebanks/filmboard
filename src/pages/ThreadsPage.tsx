// File: ThreadsPage.tsx
// Threads are subplots: the A-story, the B-story, the romance, the mystery.
// Tag scenes (on the scene) and timeline events (on the event) with them,
// then filter the corkboard by a thread to see whether it goes quiet for
// too long.

import { useState, type FormEvent } from "react";
import { useParams } from "react-router-dom";
import PremiseStrip from "../components/PremiseStrip.tsx";
import SceneNav from "../components/SceneNav.tsx";
import TextField from "../components/TextField.tsx";
import { CHARACTER_COLORS } from "../data/characters.ts";
import { useEvents } from "../data/events.ts";
import { useIdea } from "../data/ideas.ts";
import { createThread, deleteThread, updateThread, useScenes, useThreads } from "../data/scenes.ts";
import NotFoundPage from "./NotFoundPage.tsx";

export default function ThreadsPage() {
  const { ideaId } = useParams();
  const idea = useIdea(ideaId);
  const threads = useThreads(ideaId);
  const scenes = useScenes(ideaId);
  const events = useEvents(ideaId);
  const [name, setName] = useState("");

  if (idea === undefined || threads === undefined || scenes === undefined || events === undefined) return null;
  if (idea === null) return <NotFoundPage />;

  async function add(e: FormEvent) {
    e.preventDefault();
    if (!name.trim()) return;
    await createThread(idea!.id, name);
    setName("");
  }

  return (
    <section className="page">
      <PremiseStrip idea={idea} />
      <h1 className="page-title on-paper">Scenes</h1>
      <SceneNav ideaId={idea.id} story={idea.format === "short_story"} />

      {threads.length === 0 ? (
        <div className="card">
          <p>
            Threads are your subplots: the A-story, the B-story, a romance, a mystery. Add them here, then tag scenes
            and timeline events with them.
          </p>
        </div>
      ) : null}

      {threads.map((thread) => {
        const sceneCount = scenes.filter((scene) => scene.threadIds.includes(thread.id)).length;
        const eventCount = events.filter((event) => (event.threadIds ?? []).includes(thread.id)).length;
        return (
          <div key={thread.id} className="card stack thread-card" style={{ borderLeftColor: thread.color }}>
            <TextField label="Name" value={thread.name} onSave={(value) => updateThread(thread.id, { name: value })} />
            <div className="swatch-row" role="group" aria-label="Colour">
              {CHARACTER_COLORS.map((color) => (
                <button
                  key={color}
                  type="button"
                  className={`swatch ${thread.color === color ? "selected" : ""}`}
                  style={{ background: color }}
                  aria-label={`Colour ${color}`}
                  aria-pressed={thread.color === color}
                  onClick={() => updateThread(thread.id, { color })}
                />
              ))}
            </div>
            <span className="muted small">
              {sceneCount} {sceneCount === 1 ? "scene" : "scenes"} · {eventCount}{" "}
              {eventCount === 1 ? "event" : "events"}
            </span>
            <button type="button" className="button button-danger" onClick={() => deleteThread(thread.id)}>
              Delete thread
            </button>
          </div>
        );
      })}

      <form className="card stack" onSubmit={add}>
        <label className="field">
          <span>Add a thread</span>
          <input
            className="input"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="e.g. A-story, Romance, The mystery"
          />
        </label>
        <button type="submit" className="button button-primary" disabled={!name.trim()}>
          Add thread
        </button>
      </form>
    </section>
  );
}
