// File: App.tsx
// The top-level component. It draws the doodle background and decides
// which screen to show for each URL (this is called routing).
//
// URL map:
//   /login                  sign in (the only page you can see logged out)
//   /                       your ideas
//   /new                    start a new idea
//   /note                   jot a note (the app icon's "New note" shortcut)
//   /share                  receives things shared from other apps
//   /inbox                  loose notes waiting to be filed
//   /settings               account, sync and install help
//   /ideas/:ideaId          one idea's overview
//   /ideas/:ideaId/roadmap  ...and its other sections (see layout/sections.ts)

import { BrowserRouter, Route, Routes } from "react-router-dom";
import { AuthProvider } from "./auth/AuthProvider.tsx";
import RequireAuth from "./auth/RequireAuth.tsx";
import DoodleBackground from "./components/DoodleBackground.tsx";
import UpdateBanner from "./components/UpdateBanner.tsx";
import AppShell from "./layout/AppShell.tsx";
import { IDEA_SECTIONS } from "./layout/sections.ts";
import ArcsPage from "./pages/ArcsPage.tsx";
import CastPage from "./pages/CastPage.tsx";
import CharacterPage from "./pages/CharacterPage.tsx";
import ComingSoonPage from "./pages/ComingSoonPage.tsx";
import IdeaOverviewPage from "./pages/IdeaOverviewPage.tsx";
import IdeasPage from "./pages/IdeasPage.tsx";
import InboxPage from "./pages/InboxPage.tsx";
import LoginPage from "./pages/LoginPage.tsx";
import MoodBoardPage from "./pages/MoodBoardPage.tsx";
import NewIdeaPage from "./pages/NewIdeaPage.tsx";
import NewNotePage from "./pages/NewNotePage.tsx";
import RelationshipsPage from "./pages/RelationshipsPage.tsx";
import NotFoundPage from "./pages/NotFoundPage.tsx";
import ProductionPage from "./pages/ProductionPage.tsx";
import RevisionsPage from "./pages/RevisionsPage.tsx";
import RoadmapPage from "./pages/RoadmapPage.tsx";
import LocationsPage from "./pages/LocationsPage.tsx";
import ScenePage from "./pages/ScenePage.tsx";
import ScenesPage from "./pages/ScenesPage.tsx";
import StoryOrderPage from "./pages/StoryOrderPage.tsx";
import ThreadsPage from "./pages/ThreadsPage.tsx";
import WholeScriptPage from "./pages/WholeScriptPage.tsx";
import SettingsPage from "./pages/SettingsPage.tsx";
import SharePage from "./pages/SharePage.tsx";
import TimelinePage from "./pages/TimelinePage.tsx";

export default function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <DoodleBackground />
        <UpdateBanner />
        <Routes>
          <Route path="login" element={<LoginPage />} />
          {/* Every route nested here needs a login and is drawn inside the AppShell's <Outlet /> */}
          <Route
            element={
              <RequireAuth>
                <AppShell />
              </RequireAuth>
            }
          >
            <Route index element={<IdeasPage />} />
            <Route path="new" element={<NewIdeaPage />} />
            <Route path="note" element={<NewNotePage />} />
            <Route path="share" element={<SharePage />} />
            <Route path="inbox" element={<InboxPage />} />
            <Route path="settings" element={<SettingsPage />} />
            <Route path="ideas/:ideaId">
              {/* One route per idea section; the overview is the "index" (empty path) */}
              {IDEA_SECTIONS.map((s) =>
                s.path === "" ? (
                  <Route key="overview" index element={<IdeaOverviewPage />} />
                ) : s.path === "roadmap" ? (
                  <Route key="roadmap" path="roadmap" element={<RoadmapPage />} />
                ) : s.path === "timeline" ? (
                  <Route key="timeline" path="timeline" element={<TimelinePage />} />
                ) : s.path === "production" ? (
                  <Route key="production" path="production" element={<ProductionPage />} />
                ) : s.path === "revisions" ? (
                  <Route key="revisions" path="revisions" element={<RevisionsPage />} />
                ) : s.path === "mood" ? (
                  <Route key="mood" path="mood" element={<MoodBoardPage />} />
                ) : s.path === "cast" ? (
                  // The cast has a list, a profile per character, and two more views.
                  <Route key="cast" path="cast">
                    <Route index element={<CastPage />} />
                    <Route path="c/:characterId" element={<CharacterPage />} />
                    <Route path="arcs" element={<ArcsPage />} />
                    <Route path="relationships" element={<RelationshipsPage />} />
                  </Route>
                ) : s.path === "scenes" ? (
                  // Scenes: the corkboard, one page per scene, and four more views.
                  <Route key="scenes" path="scenes">
                    <Route index element={<ScenesPage />} />
                    <Route path="s/:sceneId" element={<ScenePage />} />
                    <Route path="order" element={<StoryOrderPage />} />
                    <Route path="locations" element={<LocationsPage />} />
                    <Route path="threads" element={<ThreadsPage />} />
                    <Route path="script" element={<WholeScriptPage />} />
                  </Route>
                ) : (
                  <Route key={s.path} path={s.path} element={<ComingSoonPage title={s.label} phase={s.phase} />} />
                ),
              )}
            </Route>
            <Route path="*" element={<NotFoundPage />} />
          </Route>
        </Routes>
      </AuthProvider>
    </BrowserRouter>
  );
}
