import { lazy, Suspense } from 'react';
import { Routes, Route } from 'react-router-dom';
import PublicLayout from '../components/layout/PublicLayout';
import ProtectedRoute from './ProtectedRoute';
import { OWNER_LOGIN_PATH } from './routePaths';
import {
  DashboardShellFallback,
  PublicDetailFallback,
} from './RouteChunkFallback';

// Public — kept eager for homepage and owner login
import HomePage from '../pages/HomePage';
import LoginPage from '../pages/LoginPage';
import NotFoundPage from '../pages/NotFoundPage';

const BlogDetailPage = lazy(() => import('../pages/BlogDetailPage'));
const ProjectDetailPage = lazy(() => import('../pages/ProjectDetailPage'));

const DashboardLayout = lazy(() => import('../components/dashboard/DashboardLayout'));
const DashboardOverviewPage = lazy(() => import('../pages/dashboard/DashboardOverviewPage'));
const DashboardPostsPage = lazy(() => import('../pages/dashboard/DashboardPostsPage'));
const DashboardPostEditorPage = lazy(() => import('../pages/dashboard/DashboardPostEditorPage'));
const DashboardProjectsPage = lazy(() => import('../pages/dashboard/DashboardProjectsPage'));
const DashboardSkillsPage = lazy(() => import('../pages/dashboard/DashboardSkillsPage'));
const DashboardExperiencePage = lazy(() => import('../pages/dashboard/DashboardExperiencePage'));
const DashboardTaxonomyPage = lazy(() => import('../pages/dashboard/DashboardTaxonomyPage'));
const DashboardCommentsPage = lazy(() => import('../pages/dashboard/DashboardCommentsPage'));
const DashboardMessagesPage = lazy(() => import('../pages/dashboard/DashboardMessagesPage'));
const DashboardProfilePage = lazy(() => import('../pages/dashboard/DashboardProfilePage'));
const DashboardAccountSettingsPage = lazy(
  () => import('../pages/dashboard/DashboardAccountSettingsPage'),
);
const DashboardAvailabilityPage = lazy(
  () => import('../pages/dashboard/DashboardAvailabilityPage'),
);

export function AppRoutes() {
  return (
    <Routes>
      {/* ── Public layout ───────────────────────────────────────────── */}
      <Route element={<PublicLayout />}>
        <Route path="/" element={<HomePage />} />

        <Route
          path="/blog/:slug"
          element={(
            <Suspense fallback={<PublicDetailFallback />}>
              <BlogDetailPage />
            </Suspense>
          )}
        />
        <Route
          path="/projects/:slug"
          element={(
            <Suspense fallback={<PublicDetailFallback />}>
              <ProjectDetailPage />
            </Suspense>
          )}
        />

        <Route path={OWNER_LOGIN_PATH} element={<LoginPage />} />

        <Route path="*" element={<NotFoundPage />} />
      </Route>

      {/* ── Protected dashboard (owner only) ─────────────────────────── */}
      <Route
        path="/dashboard"
        element={(
          <ProtectedRoute>
            <Suspense fallback={<DashboardShellFallback />}>
              <DashboardLayout />
            </Suspense>
          </ProtectedRoute>
        )}
      >
        <Route index element={<DashboardOverviewPage />} />
        <Route path="posts" element={<DashboardPostsPage />} />
        <Route path="posts/new" element={<DashboardPostEditorPage />} />
        <Route path="posts/:slug/edit" element={<DashboardPostEditorPage />} />
        <Route path="projects" element={<DashboardProjectsPage />} />
        <Route path="skills" element={<DashboardSkillsPage />} />
        <Route path="experience" element={<DashboardExperiencePage />} />
        <Route path="taxonomy" element={<DashboardTaxonomyPage />} />
        <Route path="comments" element={<DashboardCommentsPage />} />
        <Route path="messages" element={<DashboardMessagesPage />} />
        <Route path="profile" element={<DashboardProfilePage />} />
        <Route path="availability" element={<DashboardAvailabilityPage />} />
        <Route path="account" element={<DashboardAccountSettingsPage />} />
      </Route>
    </Routes>
  );
}

export default AppRoutes;