// File: SyncBadge.tsx
// A small cloud icon in the top bar that tells you whether your work is
// safely in the cloud. Tapping it opens Settings, which shows the details.

import { Link } from "react-router-dom";
import { useSync, type SyncStatus } from "../data/SyncProvider.tsx";
import Icon from "./Icon.tsx";

// The words read out by screen readers and shown as a tooltip.
const LABELS: Record<SyncStatus, string> = {
  off: "Not syncing: saved on this device only",
  offline: "Offline: changes are saved on this device and will sync later",
  syncing: "Syncing",
  synced: "All changes synced",
  error: "Sync problem: will retry",
};

export default function SyncBadge() {
  const { status, pending } = useSync();
  const label = pending > 0 && status !== "synced" ? `${LABELS[status]} (${pending} waiting)` : LABELS[status];

  return (
    <Link to="/settings" className={`button icon-button sync-badge sync-${status}`} aria-label={label} title={label}>
      <Icon name={status === "offline" || status === "off" ? "cloudOff" : "cloud"} />
      {/* A small dot shows there are changes still waiting to sync */}
      {pending > 0 ? <span className="sync-dot" aria-hidden="true" /> : null}
    </Link>
  );
}
