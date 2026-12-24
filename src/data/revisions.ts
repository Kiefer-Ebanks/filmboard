// File: revisions.ts
// The revision tools (phase 6):
//   - Snapshots: a saved copy of a draft, taken before a big rewrite. You
//     can compare the draft with it, or roll the draft back to it.
//   - Revision notes: notes to yourself about what to fix ("punch this
//     up"), on the idea, a scene, or one line of a draft.
//   - compareLines: what changed between two versions, line by line.

import { useLiveQuery } from "dexie-react-hooks";
import { db, type RevisionNote, type Scene, type Script, type ScriptLine, type Snapshot } from "./db.ts";
import { deleteRecord, newId, now, saveRecord, updateRecord } from "./records.ts";
import { createScript, updateScript } from "./scripts.ts";

const live = <T extends { deleted: 0 | 1 }>(records: T[]) => records.filter((record) => record.deleted === 0);

// ---------------------------------------------------------------------------
// Snapshots
// ---------------------------------------------------------------------------

// React hook: a draft's snapshots, newest first.
export function useSnapshots(scriptId: string | undefined): Snapshot[] | undefined {
  return useLiveQuery(
    async () =>
      scriptId
        ? live(await db.snapshots.where("scriptId").equals(scriptId).toArray()).sort((a, b) =>
            b.createdAt.localeCompare(a.createdAt),
          )
        : [],
    [scriptId],
  );
}

// Save a copy of a draft as it is right now.
export function takeSnapshot(script: Script, name: string): Promise<Snapshot> {
  const time = now();
  return saveRecord<Snapshot>("snapshots", {
    id: newId(),
    createdAt: time,
    updatedAt: time,
    deleted: 0,
    ideaId: script.ideaId,
    sceneId: script.sceneId,
    scriptId: script.id,
    name: name.trim() || "Snapshot",
    lines: script.lines,
    prose: script.prose,
  });
}

// Put a draft back the way it was in a snapshot. What the draft says now is
// snapshotted first, so going back can itself be undone. If the draft has
// since been deleted, the snapshot comes back as a new draft.
export async function restoreSnapshot(snapshot: Snapshot, scene: Scene): Promise<string> {
  const script = await db.scripts.get(snapshot.scriptId);
  // Lines get fresh ids, so notes pinned to lines of the newer version don't
  // jump onto different words.
  const lines: ScriptLine[] = snapshot.lines.map((line) => ({ ...line, id: newId() }));
  if (!script || script.deleted === 1) {
    const draft = await createScript(scene, { title: snapshot.name, lines, prose: snapshot.prose });
    return draft.id;
  }
  await takeSnapshot(script, `Before going back to “${snapshot.name}”`);
  await updateScript(script.id, { lines, prose: snapshot.prose });
  return script.id;
}

export function renameSnapshot(id: string, name: string) {
  return updateRecord<Snapshot>("snapshots", id, { name });
}

export function deleteSnapshot(id: string) {
  return deleteRecord("snapshots", id);
}

// ---------------------------------------------------------------------------
// Revision notes
// ---------------------------------------------------------------------------

// React hook: every revision note in an idea, oldest first.
export function useRevisionNotes(ideaId: string | undefined): RevisionNote[] | undefined {
  return useLiveQuery(
    async () =>
      ideaId
        ? live(await db.revision_notes.where("ideaId").equals(ideaId).toArray()).sort((a, b) =>
            a.createdAt.localeCompare(b.createdAt),
          )
        : [],
    [ideaId],
  );
}

// React hook: a scene's revision notes, oldest first.
export function useSceneNotes(sceneId: string | undefined): RevisionNote[] | undefined {
  return useLiveQuery(
    async () =>
      sceneId
        ? live(await db.revision_notes.where("sceneId").equals(sceneId).toArray()).sort((a, b) =>
            a.createdAt.localeCompare(b.createdAt),
          )
        : [],
    [sceneId],
  );
}

export function addRevisionNote(input: {
  ideaId: string;
  sceneId?: string | null;
  scriptId?: string | null;
  lineId?: string | null;
  quote?: string;
  text: string;
}): Promise<RevisionNote> {
  const time = now();
  return saveRecord<RevisionNote>("revision_notes", {
    id: newId(),
    createdAt: time,
    updatedAt: time,
    deleted: 0,
    ideaId: input.ideaId,
    sceneId: input.sceneId ?? null,
    scriptId: input.scriptId ?? null,
    lineId: input.lineId ?? null,
    quote: input.quote?.trim() ?? "",
    text: input.text.trim(),
    done: 0,
  });
}

export function updateRevisionNote(id: string, changes: Partial<Pick<RevisionNote, "text" | "done">>) {
  return updateRecord<RevisionNote>("revision_notes", id, changes);
}

export function deleteRevisionNote(id: string) {
  return deleteRecord("revision_notes", id);
}

// ---------------------------------------------------------------------------
// Comparing two versions
// ---------------------------------------------------------------------------

// One row of a comparison: a line both versions share, or one only the
// old version had (removed), or one only the new version has (added).
export type Change<T> = { kind: "same" | "removed" | "added"; item: T };

// What changed from `before` to `after`, keeping the order of both. Two
// items match when key() gives the same text. This is the classic "longest
// common subsequence" method: find the most items the two share in order,
// and everything else was removed or added.
export function compareLines<T>(before: T[], after: T[], key: (item: T) => string): Change<T>[] {
  const a = before.map(key);
  const b = after.map(key);
  // shared[i][j] = how many items before[i..] and after[j..] share, in order
  const shared = Array.from({ length: a.length + 1 }, () => new Array<number>(b.length + 1).fill(0));
  for (let i = a.length - 1; i >= 0; i--) {
    for (let j = b.length - 1; j >= 0; j--) {
      shared[i][j] = a[i] === b[j] ? shared[i + 1][j + 1] + 1 : Math.max(shared[i + 1][j], shared[i][j + 1]);
    }
  }
  // Walk through both lists, taking the step that keeps the most in common.
  const changes: Change<T>[] = [];
  let i = 0;
  let j = 0;
  while (i < a.length || j < b.length) {
    if (i < a.length && j < b.length && a[i] === b[j]) {
      changes.push({ kind: "same", item: after[j] });
      i++;
      j++;
    } else if (i < a.length && (j === b.length || shared[i + 1][j] >= shared[i][j + 1])) {
      // (Removed lines come before the lines that replaced them.)
      changes.push({ kind: "removed", item: before[i++] });
    } else {
      changes.push({ kind: "added", item: after[j++] });
    }
  }
  return changes;
}

// A screenplay line's identity for comparing: its type and words.
export const lineKey = (line: ScriptLine) => `${line.type}:${line.text.trim()}`;

// Prose split into paragraphs, for comparing.
export function paragraphs(prose: string): string[] {
  return prose.split(/\n+/).filter((paragraph) => paragraph.trim());
}

// Where each note's words are in a piece of prose, as [start, end) ranges
// in order (for highlighting them). A note whose words are no longer there
// is left out.
export function noteRanges(text: string, notes: RevisionNote[]) {
  const ranges: { start: number; end: number; note: RevisionNote }[] = [];
  for (const note of notes) {
    if (!note.quote) continue;
    const start = text.indexOf(note.quote);
    if (start >= 0) ranges.push({ start, end: start + note.quote.length, note });
  }
  return ranges.sort((a, b) => a.start - b.start);
}
