// File: NewNotePage.tsx
// Opened by the "New note" shortcut on the installed app's icon: the quick add
// form on its own page. Saving sends the note to the Inbox and shows it there.

import { useNavigate } from "react-router-dom";
import { QuickAddForm } from "../layout/QuickAddButton.tsx";

export default function NewNotePage() {
  const navigate = useNavigate();
  return (
    <section className="page">
      <h1 className="page-title on-paper">New note</h1>
      <div className="card">
        <QuickAddForm ideaId={undefined} onDone={() => navigate("/inbox", { replace: true })} />
      </div>
    </section>
  );
}
