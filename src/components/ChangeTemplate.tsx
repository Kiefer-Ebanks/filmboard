// File: ChangeTemplate.tsx
// The "Change template" sheet on the roadmap. Two steps:
//   1. pick the new template;
//   2. see exactly what will happen to your beats, then confirm.
// The rules for what's kept live in data/changeTemplate.ts.

import { useLiveQuery } from "dexie-react-hooks";
import { useState } from "react";
import { applyTemplateChange, beatIdsWithNotes, guessTemplateId, KEPT_ACT, planTemplateChange } from "../data/changeTemplate.ts";
import type { Beat, Idea } from "../data/db.ts";
import { ROADMAP_TEMPLATES, type RoadmapTemplate } from "../data/templates.ts";

// "1 beat" / "3 beats"
function beatsWord(count: number) {
  return `${count} beat${count === 1 ? "" : "s"}`;
}

// Picks the verb form that agrees with the count: verb(1, "moves", "move") -> "moves".
function verb(count: number, one: string, many: string) {
  return count === 1 ? one : many;
}

export default function ChangeTemplate({ idea, beats, onDone }: { idea: Idea; beats: Beat[]; onDone: () => void }) {
  const ideaId = idea.id;
  // The template in use: saved on the idea, or guessed from the beat names for
  // roadmaps made before ideas remembered it.
  const currentId = idea.templateId || guessTemplateId(beats, ROADMAP_TEMPLATES);
  const [picked, setPicked] = useState<RoadmapTemplate | null>(null);
  const [busy, setBusy] = useState(false);
  // Which beats have notes filed to them (those count as worked on).
  const noted = useLiveQuery(() => beatIdsWithNotes(ideaId), [ideaId]);

  if (noted === undefined) return null; // still loading

  // ---- Step 1: choose a template ----
  if (!picked) {
    return (
      <div className="stack">
        <p className="muted">Nothing you've written is lost. You'll see what changes before anything happens.</p>
        <div className="choice-list">
          {ROADMAP_TEMPLATES.map((template) => (
            <button
              key={template.id}
              type="button"
              // The template in use gets a purple outline and a "Current" label.
              className={template.id === currentId ? "template-card current" : "template-card"}
              aria-current={template.id === currentId ? "true" : undefined}
              onClick={() => setPicked(template)}
            >
              <strong>
                {template.name}
                {template.id === currentId ? <span className="chip current-chip">Current</span> : null}
              </strong>
              <span className="muted">{template.description}</span>
            </button>
          ))}
        </div>
      </div>
    );
  }

  // ---- Step 2: preview and confirm ----
  const plan = planTemplateChange(beats, noted, picked);
  const moved = plan.slots.filter((slot) => slot.reuse).length;
  const added = plan.slots.length - moved;

  async function confirm() {
    setBusy(true);
    await applyTemplateChange(ideaId, plan);
    onDone();
  }

  return (
    <div className="stack">
      <p>
        Switch to <strong>{picked.name}</strong>?
      </p>
      <ul className="plan-list">
        {moved > 0 ? (
          <li>
            {beatsWord(moved)} with a matching name {verb(moved, "moves", "move")} into the new shape, with your
            writing.
          </li>
        ) : null}
        {plan.kept.length > 0 ? (
          <li>
            {beatsWord(plan.kept.length)} you've worked on {verb(plan.kept.length, "is", "are")} kept in a new act, "
            {KEPT_ACT}": {plan.kept.map((beat) => beat.title || "Untitled").join(", ")}.
          </li>
        ) : null}
        {plan.removed.length > 0 ? (
          <li>
            {beatsWord(plan.removed.length)} you haven't touched {verb(plan.removed.length, "is", "are")} replaced.
          </li>
        ) : null}
        {added > 0 ? (
          <li>
            {beatsWord(added)} {verb(added, "is", "are")} added from {picked.name}.
          </li>
        ) : null}
      </ul>
      <button type="button" className="button button-primary" onClick={confirm} disabled={busy}>
        Switch template
      </button>
      <button type="button" className="button" onClick={() => setPicked(null)} disabled={busy}>
        Back
      </button>
    </div>
  );
}
