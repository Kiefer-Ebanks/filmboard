// File: vitest.config.ts
// Settings for the automated tests (run with `npm test`).
// "fake-indexeddb/auto" gives the tests an in-memory IndexedDB, because Node
// (where tests run) doesn't have the browser's database built in.

import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    environment: "node",
    setupFiles: ["fake-indexeddb/auto"],
  },
});
