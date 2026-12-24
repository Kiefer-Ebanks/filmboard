// File: SnapshotsSheet.tsx
// A draft's history: save a snapshot of it as it is now (before a big
// rewrite), and see the ones saved before. Each one can be compared with
// the draft now, or the draft can go back to it.

import { useState } from "react";
import type { Script } from "../data/db.ts";
import { deleteSnapshot, takeSnapshot, useSnapshots } from "../data/revisions.ts";
import Sheet from "./Sheet.tsx";

// "24 Dec, 07:15"
const when = (iso: string) =>
  new Date(iso).toLocaleString(undefined, { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });

export default function SnapshotsSheet({
  open,
  script,
  onClose,
  onCompare,
  onRestore,
}: {
  open: boolean;
  script: Script;
  onClose: () => void;
  onCompare: (snapshotId: string) => void;
  onRestore: (snapshotId: string) => void;
}) {
  const snapshots = useSnapshots(script.id);
  const [name, setName] = useState("");

  return (
    <Sheet open={open} onClose={onClose} title={`History of “${script.title || "Untitled"}”`}>
      <form
        className="stack"
        onSubmit={async (e) => {
          e.preventDefault();
          await takeSnapshot(script, name || `Snapshot ${(snapshots?.length ?? 0) + 1}`);
          setName("");
        }}
      >
        <p className="small muted">
          Save a snapshot before a big rewrite. You can compare the draft with it later, or go back to it.
        </p>
        <div className="button-row">
          <input
            className="input snapshot-name"
            value={name}
            placeholder="Name it, e.g. Before cutting the fight"
            aria-label="Snapshot name"
            onChange={(e) => setName(e.target.value)}
          />
          <button type="submit" className="button button-primary">
            Save a snapshot
          </button>
        </div>
      </form>

      {snapshots && snapshots.length > 0 ? (
        <ul className="snapshot-list">
          {snapshots.map((snapshot) => (
            <li key={snapshot.id} className="snapshot-row">
              <div>
                <strong>{snapshot.name}</strong>
                <div className="small muted">{when(snapshot.createdAt)}</div>
              </div>
              <div className="button-row">
                <button type="button" className="button" onClick={() => onCompare(snapshot.id)}>
                  Compare
                </button>
                <button type="button" className="button" onClick={() => onRestore(snapshot.id)}>
                  Go back to this
                </button>
                <button
                  type="button"
                  className="icon-button"
                  aria-label={`Delete ${snapshot.name}`}
                  onClick={() => deleteSnapshot(snapshot.id)}
                >
                  ×
                </button>
              </div>
            </li>
          ))}
        </ul>
      ) : (
        <p className="small muted">No snapshots yet.</p>
      )}
    </Sheet>
  );
}
