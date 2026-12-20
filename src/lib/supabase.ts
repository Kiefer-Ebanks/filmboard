// File: supabase.ts
// Creates the one Supabase client the whole app shares. Supabase is our
// backend: the cloud database, the login system and (later) photo storage.
//
// The two settings come from environment variables (see .env.example):
//   VITE_SUPABASE_URL              - your project's address
//   VITE_SUPABASE_PUBLISHABLE_KEY  - the public key (safe to ship in the app)
// Vite only exposes variables that start with VITE_ to the browser code.

import { createClient } from "@supabase/supabase-js";

const url = import.meta.env.VITE_SUPABASE_URL as string | undefined;
const publishableKey = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY as string | undefined;

// True when both settings are filled in. Without them the app still runs
// fully offline on this device, and the login screen explains what's missing.
export const isSupabaseConfigured = Boolean(url && publishableKey);

export const supabase = createClient(
  // Placeholder values keep createClient from throwing when unconfigured;
  // nothing is sent anywhere because sync and login check isSupabaseConfigured first.
  url ?? "http://localhost",
  publishableKey ?? "missing-key",
  {
    auth: {
      persistSession: true, // stay logged in after closing the app
      autoRefreshToken: true, // quietly renew the login before it expires
      detectSessionInUrl: true, // finish a password-reset link when it opens the app
    },
  },
);
