// File: vite.config.ts
// Build settings. Two plugins:
//   react()  - compiles JSX/TSX and gives fast live reload in development.
//   VitePWA  - makes FilmBoard installable: writes the web app manifest and a
//              service worker that stores the app's files on the device so it
//              opens with no internet connection.

import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";
import { VitePWA } from "vite-plugin-pwa";

export default defineConfig({
  plugins: [
    react(),
    VitePWA({
      // "prompt" = when a new version is deployed, show a "Reload" banner
      // (components/UpdateBanner.tsx) instead of reloading while you type.
      registerType: "prompt",

      // Files in public/ that should also be cached for offline use.
      includeAssets: ["favicon.svg", "favicon.ico", "apple-touch-icon-180x180.png"],

      // The web app manifest: tells phones and desktops how to install the app.
      manifest: {
        name: "FilmBoard",
        short_name: "FilmBoard",
        description: "Plan a film or short story from the first idea to the finished script.",
        start_url: "/",
        scope: "/",
        display: "standalone", // opens in its own window with no browser address bar
        background_color: "#f6f7fb", // splash screen colour while the app loads
        theme_color: "#f6f7fb", // colour of the phone's status bar / window title bar
        icons: [
          { src: "pwa-64x64.png", sizes: "64x64", type: "image/png" },
          { src: "pwa-192x192.png", sizes: "192x192", type: "image/png" },
          { src: "pwa-512x512.png", sizes: "512x512", type: "image/png" },
          { src: "maskable-icon-512x512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
        ],
        // Long-press (Android) or right-click (desktop) the installed icon to see these.
        shortcuts: [
          { name: "New note", short_name: "Note", url: "/note", icons: [{ src: "pwa-192x192.png", sizes: "192x192" }] },
          { name: "New idea", short_name: "Idea", url: "/new", icons: [{ src: "pwa-192x192.png", sizes: "192x192" }] },
        ],
        // Puts FilmBoard in other apps' Share menu (Android and desktop Chrome/Edge).
        // A share opens /share?title=...&text=...&url=... (see pages/SharePage.tsx).
        share_target: {
          action: "/share",
          method: "GET",
          params: { title: "title", text: "text", url: "url" },
        },
      },

      // Service worker settings (Workbox is the library that writes it).
      workbox: {
        // Cache every built file, including fonts and icons, on install.
        globPatterns: ["**/*.{js,css,html,svg,png,ico,woff,woff2}"],
        // ...except optional extras of the mood board's drawing library that
        // most people never use: its diagram-from-text tool (mermaid and
        // friends, several MB) and its menus in other languages. They're
        // fetched the first time they're needed and then kept (see
        // runtimeCaching below), so the first download stays small.
        globIgnores: [
          "**/*{mermaid,katex,cytoscape,Diagram,diagram-,dagre,cose-bilkent,railroad,swimlanes,wardley,cynefin,d3-scale}*",
          "**/assets/!(en)-[A-Z][A-Z]-*.js", // translations, e.g. fr-FR-xxxx.js (English is kept)
          "**/assets/{kaa,kab-KAB}-*.js",
        ],
        // Anything in /assets/ that wasn't stored up front is stored the first
        // time it's used. Built files never change (their names include a
        // fingerprint of their contents), so a stored copy is always right.
        runtimeCaching: [
          {
            urlPattern: ({ sameOrigin, url }) => sameOrigin && url.pathname.startsWith("/assets/"),
            handler: "CacheFirst",
            options: { cacheName: "filmboard-extras", expiration: { maxEntries: 300 } },
          },
        ],
        // Any page URL (e.g. /ideas/abc/timeline) opens index.html from the cache,
        // and React Router then shows the right screen. This is what makes deep
        // links work offline.
        navigateFallback: "/index.html",
        // Remove caches left by older versions of the app.
        cleanupOutdatedCaches: true,
        // Note: requests to Supabase are deliberately NOT cached here. Your data
        // lives in the on-device database instead (see src/data/).
      },
    }),
  ],
});
