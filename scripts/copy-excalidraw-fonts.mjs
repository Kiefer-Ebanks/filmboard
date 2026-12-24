// File: copy-excalidraw-fonts.mjs
// Copies the mood board's handwriting fonts out of the Excalidraw package into
// public/excalidraw-assets/, so the app serves them itself and they work
// offline (otherwise Excalidraw fetches them from a public CDN each time).
//
// Runs automatically before `npm run dev` and `npm run build` (see the
// "predev" and "prebuild" scripts in package.json). The copied folder is in
// .gitignore, because it can always be made again from node_modules.
//
// The Chinese, Japanese and Korean font (Xiaolai, 13 MB) is skipped to keep the
// app small; if you ever type those characters, Excalidraw fetches it online.

import { cpSync, existsSync, readdirSync, rmSync } from "node:fs";

const from = "node_modules/@excalidraw/excalidraw/dist/prod/fonts";
const to = "public/excalidraw-assets/fonts";
const SKIP = new Set(["Xiaolai"]);

if (!existsSync(from)) {
  console.error(`Excalidraw fonts not found at ${from}. Run npm install first.`);
  process.exit(1);
}

rmSync(to, { recursive: true, force: true }); // start clean, so old versions don't pile up
for (const family of readdirSync(from)) {
  if (!SKIP.has(family)) cpSync(`${from}/${family}`, `${to}/${family}`, { recursive: true });
}
console.log(`Copied Excalidraw fonts to ${to}`);
