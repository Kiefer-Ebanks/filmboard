// File: PortraitEditor.tsx
// Make a character's portrait: draw it with your finger on the sketch pad,
// or pick a photo.
//
// What gets saved:
//   - portrait: a small JPEG (256 x 256) of the drawing or photo, used
//     everywhere the character's picture shows;
//   - portraitStrokes: the drawing's strokes, so you can come back and keep
//     drawing (a photo clears them).

import { updateCharacter } from "../data/characters.ts";
import type { Character } from "../data/db.ts";
import { squarePhoto } from "../lib/images.ts";
import SketchPad from "./SketchPad.tsx";

const SAVED_SIZE = 256; // the saved picture, in pixels

export default function PortraitEditor({ character, onDone }: { character: Character; onDone: () => void }) {
  return (
    <SketchPad
      initialStrokes={character.portraitStrokes}
      savedSize={SAVED_SIZE}
      onSave={async (portrait, portraitStrokes) => {
        await updateCharacter(character.id, { portrait, portraitStrokes });
        onDone();
      }}
      onPhoto={async (file) => {
        await updateCharacter(character.id, { portrait: await squarePhoto(file, SAVED_SIZE), portraitStrokes: [] });
        onDone();
      }}
    />
  );
}
