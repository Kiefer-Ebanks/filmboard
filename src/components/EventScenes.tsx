// File: EventScenes.tsx
// The parts of an event's editor that tie it to scenes (phase 4):
//   - thread chips, to tag the event with subplots;
//   - the scenes that show this event, each a link;
//   - "Make a scene from this event", which starts a scene with the event's
//     title, summary and characters, and opens it.
// Used by the story timeline's event sheet and the arc timeline's.

import { Link, useNavigate } from "react-router-dom";
import type { StoryEvent } from "../data/db.ts";
import { sceneFromEvent, toggleEventThread, useScenes, useThreads } from "../data/scenes.ts";

export default function EventScenes({ event }: { event: StoryEvent }) {
  const threads = useThreads(event.ideaId);
  const scenes = useScenes(event.ideaId);
  const navigate = useNavigate();
  if (!threads || !scenes) return null;

  const showing = scenes.filter((scene) => scene.eventIds.includes(event.id));
  const mine = event.threadIds ?? [];

  return (
    <div className="stack">
      {threads.length > 0 ? (
        <fieldset className="field">
          <legend>Threads</legend>
          <div className="cast-chips">
            {threads.map((thread) => {
              const on = mine.includes(thread.id);
              return (
                <button
                  key={thread.id}
                  type="button"
                  className={`cast-chip ${on ? "selected" : ""}`}
                  style={on ? { borderColor: thread.color } : undefined}
                  aria-pressed={on}
                  onClick={() => toggleEventThread(event.id, thread.id)}
                >
                  <span className="thread-dot" style={{ background: thread.color }} />
                  {thread.name}
                </button>
              );
            })}
          </div>
        </fieldset>
      ) : null}

      <span className="rel-label">Scenes</span>
      {showing.length > 0 ? (
        <ul className="rel-shared">
          {showing.map((scene) => (
            <li key={scene.id}>
              <Link to={`/ideas/${event.ideaId}/scenes/s/${scene.id}`}>{scene.title || "Untitled scene"}</Link>
            </li>
          ))}
        </ul>
      ) : (
        <p className="muted small">No scene shows this event yet.</p>
      )}
      <button
        type="button"
        className="button"
        onClick={async () => {
          const scene = await sceneFromEvent(event);
          navigate(`/ideas/${event.ideaId}/scenes/s/${scene.id}`);
        }}
      >
        Make a scene from this event
      </button>
    </div>
  );
}
