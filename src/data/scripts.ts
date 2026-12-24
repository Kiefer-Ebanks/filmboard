// File: scripts.ts
// Reading and changing scene drafts (screenplay scripts for films, prose
// for short stories), and the screenplay rules the editor follows: which
// line comes next when you press Enter, what Tab switches a line to, and
// who probably speaks next.

import { useLiveQuery } from "dexie-react-hooks";
import { positionBetween } from "./beats.ts";
import { db, type Scene, type Script, type ScriptLine, type ScriptLineType } from "./db.ts";
import { deleteRecord, newId, now, saveRecord, updateRecord } from "./records.ts";

// The line types in the order Tab cycles through them, with their names.
export const LINE_TYPES: { type: ScriptLineType; label: string; short: string }[] = [
  { type: "action", label: "Action", short: "Action" },
  { type: "character", label: "Character", short: "Char" },
  { type: "dialogue", label: "Dialogue", short: "Dial" },
  { type: "parenthetical", label: "Parenthetical", short: "(Paren)" },
  { type: "transition", label: "Transition", short: "Trans" },
  { type: "heading", label: "Scene heading", short: "Head" },
  { type: "note", label: "Note to self", short: "Note" },
];

// What Enter makes after a line of each type, as in Final Draft:
// after a character name comes their dialogue, after dialogue the next
// speaker, after a scene heading or transition some action.
export const NEXT_TYPE: Record<ScriptLineType, ScriptLineType> = {
  heading: "action",
  action: "action",
  character: "dialogue",
  parenthetical: "dialogue",
  dialogue: "character",
  transition: "heading",
  note: "action",
};

// What Tab switches a line to (Shift-Tab goes back the other way).
export function cycleType(type: ScriptLineType, back = false): ScriptLineType {
  const order = LINE_TYPES.map((t) => t.type);
  const at = order.indexOf(type);
  return order[(at + (back ? order.length - 1 : 1)) % order.length];
}

// A new, empty line.
export function newLine(type: ScriptLineType, text = "", characterId: string | null = null): ScriptLine {
  return { id: newId(), type, text, characterId };
}

// Who probably speaks next, for a new character line at `index`: the
// person who spoke before the last speaker, so a two-way conversation goes
// back and forth by itself. Returns null if there's no earlier exchange.
export function suggestSpeaker(lines: ScriptLine[], index: number): string | null {
  const speakers = lines
    .slice(0, index)
    .filter((line) => line.type === "character" && line.characterId)
    .map((line) => line.characterId!);
  const last = speakers.at(-1);
  if (!last) return null;
  for (let i = speakers.length - 2; i >= 0; i--) if (speakers[i] !== last) return speakers[i];
  return null;
}

// Whether an action line has been started as a scene heading, e.g.
// "INT. " or "ext." (the space or dot after it is what gives it away).
export function looksLikeHeading(text: string): boolean {
  return /^(INT|EXT|EST|INT\.?\/EXT|I\/E)[. ]/i.test(text);
}

// Words in a piece of prose (for the draft's word count).
export function wordCount(text: string): number {
  return text.trim() ? text.trim().split(/\s+/).length : 0;
}

// ---------------------------------------------------------------------------
// Reading and changing drafts
// ---------------------------------------------------------------------------

function inOrder(scripts: Script[]): Script[] {
  return scripts.filter((script) => script.deleted === 0).sort((a, b) => a.position - b.position);
}

// React hook: a scene's drafts, in order (undefined while loading).
export function useSceneScripts(sceneId: string | undefined): Script[] | undefined {
  return useLiveQuery(
    async () => (sceneId ? inOrder(await db.scripts.where("sceneId").equals(sceneId).toArray()) : []),
    [sceneId],
  );
}

// React hook: every draft in an idea (for the whole script and exports).
export function useIdeaScripts(ideaId: string | undefined): Script[] | undefined {
  return useLiveQuery(
    async () => (ideaId ? inOrder(await db.scripts.where("ideaId").equals(ideaId).toArray()) : []),
    [ideaId],
  );
}

// Start a draft for a scene. `lines` defaults to the scene heading (if the
// scene has one) and an empty action line to start typing in.
export async function createScript(
  scene: Scene,
  input: { title?: string; lines?: ScriptLine[]; prose?: string; heading?: string } = {},
): Promise<Script> {
  const existing = inOrder(await db.scripts.where("sceneId").equals(scene.id).toArray());
  const time = now();
  const start = input.heading ? [newLine("heading", input.heading), newLine("action")] : [newLine("action")];
  return saveRecord<Script>("scripts", {
    id: newId(),
    createdAt: time,
    updatedAt: time,
    deleted: 0,
    ideaId: scene.ideaId,
    sceneId: scene.id,
    position: positionBetween(existing.at(-1)?.position, undefined),
    title: input.title ?? `Draft ${existing.length + 1}`,
    lines: input.lines ?? start,
    prose: input.prose ?? "",
  });
}

// A copy of a draft to rework, keeping the original as it was.
export function copyScript(scene: Scene, script: Script): Promise<Script> {
  return createScript(scene, {
    title: `${script.title} (copy)`,
    lines: script.lines.map((line) => ({ ...line, id: newId() })),
    prose: script.prose,
  });
}

export function updateScript(id: string, changes: Partial<Pick<Script, "title" | "lines" | "prose">>) {
  return updateRecord<Script>("scripts", id, changes);
}

export function deleteScript(id: string) {
  return deleteRecord("scripts", id);
}

// The draft that counts for a scene: the one it points at, or its first.
export function chosenScript(scene: Pick<Scene, "id" | "scriptId">, scripts: Script[]): Script | undefined {
  const mine = scripts.filter((script) => script.sceneId === scene.id);
  return mine.find((script) => script.id === scene.scriptId) ?? mine[0];
}

// Whether a draft has anything written in it yet.
export function hasWriting(script: Script | undefined, prose: boolean): boolean {
  if (!script) return false;
  return prose ? script.prose.trim() !== "" : script.lines.some((line) => line.text.trim() !== "");
}
