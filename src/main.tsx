// File: main.tsx
// Entry point of the app. Vite loads this file first (see index.html),
// and it mounts the <App /> component into the #root div.

import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import "./index.css";
import App from "./App.tsx";

// Ask the browser to treat FilmBoard's on-device data as important, so it isn't
// cleared to free up space. Browsers may say no; the app works either way.
navigator.storage?.persist?.().catch(() => {});

createRoot(document.getElementById("root")!).render(
  // StrictMode runs extra checks in development only (it renders twice to catch bugs).
  <StrictMode>
    <App />
  </StrictMode>,
);
