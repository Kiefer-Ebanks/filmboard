// File: SettingsPage.tsx
// Your account, sync details, password change and how to install the app.

import { useState, type FormEvent } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "../auth/AuthProvider.tsx";
import { useSync, type SyncStatus } from "../data/SyncProvider.tsx";
import { isSupabaseConfigured, supabase } from "../lib/supabase.ts";

// A plain-English sentence for each sync status.
const STATUS_TEXT: Record<SyncStatus, string> = {
  off: "Not syncing. Your work is saved on this device only.",
  offline: "You're offline. Changes are saved on this device and will sync when you're back online.",
  syncing: "Syncing your changes...",
  synced: "Everything is synced.",
  error: "The last sync didn't work. It will try again by itself.",
};

// Turns an ISO time into something like "20 Dec, 21:58".
function formatTime(iso: string | null) {
  if (!iso) return "never";
  return new Date(iso).toLocaleString(undefined, {
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  });
}

// True when the app was opened from the home screen rather than in a browser tab.
const isInstalled =
  window.matchMedia("(display-mode: standalone)").matches ||
  // Older iPhones report this instead of display-mode.
  (navigator as Navigator & { standalone?: boolean }).standalone === true;

export default function SettingsPage() {
  const { email, signOut } = useAuth();
  const { status, pending, lastSyncAt, lastError, syncNow } = useSync();
  const navigate = useNavigate();

  const [newPassword, setNewPassword] = useState("");
  const [passwordMessage, setPasswordMessage] = useState<string | null>(null);

  async function handleSignOut() {
    // Signing out empties this device, so warn if some changes haven't reached the cloud.
    if (pending > 0 && !window.confirm(`${pending} change(s) haven't synced yet and will be lost. Sign out anyway?`)) {
      return;
    }
    await signOut();
    navigate("/login", { replace: true });
  }

  async function handlePassword(event: FormEvent) {
    event.preventDefault();
    const { error } = await supabase.auth.updateUser({ password: newPassword });
    setPasswordMessage(error ? error.message : "Password changed.");
    if (!error) setNewPassword("");
  }

  return (
    <section className="page">
      <h1 className="page-title on-paper">Settings</h1>

      <div className="card stack">
        <h2 className="card-title">Sync</h2>
        <p>{STATUS_TEXT[status]}</p>
        <p className="muted">
          Last synced: {formatTime(lastSyncAt)} · Waiting to send: {pending}
        </p>
        {lastError ? <p className="error-text">{lastError}</p> : null}
        <button type="button" className="button" onClick={syncNow} disabled={status === "offline" || status === "off"}>
          Sync now
        </button>
      </div>

      <div className="card stack">
        <h2 className="card-title">Account</h2>
        <p>Signed in as {email ?? "unknown"}</p>
        {/* Password and sign-out only make sense once Supabase is connected */}
        {isSupabaseConfigured ? (
          <>
            <form className="stack" onSubmit={handlePassword}>
              <label className="field">
                <span>New password</span>
                <input
                  className="input"
                  type="password"
                  autoComplete="new-password"
                  minLength={8}
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                />
              </label>
              {passwordMessage ? <p role="status">{passwordMessage}</p> : null}
              <button type="submit" className="button" disabled={newPassword.length < 8 || status === "offline"}>
                Change password
              </button>
            </form>
            <button type="button" className="button" onClick={handleSignOut}>
              Sign out
            </button>
          </>
        ) : null}
      </div>

      <div className="card stack">
        <h2 className="card-title">Install FilmBoard</h2>
        {isInstalled ? (
          <p>FilmBoard is installed on this device.</p>
        ) : (
          <>
            <p>Install it so it opens like an app, works offline, and keeps your work safe on the device.</p>
            <p>
              <strong>iPhone or iPad:</strong> open this page in Safari, tap the Share button, then{" "}
              <strong>Add to Home Screen</strong>.
            </p>
            <p>
              <strong>Android:</strong> in Chrome, open the ⋮ menu and tap <strong>Install app</strong>.
            </p>
            <p>
              <strong>Mac or Windows:</strong> in Chrome or Edge, click the install icon at the right of the address
              bar. In Safari on a Mac, choose File, then <strong>Add to Dock</strong>.
            </p>
          </>
        )}
      </div>
    </section>
  );
}
