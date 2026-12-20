// File: App.tsx
// The top-level component. For now it shows the doodle background and the app name;
// later commits add routing, login and the app shell here.

import DoodleBackground from "./components/DoodleBackground.tsx";

export default function App() {
  return (
    <>
      <DoodleBackground />
      {/* position: relative puts the content above the fixed background */}
      <main style={{ position: "relative", padding: 16 }}>
        <div className="card">
          <h1>FilmBoard</h1>
        </div>
      </main>
    </>
  );
}
