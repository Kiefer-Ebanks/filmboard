// File: IdeaOverviewPage.tsx
// The first screen inside an idea. Phase 1 adds the premise (theme, genre,
// central question) and the roadmap preview; for now it shows the header card.

import { useParams } from "react-router-dom";
import { FORMAT_LABELS, useIdea } from "../data/ideas.ts";
import NotFoundPage from "./NotFoundPage.tsx";

export default function IdeaOverviewPage() {
  const { ideaId } = useParams(); // the :ideaId part of the URL
  const idea = useIdea(ideaId);

  if (idea === undefined) return null; // still loading
  if (idea === null) return <NotFoundPage />;

  return (
    <section className="page">
      <div className="card stack">
        <span className="chip" style={{ alignSelf: "flex-start" }}>
          {FORMAT_LABELS[idea.format]}
        </span>
        <h1 className="page-title">{idea.title}</h1>
        {idea.logline ? <p className="muted">{idea.logline}</p> : null}
      </div>
    </section>
  );
}
