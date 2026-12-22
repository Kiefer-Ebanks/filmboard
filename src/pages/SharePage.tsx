// File: SharePage.tsx
// Receives things shared from other apps. When FilmBoard is installed on
// Android (or as a desktop app in Chrome/Edge), it appears in the Share menu.
// Sharing a link or some text opens /share?title=...&text=...&url=..., and this
// page saves it as an Inbox note, then shows the Inbox.
// (iPhone doesn't let web apps join the Share menu yet; use + there.)
// The address format comes from "share_target" in vite.config.ts.

import { useEffect, useRef } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { createNote } from "../data/notes.ts";

export default function SharePage() {
  const [params] = useSearchParams();
  const navigate = useNavigate();
  // React runs effects twice in development; this makes sure we save only once.
  const saved = useRef(false);

  useEffect(() => {
    if (saved.current) return;
    saved.current = true;
    // Apps fill in different fields, so join whatever arrived, one per line.
    const body = [params.get("title"), params.get("text"), params.get("url")]
      .map((part) => part?.trim())
      .filter(Boolean)
      .join("\n");
    const save = body ? createNote(body) : Promise.resolve();
    save.then(() => navigate("/inbox", { replace: true }));
  }, [params, navigate]);

  return (
    <section className="page">
      <p className="muted on-paper">Saving to your Inbox...</p>
    </section>
  );
}
