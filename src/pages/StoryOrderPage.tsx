// File: StoryOrderPage.tsx
// Story order against telling order. Scenes run down the page in telling
// order (the order the audience sees them). Beside each one, a strip shows
// the whole timeline in story order, with a dot for each event the scene
// shows. Read down the dots: where they jump backwards, the scene is a
// FLASHBACK, and it gets a label saying so.
//
// It's how you check a structure with flashbacks, cold opens and reveals
// at a glance: the timeline says when things happen, the scenes say when
// the audience finds out.

import { Link, useParams } from "react-router-dom";
import PremiseStrip from "../components/PremiseStrip.tsx";
import SceneNav from "../components/SceneNav.tsx";
import { useEvents } from "../data/events.ts";
import { useIdea } from "../data/ideas.ts";
import { storyVsTelling, useScenes, useThreads } from "../data/scenes.ts";
import NotFoundPage from "./NotFoundPage.tsx";

const ACCENT = "#5b5bd6";

export default function StoryOrderPage() {
  const { ideaId } = useParams();
  const idea = useIdea(ideaId);
  const scenes = useScenes(ideaId);
  const events = useEvents(ideaId);
  const threads = useThreads(ideaId);

  if (idea === undefined || scenes === undefined || events === undefined || threads === undefined) return null;
  if (idea === null) return <NotFoundPage />;

  const rows = storyVsTelling(scenes, events);
  const linked = rows.filter((row) => row.eventIndexes.length > 0).length;
  // Where event number i sits along a strip, as a percentage (with room at the ends).
  const at = (i: number) => (events.length <= 1 ? 50 : 4 + (i / (events.length - 1)) * 92);

  return (
    <section className="page">
      <PremiseStrip idea={idea} />
      <h1 className="page-title on-paper">Scenes</h1>
      <SceneNav ideaId={idea.id} story={idea.format === "short_story"} />

      {scenes.length === 0 || events.length === 0 ? (
        <div className="card">
          <p>
            This view lines up your scenes (the order the audience sees things) with your{" "}
            <Link to={`/ideas/${idea.id}/timeline`}>timeline</Link> (the order things happen). Add scenes and events,
            then pick the events each scene shows.
          </p>
        </div>
      ) : (
        <>
          <p className="muted on-paper small">
            Scenes run down in telling order. Each strip is the whole timeline, first event on the left; a dot marks the
            events that scene shows.{" "}
            {linked < scenes.length
              ? `${scenes.length - linked} ${scenes.length - linked === 1 ? "scene has" : "scenes have"} no events linked yet.`
              : ""}
          </p>
          <ol className="order-list card">
            {/* The story-order key along the top: the first and last events */}
            <li className="order-row order-key" aria-hidden="true">
              <span />
              <span className="order-ends small muted">
                <span>{events[0].title}</span>
                <span>{events.length > 1 ? events.at(-1)!.title : ""}</span>
              </span>
            </li>
            {rows.map(({ scene, eventIndexes, flashback }, number) => {
              const thread = threads.find((t) => scene.threadIds.includes(t.id));
              const color = thread?.color ?? ACCENT;
              return (
                <li key={scene.id} className="order-row">
                  <Link to={`/ideas/${idea.id}/scenes/s/${scene.id}`} className="order-scene">
                    <span className="scene-number">{number + 1}</span>
                    <span>
                      <strong>{scene.title || "Untitled scene"}</strong>
                      {flashback ? <span className="order-flashback">Flashback</span> : null}
                    </span>
                  </Link>
                  <span
                    className="order-strip"
                    role="img"
                    aria-label={
                      eventIndexes.length
                        ? `Shows: ${eventIndexes.map((i) => events[i].title).join(", ")}`
                        : "No events linked"
                    }
                  >
                    <span className="order-line" />
                    {events.map((event, i) => (
                      <span key={event.id} className="order-tick" style={{ left: `${at(i)}%` }} title={event.title} />
                    ))}
                    {eventIndexes.map((i) => (
                      <span
                        key={i}
                        className="order-dot"
                        style={{ left: `${at(i)}%`, background: color }}
                        title={events[i].title}
                      />
                    ))}
                    {eventIndexes.length ? (
                      <span className="order-names small muted">
                        {eventIndexes.map((i) => events[i].title).join(" · ")}
                      </span>
                    ) : (
                      <span className="order-names small muted">No events linked</span>
                    )}
                  </span>
                </li>
              );
            })}
          </ol>
        </>
      )}
    </section>
  );
}
