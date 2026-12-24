// File: scriptExport.ts
// Turning an idea's scenes into one finished piece, and saving it as a file:
//   - Fountain (.fountain): plain text screenplay that Final Draft,
//     Highland, WriterSolo, Fade In and others can open.
//   - Screenplay PDF: the standard page (Courier 12, the usual margins).
//   - Manuscript PDF: a short story in standard manuscript format
//     (double spaced, indented paragraphs, "#" between scenes).
// The PDF library (jsPDF) is only downloaded the first time you export.

import type { Scene, Script, ScriptLine } from "../data/db.ts";
import { chosenScript } from "../data/scripts.ts";

// One scene and the draft that counts for it (none if it isn't written yet).
export type Piece = { scene: Scene; script: Script | undefined };

// Every scene, in telling order, with its chosen draft.
export function assemble(scenes: Scene[], scripts: Script[]): Piece[] {
  return scenes.map((scene) => ({ scene, script: chosenScript(scene, scripts) }));
}

// The lines worth printing (empty ones left out).
function printable(lines: ScriptLine[]): ScriptLine[] {
  return lines.filter((line) => line.text.trim() !== "");
}

// The standard PDF fonts can't draw curly quotes or long dashes reliably,
// so they're swapped for plain ones.
function plain(text: string): string {
  return text
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/[\u201c\u201d]/g, '"')
    .replace(/\u2014/g, "--")
    .replace(/\u2013/g, "-")
    .replace(/\u2026/g, "...");
}

// ---------------------------------------------------------------------------
// Fountain
// ---------------------------------------------------------------------------

const HEADING_START = /^(INT|EXT|EST|INT\.?\/EXT|I\/E)[. ]/i;

// One line written the way Fountain recognises it. Where the text alone
// wouldn't be read as the right type, a "forcing" mark goes in front:
// "." for a heading, "@" for a character, ">" for a transition, "!" for
// action that would otherwise look like a heading or a name.
export function fountainLine(line: ScriptLine): string {
  const text = line.text.trim();
  switch (line.type) {
    case "heading":
      return HEADING_START.test(text) ? text.toUpperCase() : `.${text.toUpperCase()}`;
    case "character":
      return /[A-Z]/i.test(text) ? text.toUpperCase() : `@${text}`;
    case "parenthetical":
      return text.startsWith("(") ? text : `(${text})`;
    case "dialogue":
      return text;
    case "transition":
      return text.toUpperCase().endsWith("TO:") ? text.toUpperCase() : `> ${text.toUpperCase()}`;
    case "note":
      return `[[${text}]]`;
    case "action": {
      const shouting = text === text.toUpperCase() && /[A-Z]/.test(text);
      return shouting || HEADING_START.test(text) ? `!${text}` : text;
    }
  }
}

// The whole screenplay as Fountain text, with a title page.
// A character's name, parenthetical and dialogue stay together with no
// blank line between them (that's how Fountain knows they belong together);
// everything else is separated by a blank line.
export function toFountain(title: string, pieces: Piece[]): string {
  const blocks: string[][] = []; // each block is one or more lines
  for (const { script } of pieces) {
    if (!script) continue;
    let speaking = false; // true right after a name, until the speech ends
    for (const line of printable(script.lines)) {
      const text = fountainLine(line);
      const speech = line.type === "dialogue" || line.type === "parenthetical";
      if (speech && speaking) blocks[blocks.length - 1].push(text);
      else blocks.push([text]);
      if (line.type === "character") speaking = true;
      else if (!speech) speaking = false;
    }
  }
  const body = blocks.map((block) => block.join("\n")).join("\n\n");
  return `Title: ${title || "Untitled"}\n\n${body}\n`;
}

// ---------------------------------------------------------------------------
// PDFs
// ---------------------------------------------------------------------------

// Where each line type sits on a screenplay page, in inches from the left
// edge, and how wide it can run. These are the usual numbers.
const LAYOUT: Record<ScriptLine["type"], { x: number; width: number; space: number }> = {
  heading: { x: 1.5, width: 6, space: 2 }, // space = blank lines before it
  action: { x: 1.5, width: 6, space: 1 },
  character: { x: 3.7, width: 3.3, space: 1 },
  parenthetical: { x: 3.1, width: 2.4, space: 0 },
  dialogue: { x: 2.5, width: 3.5, space: 0 },
  transition: { x: 1.5, width: 6, space: 1 },
  note: { x: 1.5, width: 6, space: 1 },
};

const LINE = 1 / 6; // Courier 12 prints six lines to the inch
const TOP = 1; // inches
const BOTTOM = 10; // last line's position on an 11 inch page

async function newPdf() {
  const { jsPDF } = await import("jspdf");
  return new jsPDF({ unit: "in", format: "letter" });
}

// The screenplay as a PDF.
export async function screenplayPdf(title: string, pieces: Piece[]): Promise<Blob> {
  const pdf = await newPdf();
  pdf.setFont("courier", "normal");
  pdf.setFontSize(12);

  // Title page: the title a third of the way down, in capitals.
  pdf.text(plain(title || "Untitled").toUpperCase(), 4.25, 3.5, { align: "center" });

  let page = 1;
  let y = TOP;
  const startPage = () => {
    pdf.addPage();
    page += 1;
    y = TOP;
    // Page numbers go top right, from page 2 of the script on.
    if (page > 2) pdf.text(`${page - 1}.`, 7.5, 0.5, { align: "right" });
  };
  startPage();

  for (const { script } of pieces) {
    if (!script) continue;
    const lines = printable(script.lines);
    lines.forEach((line, i) => {
      const place = LAYOUT[line.type];
      let text = plain(line.text.trim());
      if (line.type === "heading" || line.type === "character" || line.type === "transition") text = text.toUpperCase();
      if (line.type === "parenthetical" && !text.startsWith("(")) text = `(${text})`;
      if (line.type === "note") text = `[${text}]`;
      const wrapped: string[] = pdf.splitTextToSize(text, place.width);
      // A name keeps at least one line of its dialogue with it on the page.
      const keep = line.type === "character" && lines[i + 1] ? 2 : 0;
      const gap = y === TOP ? 0 : place.space * LINE;
      if (y + gap + (wrapped.length + keep) * LINE > BOTTOM) startPage();
      else y += gap;
      for (const row of wrapped) {
        if (y > BOTTOM) startPage();
        if (line.type === "transition") pdf.text(row, 7.5, y, { align: "right" });
        else pdf.text(row, place.x, y);
        y += LINE;
      }
    });
  }
  return pdf.output("blob");
}

// A short story as a PDF in manuscript format.
export async function manuscriptPdf(title: string, pieces: Piece[], words: number): Promise<Blob> {
  const pdf = await newPdf();
  pdf.setFont("times", "normal");
  pdf.setFontSize(12);
  const double = 1 / 3; // double spaced
  let page = 1;
  let y = 1;

  // First page: word count top right, title centred halfway down.
  pdf.text(`About ${Math.max(100, Math.round(words / 100) * 100).toLocaleString()} words`, 7.5, 1, {
    align: "right",
  });
  pdf.text(plain(title || "Untitled"), 4.25, 5, { align: "center" });
  y = 5 + double * 2;

  const nextLine = () => {
    y += double;
    if (y > BOTTOM) {
      pdf.addPage();
      page += 1;
      pdf.text(`${plain(title || "Untitled")} / ${page}`, 7.5, 0.5, { align: "right" });
      y = 1;
    }
  };

  const written = pieces.filter((piece) => piece.script?.prose.trim());
  written.forEach(({ script }, n) => {
    if (n > 0) {
      // A centred "#" marks the break between scenes.
      pdf.text("#", 4.25, y, { align: "center" });
      nextLine();
    }
    for (const paragraph of script!.prose.split(/\n+/).filter((p) => p.trim())) {
      // The first line is indented half an inch; the rest run the full width.
      const words = plain(paragraph.trim());
      const first: string[] = pdf.splitTextToSize(words, 6);
      const lines: string[] = pdf.splitTextToSize(words, 6.5);
      const rows = first.length === lines.length ? first : lines;
      rows.forEach((row, i) => {
        pdf.text(row, i === 0 ? 1.5 : 1, y);
        nextLine();
      });
    }
  });
  return pdf.output("blob");
}

// ---------------------------------------------------------------------------
// Saving
// ---------------------------------------------------------------------------

// A safe file name from the idea's title, e.g. "Riptide.fountain".
export function fileName(title: string, extension: string): string {
  const name = (title || "Untitled").replace(/[\\/:*?"<>|]+/g, "").trim() || "Untitled";
  return `${name}.${extension}`;
}

// Hand the file to the phone's share sheet (so it can go to Files, Mail,
// AirDrop...), or download it on a computer.
export async function shareOrDownload(blob: Blob, name: string): Promise<void> {
  const file = new File([blob], name, { type: blob.type || "application/octet-stream" });
  const phone = window.matchMedia("(pointer: coarse)").matches;
  if (phone && navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ files: [file], title: name });
      return;
    } catch (error) {
      if ((error as Error).name === "AbortError") return; // closed the share sheet
    }
  }
  const url = URL.createObjectURL(file);
  const link = document.createElement("a");
  link.href = url;
  link.download = name;
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}
