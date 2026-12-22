// File: NewIdeaPage.tsx
// A short form to start an idea: title (required), format and logline.
// Saving writes to the on-device database, so it works offline too.

import { useState, type FormEvent } from "react";
import { useNavigate } from "react-router-dom";
import type { IdeaFormat } from "../data/db.ts";
import { createIdea, FORMAT_LABELS } from "../data/ideas.ts";

export default function NewIdeaPage() {
  const navigate = useNavigate();
  // Each form field is kept in React state while you type.
  const [title, setTitle] = useState("");
  const [format, setFormat] = useState<IdeaFormat>("short_film");
  const [logline, setLogline] = useState("");

  async function handleSubmit(event: FormEvent) {
    event.preventDefault(); // stop the browser's default full-page form submit
    if (!title.trim()) return;
    const idea = await createIdea({ title, format, logline });
    // replace: true so the back button skips this form and returns to the list
    navigate(`/ideas/${idea.id}`, { replace: true });
  }

  return (
    <section className="page">
      <h1 className="page-title on-paper">New idea</h1>
      <form className="card stack" onSubmit={handleSubmit}>
        <label className="field">
          <span>Title</span>
          <input className="input" value={title} onChange={(e) => setTitle(e.target.value)} autoFocus required />
        </label>

        <fieldset className="field">
          <legend>Format</legend>
          <div className="segmented">
            {/* One radio button per format, styled as a row of pills */}
            {(Object.keys(FORMAT_LABELS) as IdeaFormat[]).map((value) => (
              <label key={value} className={format === value ? "segment selected" : "segment"}>
                <input
                  type="radio"
                  name="format"
                  value={value}
                  checked={format === value}
                  onChange={() => setFormat(value)}
                  className="visually-hidden"
                />
                {FORMAT_LABELS[value]}
              </label>
            ))}
          </div>
        </fieldset>

        <label className="field">
          <span>Logline (optional)</span>
          <textarea
            className="input textarea"
            rows={3}
            value={logline}
            onChange={(e) => setLogline(e.target.value)}
            placeholder="One sentence: who wants what, and what stands in the way."
          />
        </label>

        <button type="submit" className="button button-primary" disabled={!title.trim()}>
          Create idea
        </button>
      </form>
    </section>
  );
}
