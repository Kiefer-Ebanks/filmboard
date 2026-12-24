// File: MoodBoardCanvas.tsx
// The mood board's drawing canvas, built on Excalidraw (free, open source).
// Paste or drop pictures, add sticky-note text, arrows and boxes.
//
// This file is loaded only when you open a mood board (see MoodBoardPage),
// because Excalidraw is big and the rest of the app doesn't need it.
//
// How saving works: Excalidraw calls onChange after every edit (and also when
// you just scroll or zoom). We wait until you pause for a moment, then save
// the board to the device (data/moodboards.ts), which syncs it like
// everything else. Leaving the page saves straight away.

import { Excalidraw } from "@excalidraw/excalidraw";
import "@excalidraw/excalidraw/index.css";
import type { ExcalidrawElement } from "@excalidraw/excalidraw/element/types";
import type { BinaryFileData, BinaryFiles, ExcalidrawImperativeAPI } from "@excalidraw/excalidraw/types";
import { useEffect, useRef, useState } from "react";
import type { MoodBoard, MoodBoardFile } from "../data/db.ts";
import { saveMoodBoard } from "../data/moodboards.ts";

// Serve Excalidraw's handwriting fonts from our own site (copied there by
// scripts/copy-excalidraw-fonts.mjs), so they work offline.
declare global {
  interface Window {
    EXCALIDRAW_ASSET_PATH?: string;
  }
}
window.EXCALIDRAW_ASSET_PATH = "/excalidraw-assets/";

// How long to wait after the last change before saving.
const SAVE_DELAY_MS = 700;

// A new board starts on white, like a sheet of paper.
const DEFAULT_BACKGROUND = "#ffffff";

// Stored picture -> the shape Excalidraw wants.
function toBinaryFile(file: MoodBoardFile): BinaryFileData {
  return {
    id: file.fileId as BinaryFileData["id"],
    mimeType: file.mimeType as BinaryFileData["mimeType"],
    dataURL: file.dataUrl as BinaryFileData["dataURL"],
    created: new Date(file.createdAt).getTime(),
  };
}

type Pending = { elements: readonly ExcalidrawElement[]; background: string; files: BinaryFiles };

export default function MoodBoardCanvas({
  ideaId,
  board,
  pictures,
}: {
  ideaId: string;
  board: MoodBoard | null; // null = this idea has no board yet
  pictures: MoodBoardFile[];
}) {
  const [api, setApi] = useState<ExcalidrawImperativeAPI | null>(null);

  // The board as we last saved or loaded it, as text. Used to tell our own
  // saves (ignore) apart from changes synced in from another device (show).
  const lastSeen = useRef(JSON.stringify(board?.elements ?? []));
  // Pictures already handed to Excalidraw.
  const loadedPictures = useRef(new Set(pictures.map((file) => file.fileId)));
  // The latest edit that hasn't been saved yet, and its timer.
  const pending = useRef<Pending | null>(null);
  const timer = useRef<number | undefined>(undefined);

  // What Excalidraw starts with. Read once when the canvas first appears.
  const [initialData] = useState(() => ({
    elements: (board?.elements ?? []) as ExcalidrawElement[],
    appState: { viewBackgroundColor: board?.background ?? DEFAULT_BACKGROUND },
    files: Object.fromEntries(pictures.map((file) => [file.fileId, toBinaryFile(file)])) as BinaryFiles,
    scrollToContent: true, // start with everything in view
  }));

  // Save whatever edit is waiting.
  async function flush() {
    window.clearTimeout(timer.current);
    const edit = pending.current;
    if (!edit) return;
    pending.current = null;
    await saveMoodBoard(ideaId, edit.elements, edit.background, edit.files);
    lastSeen.current = JSON.stringify(edit.elements.filter((element) => !element.isDeleted));
  }

  // Called by Excalidraw on every change: remember it and (re)start the timer.
  function handleChange(
    elements: readonly ExcalidrawElement[],
    appState: { viewBackgroundColor: string },
    files: BinaryFiles,
  ) {
    pending.current = { elements, background: appState.viewBackgroundColor, files };
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(flush, SAVE_DELAY_MS);
  }

  // Save straight away when you leave the page or switch apps.
  // (flush only reads refs, so the first copy of it stays correct.)
  useEffect(() => {
    const onHide = () => void flush();
    window.addEventListener("pagehide", onHide);
    document.addEventListener("visibilitychange", onHide);
    return () => {
      window.removeEventListener("pagehide", onHide);
      document.removeEventListener("visibilitychange", onHide);
      void flush(); // leaving the mood board inside the app
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // A change synced in from another device: show it, unless you're mid-edit.
  useEffect(() => {
    if (!api || !board || pending.current) return;
    const incoming = JSON.stringify(board.elements);
    if (incoming === lastSeen.current) return; // our own save coming back
    lastSeen.current = incoming;
    api.updateScene({
      elements: board.elements as ExcalidrawElement[],
      appState: { viewBackgroundColor: board.background },
    });
  }, [api, board]);

  // Pictures that arrived after the canvas opened (e.g. still syncing).
  useEffect(() => {
    if (!api) return;
    const fresh = pictures.filter((file) => !loadedPictures.current.has(file.fileId));
    if (fresh.length === 0) return;
    for (const file of fresh) loadedPictures.current.add(file.fileId);
    api.addFiles(fresh.map(toBinaryFile));
  }, [api, pictures]);

  return (
    <div className="moodboard-canvas">
      <Excalidraw
        excalidrawAPI={setApi}
        initialData={initialData}
        onChange={handleChange}
        theme="light"
        UIOptions={{
          // Hide the menu items about files on your computer: the board saves itself.
          canvasActions: { loadScene: false, saveToActiveFile: false, toggleTheme: false },
        }}
      />
    </div>
  );
}
