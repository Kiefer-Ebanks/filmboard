// File: pwa-assets.config.ts
// Settings for `npm run icons`, which turns public/logo.svg into every icon
// size phones and desktops need (home screen, app switcher, favicon).

import { defineConfig, minimal2023Preset } from "@vite-pwa/assets-generator/config";

export default defineConfig({
  // "minimal-2023" makes the current recommended set: 64, 192 and 512px icons,
  // a 512px "maskable" icon (Android crops it to a circle or squircle),
  // a 180px Apple touch icon for iPhone, and favicon.ico.
  preset: {
    ...minimal2023Preset,
    // Our logo already fills the square edge to edge with purple, so use
    // purple instead of white for any padding the generator adds.
    maskable: { ...minimal2023Preset.maskable, resizeOptions: { background: "#5b5bd6" } },
    apple: { ...minimal2023Preset.apple, resizeOptions: { background: "#5b5bd6" } },
  },
  images: ["public/logo.svg"],
});
