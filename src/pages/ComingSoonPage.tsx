// File: ComingSoonPage.tsx
// A placeholder for screens that a later build phase fills in.
// It says which phase, so you can see the roadmap from inside the app.

export default function ComingSoonPage({ title, phase }: { title: string; phase: number }) {
  return (
    <section className="page">
      <div className="card stack">
        <h1 className="page-title">{title}</h1>
        <p className="muted">This screen arrives in phase {phase} of the build.</p>
      </div>
    </section>
  );
}
