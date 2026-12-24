// File: WholeScriptPage.tsx
// The whole script (films) or manuscript (short stories): every scene's
// chosen draft, stitched together in telling order (the corkboard order).
// Each scene has a small label above it that opens it for writing, and a
// scene with no draft yet shows a link to start one.
//
// The export buttons save it as a file: Fountain or PDF for a film, PDF
// for a short story. On a phone they open the share sheet.

import { useState } from "react";
import { Link, useParams } from "react-router-dom";
import PremiseStrip from "../components/PremiseStrip.tsx";
import SceneNav from "../components/SceneNav.tsx";
import { useIdea } from "../data/ideas.ts";
import { useScenes } from "../data/scenes.ts";
import { useIdeaScripts, wordCount } from "../data/scripts.ts";
import { assemble, fileName, manuscriptPdf, screenplayPdf, shareOrDownload, toFountain } from "../lib/scriptExport.ts";
import NotFoundPage from "./NotFoundPage.tsx";

export default function WholeScriptPage() {
  const { ideaId } = useParams();
  const idea = useIdea(ideaId);
  const scenes = useScenes(ideaId);
  const scripts = useIdeaScripts(ideaId);
  const [busy, setBusy] = useState(false); // a PDF is being made

  if (idea === undefined || scenes === undefined || scripts === undefined) return null;
  if (idea === null) return <NotFoundPage />;

  const story = idea.format === "short_story";
  const pieces = assemble(scenes, scripts);
  const written = pieces.filter((piece) =>
    story ? piece.script?.prose.trim() : piece.script?.lines.some((line) => line.text.trim()),
  ).length;
  const words = pieces.reduce((sum, piece) => sum + wordCount(piece.script?.prose ?? ""), 0);
  const writeLink = (sceneId: string) => `/ideas/${idea.id}/scenes/s/${sceneId}?tab=write`;

  // Make a file and hand it over; PDFs take a moment the first time.
  async function save(kind: "fountain" | "screenplay" | "manuscript") {
    if (!idea) return;
    setBusy(true);
    try {
      if (kind === "fountain") {
        const text = toFountain(idea.title, pieces);
        await shareOrDownload(new Blob([text], { type: "text/plain" }), fileName(idea.title, "fountain"));
      } else {
        const blob =
          kind === "screenplay"
            ? await screenplayPdf(idea.title, pieces)
            : await manuscriptPdf(idea.title, pieces, words);
        await shareOrDownload(blob, fileName(idea.title, "pdf"));
      }
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="page">
      <PremiseStrip idea={idea} />
      <h1 className="page-title on-paper">Scenes</h1>
      <SceneNav ideaId={idea.id} story={idea.format === "short_story"} />

      {scenes.length === 0 ? (
        <div className="card">
          <p>
            Your {story ? "manuscript" : "script"} is built from your scenes, in corkboard order.{" "}
            <Link to={`/ideas/${idea.id}/scenes`}>Add a scene</Link> to start.
          </p>
        </div>
      ) : (
        <>
          {/* Progress and export */}
          <div className="card whole-bar">
            <p className="small muted">
              {written} of {scenes.length} {scenes.length === 1 ? "scene" : "scenes"} written
              {story ? ` · ${words.toLocaleString()} ${words === 1 ? "word" : "words"}` : ""}
            </p>
            <div className="button-row">
              {story ? (
                <button
                  type="button"
                  className="button button-primary"
                  disabled={busy}
                  onClick={() => save("manuscript")}
                >
                  {busy ? "Making the PDF…" : "Manuscript PDF"}
                </button>
              ) : (
                <>
                  <button
                    type="button"
                    className="button button-primary"
                    disabled={busy}
                    onClick={() => save("screenplay")}
                  >
                    {busy ? "Making the PDF…" : "Screenplay PDF"}
                  </button>
                  <button type="button" className="button" disabled={busy} onClick={() => save("fountain")}>
                    Fountain file
                  </button>
                </>
              )}
            </div>
            {!story ? (
              <p className="small muted">
                A Fountain file opens in screenwriting apps such as Final Draft, Highland and WriterSolo.
              </p>
            ) : null}
          </div>

          {/* The pages themselves */}
          <div className={story ? "whole-page prose-whole" : "whole-page script-page"}>
            {pieces.map(({ scene, script }, n) => (
              <div key={scene.id} className="whole-scene">
                <Link to={writeLink(scene.id)} className="whole-label small">
                  {n + 1}. {scene.title || "Untitled scene"}
                  {script ? ` · ${script.title}` : ""}
                </Link>
                {story ? (
                  script?.prose.trim() ? (
                    script.prose
                      .split(/\n+/)
                      .filter((paragraph) => paragraph.trim())
                      .map((paragraph, i) => <p key={i}>{paragraph}</p>)
                  ) : (
                    <p className="muted small">
                      Not written yet. <Link to={writeLink(scene.id)}>Write it</Link>
                    </p>
                  )
                ) : script?.lines.some((line) => line.text.trim()) ? (
                  script.lines
                    .filter((line) => line.text.trim())
                    .map((line) => (
                      <div key={line.id} className={`sl sl-${line.type}`}>
                        <div className="sl-text">
                          {line.type === "parenthetical" && !line.text.startsWith("(") ? `(${line.text})` : line.text}
                        </div>
                      </div>
                    ))
                ) : (
                  <p className="muted small">
                    Not written yet. <Link to={writeLink(scene.id)}>Write it</Link>
                  </p>
                )}
              </div>
            ))}
          </div>
        </>
      )}
    </section>
  );
}
