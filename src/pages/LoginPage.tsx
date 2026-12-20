// File: LoginPage.tsx
// Email and password sign-in. FilmBoard has a single account (yours), which
// you create once in the Supabase dashboard (see the README), so there is no
// "sign up" button. There is a "forgot password" link that emails a reset link.

import { useState, type FormEvent } from "react";
import { Navigate, useLocation, useNavigate } from "react-router-dom";
import { useAuth } from "../auth/AuthProvider.tsx";
import { isSupabaseConfigured } from "../lib/supabase.ts";

export default function LoginPage() {
  const { userId, signIn, sendPasswordReset } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  // Where to go after logging in: the page you tried to open, or your ideas.
  const from = (location.state as { from?: string } | null)?.from ?? "/";

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false); // disables the button while a request runs
  const [message, setMessage] = useState<{ text: string; isError: boolean } | null>(null);

  // Already logged in? Skip this page.
  if (userId) return <Navigate to={from} replace />;

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    const error = await signIn(email, password);
    setBusy(false);
    if (error) setMessage({ text: error, isError: true });
    else navigate(from, { replace: true });
  }

  async function handleForgot() {
    if (!email.trim()) {
      setMessage({ text: "Type your email first, then press this again.", isError: true });
      return;
    }
    setBusy(true);
    const error = await sendPasswordReset(email);
    setBusy(false);
    setMessage(error ? { text: error, isError: true } : { text: "Check your email for a reset link.", isError: false });
  }

  return (
    <div className="login">
      <h1 className="login-title on-paper">FilmBoard</h1>
      <form className="card stack login-card" onSubmit={handleSubmit}>
        {!isSupabaseConfigured ? (
          <p className="error-text">
            This copy of FilmBoard isn't connected to Supabase yet. Add your settings to .env.local (see the README).
          </p>
        ) : null}

        <label className="field">
          <span>Email</span>
          <input
            className="input"
            type="email"
            autoComplete="email" // lets the phone suggest your saved email
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
          />
        </label>
        <label className="field">
          <span>Password</span>
          <input
            className="input"
            type="password"
            autoComplete="current-password" // lets the phone fill in your saved password
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
          />
        </label>

        {/* role="alert" makes screen readers announce the message when it appears */}
        {message ? (
          <p role="alert" className={message.isError ? "error-text" : "muted"}>
            {message.text}
          </p>
        ) : null}

        <button type="submit" className="button button-primary" disabled={busy}>
          {busy ? "Signing in..." : "Sign in"}
        </button>
        <button type="button" className="link-button" onClick={handleForgot} disabled={busy}>
          Forgot password?
        </button>
      </form>
    </div>
  );
}
