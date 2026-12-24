// File: Portrait.tsx
// A character's portrait in a circle with their colour around it. With no
// picture yet, it shows their initials on their colour instead.

import type { Character } from "../data/db.ts";

// "Jess Marlow" -> "JM", "theo" -> "T"
function initials(name: string): string {
  const words = name.trim().split(/\s+/).filter(Boolean);
  return (words.length > 1 ? words[0][0] + words.at(-1)![0] : (words[0]?.[0] ?? "?")).toUpperCase();
}

export default function Portrait({
  character,
  size = 48,
}: {
  character: Pick<Character, "name" | "color" | "portrait">;
  size?: number;
}) {
  const style = { width: size, height: size, borderColor: character.color, fontSize: size * 0.38 };
  return character.portrait ? (
    <img className="portrait" src={character.portrait} alt="" style={style} />
  ) : (
    <span className="portrait portrait-empty" style={{ ...style, background: character.color }} aria-hidden="true">
      {initials(character.name)}
    </span>
  );
}
