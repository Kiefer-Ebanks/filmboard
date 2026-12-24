// Tests for turning scenes into Fountain text.
import { describe, expect, it } from "vitest";
import type { Scene, Script, ScriptLine, ScriptLineType } from "../data/db.ts";
import { assemble, fileName, fountainLine, toFountain } from "./scriptExport.ts";

const line = (type: ScriptLineType, text: string): ScriptLine => ({ id: text, type, text, characterId: null });
const scene = (id: string, scriptId: string | null = null) => ({ id, scriptId }) as Scene;
const script = (id: string, sceneId: string, lines: ScriptLine[]) => ({ id, sceneId, lines, prose: "" }) as Script;

describe("fountainLine", () => {
  it("forces lines Fountain wouldn't recognise", () => {
    expect(fountainLine(line("heading", "int. beach - day"))).toBe("INT. BEACH - DAY");
    expect(fountainLine(line("heading", "The beach"))).toBe(".THE BEACH");
    expect(fountainLine(line("character", "Jess"))).toBe("JESS");
    expect(fountainLine(line("parenthetical", "quietly"))).toBe("(quietly)");
    expect(fountainLine(line("transition", "cut to:"))).toBe("CUT TO:");
    expect(fountainLine(line("transition", "Fade out."))).toBe("> FADE OUT.");
    expect(fountainLine(line("action", "BANG."))).toBe("!BANG.");
    expect(fountainLine(line("note", "fix this"))).toBe("[[fix this]]");
  });
});

describe("toFountain", () => {
  it("keeps speech together and uses each scene's chosen draft", () => {
    const scenes = [scene("a", "a2"), scene("b"), scene("c")];
    const scripts = [
      script("a1", "a", [line("action", "Old draft.")]),
      script("a2", "a", [
        line("heading", "EXT. BEACH - DAY"),
        line("action", "Waves."),
        line("character", "Theo"),
        line("parenthetical", "yelling"),
        line("dialogue", "Go!"),
        line("action", ""),
        line("transition", "CUT TO:"),
      ]),
      script("c1", "c", [line("character", "Jess"), line("dialogue", "Hi."), line("dialogue", "Again.")]),
    ];
    expect(toFountain("Riptide", assemble(scenes, scripts))).toBe(
      "Title: Riptide\n\nEXT. BEACH - DAY\n\nWaves.\n\nTHEO\n(yelling)\nGo!\n\nCUT TO:\n\nJESS\nHi.\nAgain.\n",
    );
  });

  it("makes safe file names", () => {
    expect(fileName("Rip/tide: 2", "pdf")).toBe("Riptide 2.pdf");
    expect(fileName("", "fountain")).toBe("Untitled.fountain");
  });
});
