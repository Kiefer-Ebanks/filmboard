// File: moodboards.ts
// Saving and loading an idea's mood board.
//
// A mood board is two kinds of record (see db.ts):
//   - the board itself (one per idea, with the same id as the idea): the
//     list of shapes, text and picture boxes, as Excalidraw describes them;
//   - one record per pasted picture, holding the picture itself.
// Keeping pictures apart means that moving a box only re-sends the small
// board record when it syncs, not every picture on it.
//
// This file doesn't know about Excalidraw itself: it stores whatever list
// of elements it's given, so it can be tested without a canvas.

import { useLiveQuery } from "dexie-react-hooks";
import { db, type MoodBoard, type MoodBoardFile } from "./db.ts";
import { deleteRecord, newId, now, saveRecord } from "./records.ts";

// The few parts of an Excalidraw element this file looks at.
export type BoardElement = { id: string; type?: string; fileId?: string | null; isDeleted?: boolean };

// A pasted picture, as Excalidraw hands it over.
export type BoardPicture = { id: string; mimeType: string; dataURL: string };

// React hook: an idea's board (null if it hasn't got one yet, undefined while loading).
export function useMoodBoard(ideaId: string | undefined): MoodBoard | null | undefined {
  return useLiveQuery(async () => {
    if (!ideaId) return null;
    const board = await db.moodboards.get(ideaId);
    return board && board.deleted === 0 ? board : null;
  }, [ideaId]);
}

// The pictures stored for an idea's board (live ones only), one per fileId.
export async function picturesOf(ideaId: string): Promise<MoodBoardFile[]> {
  const files = await db.moodboard_files.where("ideaId").equals(ideaId).toArray();
  const byFileId = new Map<string, MoodBoardFile>();
  for (const file of files) {
    // Two devices pasting the same picture offline can each store a copy;
    // they're identical, so keep just one.
    if (file.deleted === 0 && !byFileId.has(file.fileId)) byFileId.set(file.fileId, file);
  }
  return [...byFileId.values()];
}

// React hook: the pictures for an idea's board (undefined while loading).
export function useMoodBoardPictures(ideaId: string | undefined): MoodBoardFile[] | undefined {
  return useLiveQuery(async () => (ideaId ? picturesOf(ideaId) : []), [ideaId]);
}

// Save the board after an edit.
//   elements: everything on the canvas, as Excalidraw reports it
//   pictures: every picture Excalidraw has loaded (it hands over all of them)
// Returns true if anything was saved.
export async function saveMoodBoard(
  ideaId: string,
  elements: readonly BoardElement[],
  background: string,
  pictures: Record<string, BoardPicture>,
): Promise<boolean> {
  // Excalidraw keeps erased things around (isDeleted) for its undo button.
  // There's no need to store or sync those.
  const live = elements.filter((element) => !element.isDeleted);
  let changed = false;

  // 1. The board itself, if its contents or colour changed.
  const existing = await db.moodboards.get(ideaId);
  const sameAsSaved =
    existing &&
    existing.deleted === 0 &&
    existing.background === background &&
    JSON.stringify(existing.elements) === JSON.stringify(live);
  if (!sameAsSaved) {
    const time = now();
    await saveRecord<MoodBoard>("moodboards", {
      id: ideaId, // one board per idea, with the idea's id
      createdAt: existing?.createdAt ?? time,
      updatedAt: time,
      deleted: 0,
      ideaId,
      elements: live as unknown[],
      background,
    });
    changed = true;
  }

  // 2. Pictures: store new ones that are on the board, and remove stored
  //    ones that are no longer on it.
  const used = new Set(live.map((element) => element.fileId).filter((id): id is string => Boolean(id)));
  const stored = await picturesOf(ideaId);
  const storedIds = new Set(stored.map((file) => file.fileId));
  for (const fileId of used) {
    const picture = pictures[fileId];
    if (storedIds.has(fileId) || !picture) continue;
    const time = now();
    await saveRecord<MoodBoardFile>("moodboard_files", {
      id: newId(),
      createdAt: time,
      updatedAt: time,
      deleted: 0,
      ideaId,
      fileId,
      mimeType: picture.mimeType,
      dataUrl: picture.dataURL,
    });
    changed = true;
  }
  for (const file of stored) {
    if (!used.has(file.fileId)) {
      await deleteRecord("moodboard_files", file.id);
      changed = true;
    }
  }
  return changed;
}
