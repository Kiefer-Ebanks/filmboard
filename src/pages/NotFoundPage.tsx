// File: NotFoundPage.tsx
// Shown when the URL doesn't match any screen.

import { Link } from "react-router-dom";

export default function NotFoundPage() {
  return (
    <section className="page">
      <div className="card stack">
        <h1 className="page-title">Page not found</h1>
        <Link to="/">Back to your ideas</Link>
      </div>
    </section>
  );
}
