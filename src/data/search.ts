// File: search.ts
// "Search everything": finds ideas, characters, scenes, locations, events, beats and notes
// whose text contains what you typed. It all runs on the device (the data
// is already there), so it works offline and answers as you type.

import { db } from "./db.ts";

export type SearchKind = "idea" | "character" | "scene" | "location" | "event" | "beat" | "note";

export type SearchResult = {
  kind: SearchKind;
  id: string;
  title: string; // the main line shown
  detail: string; // a bit of the matching text, or where it lives
  ideaTitle: string; // which idea it's in ("" for loose Inbox notes)
  to: string; // where tapping it goes
};

// Lowercase, with accents removed, so "cafe" finds "Café".
function fold(text: string): string {
  return text
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();
}

// A short piece of `text` around the first match, so you can see why it matched.
function snippet(text: string, query: string): string {
  const at = fold(text).indexOf(query);
  if (at < 0) return "";
  const start = Math.max(0, at - 30);
  return (start > 0 ? "…" : "") + text.slice(start, at + query.length + 60).trim();
}

// Does any of these fields contain every word of the query? Returns the
// first field with the first word in it, for the snippet; null = no match.
function matches(fields: string[], words: string[]): string | null {
  const all = fold(fields.join(" \n "));
  if (!words.every((word) => all.includes(word))) return null;
  return fields.find((field) => fold(field).includes(words[0])) ?? "";
}

// Search everything for `query`. At most `limit` results, ideas first,
// then characters, scenes, locations, events, beats and notes.
export async function searchEverything(query: string, limit = 40): Promise<SearchResult[]> {
  const folded = fold(query.trim());
  if (!folded) return [];
  const words = folded.split(/\s+/);
  const live = <T extends { deleted: 0 | 1 }>(rows: T[]) => rows.filter((row) => row.deleted === 0);
  const [ideas, characters, events, beats, notes, scenes, locations] = await Promise.all([
    db.ideas.toArray().then(live),
    db.characters.toArray().then(live),
    db.events.toArray().then(live),
    db.beats.toArray().then(live),
    db.notes.toArray().then(live),
    db.scenes.toArray().then(live),
    db.locations.toArray().then(live),
  ]);
  const ideaTitle = new Map(ideas.map((idea) => [idea.id, idea.title]));
  const results: SearchResult[] = [];
  // Keep a match, unless it belongs to an idea that's been deleted
  // (ideaId null = a loose Inbox note, which is always kept).
  const add = (ideaId: string | null, result: Omit<SearchResult, "detail">, hit: string | null, fallback: string) => {
    if (hit === null || (ideaId !== null && !ideaTitle.has(ideaId))) return;
    // Show the matching text, unless it's just the title again.
    const detail = hit === result.title ? "" : snippet(hit, words[0]);
    results.push({ ...result, detail: detail || fallback });
  };

  for (const idea of ideas) {
    const hit = matches([idea.title, idea.logline, idea.theme, idea.genre, idea.centralQuestion], words);
    add(
      idea.id,
      { kind: "idea", id: idea.id, title: idea.title, ideaTitle: "", to: `/ideas/${idea.id}` },
      hit,
      idea.logline,
    );
  }
  for (const c of characters) {
    const fields = [c.name, c.role, c.description, c.want, c.need, c.flaw, c.secret, c.voice, c.arcStart, c.arcEnd];
    add(
      c.ideaId,
      {
        kind: "character",
        id: c.id,
        title: c.name,
        ideaTitle: ideaTitle.get(c.ideaId) ?? "",
        to: `/ideas/${c.ideaId}/cast/c/${c.id}`,
      },
      matches(fields, words),
      c.role,
    );
  }
  for (const s of scenes) {
    add(
      s.ideaId,
      {
        kind: "scene",
        id: s.id,
        title: s.title,
        ideaTitle: ideaTitle.get(s.ideaId) ?? "",
        to: `/ideas/${s.ideaId}/scenes/s/${s.id}`,
      },
      matches([s.title, s.summary, s.whyItMatters], words),
      "",
    );
  }
  for (const l of locations) {
    add(
      l.ideaId,
      {
        kind: "location",
        id: l.id,
        title: l.name,
        ideaTitle: ideaTitle.get(l.ideaId) ?? "",
        to: `/ideas/${l.ideaId}/scenes/locations`,
      },
      matches([l.name, l.description], words),
      l.setting,
    );
  }
  for (const e of events) {
    add(
      e.ideaId,
      {
        kind: "event",
        id: e.id,
        title: e.title,
        ideaTitle: ideaTitle.get(e.ideaId) ?? "",
        to: `/ideas/${e.ideaId}/timeline`,
      },
      matches([e.title, e.summary, e.storyTime], words),
      e.storyTime,
    );
  }
  for (const b of beats) {
    add(
      b.ideaId,
      {
        kind: "beat",
        id: b.id,
        title: b.title,
        ideaTitle: ideaTitle.get(b.ideaId) ?? "",
        to: `/ideas/${b.ideaId}/roadmap`,
      },
      matches([b.title, b.summary], words),
      b.act,
    );
  }
  for (const n of notes) {
    const firstLine = n.body.split("\n")[0].slice(0, 80);
    add(
      n.ideaId,
      {
        kind: "note",
        id: n.id,
        title: firstLine,
        ideaTitle: n.ideaId ? (ideaTitle.get(n.ideaId) ?? "") : "",
        to: n.ideaId ? `/ideas/${n.ideaId}` : "/inbox",
      },
      matches([n.body], words),
      "",
    );
  }
  return results.slice(0, limit);
}
