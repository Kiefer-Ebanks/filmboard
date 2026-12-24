// File: MoodBoardPage.tsx
// An idea's mood board: a free canvas for the look and feel of the story
// (photos, colours, words, scraps), separate from any one scene.
//
// The canvas itself (components/MoodBoardCanvas.tsx) is loaded only when
// this page opens, with React's lazy(), because the drawing library is big.
// On a phone it's reached from the idea's Overview; on desktop it's also in
// the sidebar.

import { lazy, Suspense } from "react";
import { useParams } from "react-router-dom";
import { useIdea } from "../data/ideas.ts";
import { useMoodBoard, useMoodBoardPictures } from "../data/moodboards.ts";
import NotFoundPage from "./NotFoundPage.tsx";

const MoodBoardCanvas = lazy(() => import("../components/MoodBoardCanvas.tsx"));

export default function MoodBoardPage() {
  const { ideaId } = useParams();
  const idea = useIdea(ideaId);
  const board = useMoodBoard(ideaId);
  const pictures = useMoodBoardPictures(ideaId);

  if (idea === undefined || board === undefined || pictures === undefined) return null; // still loading
  if (idea === null) return <NotFoundPage />;

  return (
    <section className="page page-canvas">
      <div className="page-head">
        <h1 className="page-title on-paper">Mood board</h1>
        <p className="muted on-paper moodboard-tip">Paste or drop pictures, add words and arrows.</p>
      </div>
      <Suspense fallback={<div className="card moodboard-canvas moodboard-loading">Opening the mood board…</div>}>
        {/* key: a fresh canvas for each idea, so boards never mix */}
        <MoodBoardCanvas key={idea.id} ideaId={idea.id} board={board} pictures={pictures} />
      </Suspense>
    </section>
  );
}
