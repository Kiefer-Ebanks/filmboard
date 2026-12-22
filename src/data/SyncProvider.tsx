// File: SyncProvider.tsx
// Decides WHEN to sync and shares the sync status with the screens.
// (sync.ts decides HOW to sync.)
//
// A sync runs:
//   - when you open the app (after login),
//   - a couple of seconds after you change something (the outbox grows),
//   - when the device comes back online,
//   - when you switch back to the app from another app or tab,
//   - every minute while the app is open, to pick up changes from other devices.
// Only one sync runs at a time; if another is asked for meanwhile, it runs right after.

import { useLiveQuery } from "dexie-react-hooks";
import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import { useAuth } from "../auth/AuthProvider.tsx";
import { isSupabaseConfigured } from "../lib/supabase.ts";
import { db } from "./db.ts";
import { supabaseRemote } from "./remoteSupabase.ts";
import { syncOnce } from "./sync.ts";

// What the sync badge shows.
export type SyncStatus =
  | "off" // not connected to Supabase (no settings) or not logged in online
  | "offline" // no internet; changes wait in the outbox
  | "syncing"
  | "synced" // everything is in the cloud
  | "error"; // the last attempt failed; it will retry

type SyncState = {
  status: SyncStatus;
  pending: number; // changes waiting in the outbox
  lastSyncAt: string | null;
  lastError: string | null;
  syncNow: () => void;
};

const SyncContext = createContext<SyncState | null>(null);

const CHANGE_DELAY_MS = 2_000; // wait this long after an edit, so typing doesn't sync every key
const INTERVAL_MS = 60_000;

export function SyncProvider({ children }: { children: ReactNode }) {
  const { session } = useAuth();
  const [online, setOnline] = useState(navigator.onLine);
  const [running, setRunning] = useState(false);
  const [lastError, setLastError] = useState<string | null>(null);

  // Live values from the device database: they update by themselves.
  const pending = useLiveQuery(() => db.outbox.count(), [], 0);
  const lastSyncAt = useLiveQuery(async () => (await db.meta.get("lastSyncAt"))?.value ?? null, [], null);

  // useRef holds values that change without redrawing the screen.
  const inFlight = useRef(false); // a sync is running right now
  const again = useRef(false); // another sync was asked for during the current one

  const canSync = isSupabaseConfigured && Boolean(session) && online;

  const run = useCallback(async () => {
    if (!canSync) return;
    if (inFlight.current) {
      again.current = true; // run once more when the current sync finishes
      return;
    }
    inFlight.current = true;
    setRunning(true);
    try {
      do {
        again.current = false;
        await syncOnce(supabaseRemote);
      } while (again.current);
      setLastError(null);
    } catch (error) {
      // Nothing is lost: the outbox keeps the changes and the next trigger retries.
      setLastError(error instanceof Error ? error.message : String(error));
    } finally {
      inFlight.current = false;
      setRunning(false);
    }
  }, [canSync]);

  // Track online/offline.
  useEffect(() => {
    const goOnline = () => setOnline(true);
    const goOffline = () => setOnline(false);
    window.addEventListener("online", goOnline);
    window.addEventListener("offline", goOffline);
    return () => {
      window.removeEventListener("online", goOnline);
      window.removeEventListener("offline", goOffline);
    };
  }, []);

  // Sync on start, when we come online or log in (run changes when canSync does),
  // when the app comes back to the front, and every minute.
  useEffect(() => {
    // setTimeout 0 = "right after this render", so the first sync doesn't
    // update state in the middle of React drawing the screen.
    const first = window.setTimeout(run, 0);
    const onVisible = () => {
      if (document.visibilityState === "visible") run();
    };
    document.addEventListener("visibilitychange", onVisible);
    const timer = window.setInterval(run, INTERVAL_MS);
    return () => {
      document.removeEventListener("visibilitychange", onVisible);
      window.clearTimeout(first);
      window.clearInterval(timer);
    };
  }, [run]);

  // Sync shortly after local changes.
  useEffect(() => {
    if (pending === 0) return;
    const timer = window.setTimeout(run, CHANGE_DELAY_MS);
    return () => window.clearTimeout(timer); // restarts the wait if you keep typing
  }, [pending, run]);

  // Work out the single status word for the badge.
  let status: SyncStatus;
  if (!isSupabaseConfigured || (!session && online)) status = "off";
  else if (!online) status = "offline";
  else if (running) status = "syncing";
  else if (lastError) status = "error";
  else status = pending > 0 ? "syncing" : "synced";

  return (
    <SyncContext.Provider value={{ status, pending, lastSyncAt, lastError, syncNow: run }}>
      {children}
    </SyncContext.Provider>
  );
}

// Read the sync status from any component inside <SyncProvider>.
// eslint-disable-next-line react-refresh/only-export-components
export function useSync(): SyncState {
  const value = useContext(SyncContext);
  if (!value) throw new Error("useSync must be used inside <SyncProvider>");
  return value;
}
