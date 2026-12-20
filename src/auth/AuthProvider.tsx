// File: AuthProvider.tsx
// Keeps track of who is logged in and shares it with every screen.
// Wrap the app in <AuthProvider>, then any component can call useAuth().
//
// Offline logins: Supabase remembers your login on the device. If you open the
// app with no signal and the login can't be renewed, we still let you in when
// this device was signed in before (we remember your user id in db.meta), so
// you can keep writing. Sync waits until you're back online.

import type { Session } from "@supabase/supabase-js";
import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import { db } from "../data/db.ts";
import { isSupabaseConfigured, supabase } from "../lib/supabase.ts";

type AuthState = {
  loading: boolean; // true until we know whether you're logged in
  session: Session | null; // Supabase login details, null when logged out or offline
  userId: string | null; // your user id; also set when offline using the remembered one
  email: string | null;
  signIn: (email: string, password: string) => Promise<string | null>; // returns an error message or null
  sendPasswordReset: (email: string) => Promise<string | null>;
  signOut: () => Promise<void>;
};

const AuthContext = createContext<AuthState | null>(null);

// Remember (or forget) who last signed in on this device.
async function rememberUser(session: Session | null) {
  if (!session) return;
  const previous = (await db.meta.get("userId"))?.value;
  // A different account signing in on this device: clear the old account's
  // data first so the two never mix.
  if (previous && previous !== session.user.id) {
    await clearDeviceData();
  }
  await db.meta.bulkPut([
    { key: "userId", value: session.user.id },
    { key: "email", value: session.user.email ?? "" },
  ]);
}

// Empty every table on this device (used on sign-out and account switch).
async function clearDeviceData() {
  await db.transaction("rw", db.tables, async () => {
    await Promise.all(db.tables.map((table) => table.clear()));
  });
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [loading, setLoading] = useState(true);
  const [session, setSession] = useState<Session | null>(null);
  const [offlineUser, setOfflineUser] = useState<{ id: string; email: string } | null>(null);

  useEffect(() => {
    let cancelled = false;

    async function start() {
      // 1. Ask Supabase for the saved login (works offline; it reads device storage).
      const { data } = isSupabaseConfigured ? await supabase.auth.getSession() : { data: { session: null } };
      // 2. Also read who was signed in on this device last time.
      const [id, email] = await Promise.all([db.meta.get("userId"), db.meta.get("email")]);
      if (cancelled) return;
      setSession(data.session);
      if (id) setOfflineUser({ id: id.value, email: email?.value ?? "" });
      await rememberUser(data.session);
      setLoading(false);
    }
    start();

    // 3. Listen for logins, logouts and token renewals from now on.
    const { data: listener } = supabase.auth.onAuthStateChange((_event, newSession) => {
      setSession(newSession);
      if (newSession) {
        setOfflineUser({ id: newSession.user.id, email: newSession.user.email ?? "" });
        // setTimeout: Supabase asks us not to run other async work inside this callback.
        setTimeout(() => rememberUser(newSession), 0);
      }
    });

    return () => {
      cancelled = true;
      listener.subscription.unsubscribe();
    };
  }, []);

  async function signIn(email: string, password: string) {
    if (!isSupabaseConfigured) return "FilmBoard isn't connected to Supabase yet (see the README).";
    const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
    return error ? error.message : null;
  }

  async function sendPasswordReset(email: string) {
    if (!isSupabaseConfigured) return "FilmBoard isn't connected to Supabase yet (see the README).";
    // The email's link opens the app's settings page, where you can set a new password.
    const { error } = await supabase.auth.resetPasswordForEmail(email.trim(), {
      redirectTo: `${window.location.origin}/settings`,
    });
    return error ? error.message : null;
  }

  async function signOut() {
    await supabase.auth.signOut();
    await clearDeviceData(); // your ideas stay safe in Supabase; this just empties this device
    setSession(null);
    setOfflineUser(null);
  }

  // Use the live login when we have one; otherwise fall back to the remembered
  // user, but only while the device is offline. Online with no login means the
  // login really ended, so the app sends you back to the sign-in screen.
  const fallback = !session && !navigator.onLine ? offlineUser : null;
  // Before Supabase is set up (no .env.local yet) there's nothing to log in to,
  // so the app runs in "this device only" mode and you can still try it out.
  const deviceOnly = !isSupabaseConfigured ? { id: "device-only", email: "Not connected (this device only)" } : null;
  const value: AuthState = {
    loading,
    session,
    userId: session?.user.id ?? fallback?.id ?? deviceOnly?.id ?? null,
    email: session?.user.email ?? fallback?.email ?? deviceOnly?.email ?? null,
    signIn,
    sendPasswordReset,
    signOut,
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

// Read the login state from any component inside <AuthProvider>.
// eslint-disable-next-line react-refresh/only-export-components
export function useAuth(): AuthState {
  const value = useContext(AuthContext);
  if (!value) throw new Error("useAuth must be used inside <AuthProvider>");
  return value;
}
