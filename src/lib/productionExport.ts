// File: productionExport.ts
// PDFs for the shoot (phase 7, films), all on US Letter pages turned
// sideways so the columns fit:
//   - Shot list: every shot, scene by scene, as a table.
//   - Storyboard: the frames, six to a page, with each shot's number, size
//     and what we see.
//   - Breakdown: what each scene needs (cast, location, props, shots), then
//     which scenes each person, place and prop is in.
// Like the script exports, the PDF library only loads the first time.

import type { Character, Location, Prop, Scene, Shot } from "../data/db.ts";
import { numberRuns, scenesFor, shotName, type SceneBreakdown } from "../data/production.ts";
import { sceneHeading } from "../data/scenes.ts";
import { plain } from "./scriptExport.ts";

// Page size in inches (landscape Letter) and margins.
const W = 11;
const H = 8.5;
const M = 0.5;

async function newPdf() {
  const { jsPDF } = await import("jspdf");
  const pdf = new jsPDF({ unit: "in", format: "letter", orientation: "landscape" });
  pdf.setFont("courier", "normal");
  return pdf;
}

type Pdf = Awaited<ReturnType<typeof newPdf>>;

// A page title, with the idea's title and the page number in the corner.
function pageTop(pdf: Pdf, title: string, what: string, page: number) {
  pdf.setFontSize(9);
  pdf.text(`${plain(title || "Untitled")} - ${what}`, M, 0.35);
  pdf.text(`${page}`, W - M, 0.35, { align: "right" });
}

// Everything the exports need to know about the story.
export type ProductionData = {
  title: string;
  scenes: Scene[]; // telling order
  shots: Shot[];
  cast: Character[];
  locations: Location[];
  props: Prop[];
};

function shotsOf(data: ProductionData, scene: Scene) {
  return data.shots.filter((shot) => shot.sceneId === scene.id).sort((a, b) => a.position - b.position);
}

function sceneLine(data: ProductionData, scene: Scene, i: number) {
  const heading = sceneHeading(
    scene,
    data.locations.find((l) => l.id === scene.locationId),
  );
  return plain(`${i + 1}. ${scene.title || "Untitled scene"}${heading ? `  ${heading}` : ""}`);
}

const names = (data: ProductionData, ids: string[]) =>
  data.cast
    .filter((c) => ids.includes(c.id))
    .map((c) => c.name)
    .join(", ");

// ---------------------------------------------------------------------------

export async function shotListPdf(data: ProductionData): Promise<Blob> {
  const pdf = await newPdf();
  let page = 1;
  let y = 0.8;
  // Columns: x position and width, in inches.
  const cols = [
    { label: "Shot", x: M, w: 0.6 },
    { label: "Size", x: 1.1, w: 0.8 },
    { label: "Angle", x: 1.9, w: 1.1 },
    { label: "Move", x: 3.0, w: 1.1 },
    { label: "Lens", x: 4.1, w: 0.7 },
    { label: "What we see", x: 4.8, w: 3.6 },
    { label: "Cast", x: 8.5, w: 1.6 },
    { label: "Done", x: 10.15, w: 0.35 },
  ];
  const row = 0.17;
  pageTop(pdf, data.title, "Shot list", page);
  const header = () => {
    pdf.setFontSize(9);
    pdf.setFont("courier", "bold");
    for (const col of cols) pdf.text(col.label, col.x, y);
    pdf.setFont("courier", "normal");
    y += row * 1.4;
  };
  const newPage = () => {
    pdf.addPage();
    page += 1;
    pageTop(pdf, data.title, "Shot list", page);
    y = 0.8;
    header();
  };
  header();

  data.scenes.forEach((scene, si) => {
    const shots = shotsOf(data, scene);
    if (shots.length === 0) return;
    if (y + row * 3 > H - M) newPage();
    pdf.setFontSize(10);
    pdf.setFont("courier", "bold");
    pdf.text(sceneLine(data, scene, si), M, y + 0.05);
    pdf.setFont("courier", "normal");
    y += row * 1.6;
    shots.forEach((shot, i) => {
      pdf.setFontSize(9);
      const cells = [
        shotName(shot, i),
        shot.size,
        shot.angle,
        shot.movement,
        shot.lens,
        shot.description,
        names(data, shot.characterIds),
        shot.done ? "x" : "",
      ];
      // Each cell wraps in its column; the row is as tall as its tallest cell.
      const wrapped = cells.map((cell, c) => pdf.splitTextToSize(plain(cell), cols[c].w) as string[]);
      const lines = Math.max(1, ...wrapped.map((w) => w.length));
      if (y + lines * row > H - M) newPage();
      wrapped.forEach((cell, c) => pdf.text(cell, cols[c].x, y));
      y += lines * row + 0.06;
      pdf.setDrawColor(220);
      pdf.line(M, y - 0.1, W - M, y - 0.1);
    });
    y += row * 0.6;
  });
  return pdf.output("blob");
}

// ---------------------------------------------------------------------------

export async function storyboardPdf(data: ProductionData): Promise<Blob> {
  const pdf = await newPdf();
  // Three frames across, two rows down.
  const across = 3;
  const gap = 0.3;
  const frameW = (W - 2 * M - gap * (across - 1)) / across;
  const frameH = (frameW * 9) / 16;
  const cellH = frameH + 0.95; // frame plus its caption
  let page = 0;
  let slot = 6; // start a new page on the first frame
  const all = data.scenes.flatMap((scene, si) => shotsOf(data, scene).map((shot, i) => ({ scene, si, shot, i })));
  for (const { scene, si, shot, i } of all) {
    if (slot === 6) {
      if (page > 0) pdf.addPage();
      page += 1;
      pageTop(pdf, data.title, "Storyboard", page);
      slot = 0;
    }
    const x = M + (slot % across) * (frameW + gap);
    const y = 0.7 + Math.floor(slot / across) * (cellH + 0.25);
    if (shot.image) {
      try {
        pdf.addImage(shot.image, shot.image.startsWith("data:image/png") ? "PNG" : "JPEG", x, y, frameW, frameH);
      } catch {
        // A picture the PDF can't read still gets its empty box below.
      }
    }
    pdf.setDrawColor(150);
    pdf.rect(x, y, frameW, frameH);
    pdf.setFontSize(10);
    pdf.setFont("courier", "bold");
    pdf.text(`${plain(shotName(shot, i))}  ${plain(shot.size)}`, x, y + frameH + 0.2);
    pdf.setFont("courier", "normal");
    pdf.setFontSize(8);
    // Shot numbers start again in each scene, so say which scene it is.
    pdf.text(plain(`Scene ${si + 1}: ${scene.title || "Untitled"}`), x + frameW, y + frameH + 0.2, { align: "right" });
    const words = pdf.splitTextToSize(plain(shot.description), frameW) as string[];
    pdf.text(words.slice(0, 4), x, y + frameH + 0.38);
    slot += 1;
  }
  if (all.length === 0) {
    pageTop(pdf, data.title, "Storyboard", 1);
    pdf.text("No shots yet.", M, 1);
  }
  return pdf.output("blob");
}

// ---------------------------------------------------------------------------

export async function breakdownPdf(data: ProductionData, rows: SceneBreakdown[]): Promise<Blob> {
  const pdf = await newPdf();
  let page = 1;
  let y = 0.8;
  const line = 0.18;
  pageTop(pdf, data.title, "Breakdown", page);
  const need = (lines: number) => {
    if (y + lines * line > H - M) {
      pdf.addPage();
      page += 1;
      pageTop(pdf, data.title, "Breakdown", page);
      y = 0.8;
    }
  };
  const write = (text: string, indent = 0, bold = false) => {
    pdf.setFont("courier", bold ? "bold" : "normal");
    const wrapped = pdf.splitTextToSize(plain(text), W - 2 * M - indent) as string[];
    need(wrapped.length);
    pdf.text(wrapped, M + indent, y);
    y += wrapped.length * line;
  };

  pdf.setFontSize(10);
  write("BY SCENE", 0, true);
  y += line / 2;
  for (const row of rows) {
    need(4);
    write(sceneLine(data, row.scene, row.number - 1), 0, true);
    write(`Cast: ${row.cast.map((c) => c.name).join(", ") || "-"}`, 0.3);
    write(`Props: ${row.props.map((p) => p.name).join(", ") || "-"}`, 0.3);
    write(`Shots: ${row.shots}`, 0.3);
    y += line / 2;
  }

  // The other way round: which scenes each is in.
  const section = (heading: string, items: { name: string; numbers: number[] }[]) => {
    y += line;
    need(3);
    write(heading, 0, true);
    for (const item of items)
      write(
        `${item.name}: ${item.numbers.length ? `${item.numbers.length === 1 ? "scene" : "scenes"} ${numberRuns(item.numbers)}` : "none"}`,
        0.3,
      );
  };
  section(
    "CAST BY SCENE",
    scenesFor(data.cast, data.scenes, (s, c) => s.characterIds.includes(c.id)).map((r) => ({
      name: r.thing.name,
      numbers: r.numbers,
    })),
  );
  section(
    "LOCATIONS BY SCENE",
    scenesFor(data.locations, data.scenes, (s, l) => s.locationId === l.id).map((r) => ({
      name: `${r.thing.setting}. ${r.thing.name}`,
      numbers: r.numbers,
    })),
  );
  section(
    "PROPS BY SCENE",
    scenesFor(data.props, data.scenes, (s, p) => (s.propIds ?? []).includes(p.id)).map((r) => ({
      name: r.thing.name,
      numbers: r.numbers,
    })),
  );
  return pdf.output("blob");
}
