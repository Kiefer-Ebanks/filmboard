// File: AppShell.tsx
// The frame around every signed-in screen. One component serves both layouts:
//
//   Phone (narrower than 900px)          Desktop (900px and wider)
//   +------------------------+           +---------+----------------------+
//   | top bar                |           | sidebar | top bar          [+] |
//   |                        |           |         |                      |
//   | page content           |           |         | page content         |
//   |                        |           |         |                      |
//   | tab bar  ... [+] ...   |           |         |                      |
//   +------------------------+           +---------+----------------------+
//
// Both the tab bar and the sidebar are always rendered; CSS (in index.css)
// hides the one that doesn't fit the screen. That keeps this file simple and
// avoids layout jumps while JavaScript loads.
//
// The quick add (+) button lives inside the bars, never floating over content.

import { Outlet, useMatch } from "react-router-dom";
import { SyncProvider } from "../data/SyncProvider.tsx";
import Sidebar from "./Sidebar.tsx";
import TabBar from "./TabBar.tsx";
import TopBar from "./TopBar.tsx";

export default function AppShell() {
  // useMatch tells us if the URL is inside an idea, and gives us its id.
  // The "*" means "and anything after it", e.g. /ideas/abc/timeline.
  const ideaMatch = useMatch("/ideas/:ideaId/*");
  const ideaId = ideaMatch?.params.ideaId;

  return (
    // SyncProvider starts syncing once you're signed in, and lets the
    // sync badge and Settings read the sync status.
    <SyncProvider>
      <div className="shell">
        <Sidebar ideaId={ideaId} />
        <div className="shell-main">
          <TopBar ideaId={ideaId} />
          {/* <Outlet /> is where React Router draws the current page */}
          <main className="shell-content">
            <Outlet />
          </main>
          <TabBar ideaId={ideaId} />
        </div>
      </div>
    </SyncProvider>
  );
}
