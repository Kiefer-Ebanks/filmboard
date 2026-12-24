// File: SearchPalette.tsx
// The "search everything" box. Open it with the search button in the top
// bar, or with Ctrl-K (Cmd-K on a Mac) from anywhere on desktop.
//
// Type to search (see data/search.ts). Up and down arrows move through the
// results, Enter opens one, Escape closes the box.

import { useEffect, useRef, useState, type KeyboardEvent } from "react";
import { useNavigate } from "react-router-dom";
import { searchEverything, type SearchKind, type SearchResult } from "../data/search.ts";
import Icon from "./Icon.tsx";
import Sheet from "./Sheet.tsx";

const KIND_LABEL: Record<SearchKind, string> = {
  idea: "Idea",
  character: "Character",
  scene: "Scene",
  location: "Location",
  event: "Event",
  beat: "Beat",
  note: "Note",
};

// The search button for the top bar. It owns the palette and the shortcut.
export default function SearchButton() {
  const [open, setOpen] = useState(false);

  // Ctrl-K / Cmd-K opens (or closes) search from anywhere.
  useEffect(() => {
    function onKey(e: globalThis.KeyboardEvent) {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setOpen((current) => !current);
      }
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  return (
    <>
      <button
        type="button"
        className="button icon-button"
        aria-label="Search everything (Ctrl K)"
        title="Search everything (Ctrl K)"
        onClick={() => setOpen(true)}
      >
        <Icon name="search" />
      </button>
      <Sheet open={open} onClose={() => setOpen(false)} title="Search everything">
        {/* Only mounted while open, so it starts empty each time */}
        {open ? <SearchPalette onDone={() => setOpen(false)} /> : null}
      </Sheet>
    </>
  );
}

function SearchPalette({ onDone }: { onDone: () => void }) {
  const navigate = useNavigate();
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<SearchResult[]>([]);
  const [active, setActive] = useState(0); // the highlighted result
  const input = useRef<HTMLInputElement>(null);

  // Put the cursor in the box. The sheet's dialog moves focus to its first
  // button as it opens, so wait a frame and take it back.
  useEffect(() => {
    const frame = requestAnimationFrame(() => input.current?.focus());
    return () => cancelAnimationFrame(frame);
  }, []);

  // Search as you type. `stale` stops a slow earlier search from
  // overwriting the results of a newer one.
  useEffect(() => {
    let stale = false;
    searchEverything(query).then((found) => {
      if (stale) return;
      setResults(found);
      setActive(0);
    });
    return () => {
      stale = true;
    };
  }, [query]);

  function go(result: SearchResult) {
    onDone();
    navigate(result.to);
  }

  function onKeyDown(e: KeyboardEvent<HTMLInputElement>) {
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setActive((i) => Math.min(results.length - 1, i + 1));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setActive((i) => Math.max(0, i - 1));
    } else if (e.key === "Enter" && results[active]) {
      e.preventDefault();
      go(results[active]);
    }
  }

  return (
    <div className="stack search">
      <input
        ref={input}
        autoFocus
        className="input"
        type="search"
        value={query}
        placeholder="Ideas, characters, scenes, events, notes…"
        aria-label="Search"
        aria-controls="search-results"
        aria-activedescendant={results[active] ? `search-${results[active].id}` : undefined}
        onChange={(e) => setQuery(e.target.value)}
        onKeyDown={onKeyDown}
      />
      {query.trim() && results.length === 0 ? <p className="muted">Nothing found.</p> : null}
      <ul id="search-results" className="search-results" role="listbox">
        {results.map((result, i) => (
          <li
            key={`${result.kind}-${result.id}`}
            id={`search-${result.id}`}
            role="option"
            aria-selected={i === active}
            className={i === active ? "active" : ""}
            onMouseEnter={() => setActive(i)}
            onClick={() => go(result)}
          >
            <span className="search-kind">{KIND_LABEL[result.kind]}</span>
            <span className="search-text">
              <strong>{result.title || "(untitled)"}</strong>
              {result.detail ? <span className="muted small">{result.detail}</span> : null}
            </span>
            {result.ideaTitle ? <span className="search-idea muted small">{result.ideaTitle}</span> : null}
          </li>
        ))}
      </ul>
    </div>
  );
}
