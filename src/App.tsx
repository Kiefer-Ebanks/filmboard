// File: App.tsx
// The top-level component. It draws the doodle background and decides
// which screen to show for each URL (this is called routing).
//
// URL map:
//   /                       your ideas
//   /new                    start a new idea
//   /inbox                  loose notes waiting to be filed (phase 1)
//   /settings               account, sync and install help
//   /ideas/:ideaId          one idea's overview
//   /ideas/:ideaId/roadmap  ...and its other sections (see layout/sections.ts)

import { BrowserRouter, Route, Routes } from "react-router-dom";
import DoodleBackground from "./components/DoodleBackground.tsx";
import UpdateBanner from "./components/UpdateBanner.tsx";
import AppShell from "./layout/AppShell.tsx";
import { IDEA_SECTIONS } from "./layout/sections.ts";
import ComingSoonPage from "./pages/ComingSoonPage.tsx";
import IdeaOverviewPage from "./pages/IdeaOverviewPage.tsx";
import IdeasPage from "./pages/IdeasPage.tsx";
import NewIdeaPage from "./pages/NewIdeaPage.tsx";
import NotFoundPage from "./pages/NotFoundPage.tsx";

export default function App() {
  return (
    <BrowserRouter>
      <DoodleBackground />
      <UpdateBanner />
      <Routes>
        {/* Every route nested here is drawn inside the AppShell's <Outlet /> */}
        <Route element={<AppShell />}>
          <Route index element={<IdeasPage />} />
          <Route path="new" element={<NewIdeaPage />} />
          <Route path="inbox" element={<ComingSoonPage title="Inbox" phase={1} />} />
          <Route path="settings" element={<ComingSoonPage title="Settings" phase={0} />} />
          <Route path="ideas/:ideaId">
            {/* One route per idea section; the overview is the "index" (empty path) */}
            {IDEA_SECTIONS.map((s) =>
              s.path === "" ? (
                <Route key="overview" index element={<IdeaOverviewPage />} />
              ) : (
                <Route key={s.path} path={s.path} element={<ComingSoonPage title={s.label} phase={s.phase} />} />
              ),
            )}
          </Route>
          <Route path="*" element={<NotFoundPage />} />
        </Route>
      </Routes>
    </BrowserRouter>
  );
}
