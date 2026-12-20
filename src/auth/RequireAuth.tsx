// File: RequireAuth.tsx
// Guards the signed-in part of the app. If nobody is logged in it sends you
// to /login, and remembers where you were going so login can bring you back.

import type { ReactNode } from "react";
import { Navigate, useLocation } from "react-router-dom";
import { useAuth } from "./AuthProvider.tsx";

export default function RequireAuth({ children }: { children: ReactNode }) {
  const { loading, userId } = useAuth();
  const location = useLocation();

  if (loading) return null; // a split second while we check the saved login
  if (!userId) return <Navigate to="/login" replace state={{ from: location.pathname }} />;
  return children;
}
