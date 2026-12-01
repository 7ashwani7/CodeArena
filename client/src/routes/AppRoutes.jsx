import { lazy, Suspense } from 'react';
import { Routes, Route } from 'react-router-dom';
import { HomePage } from '../pages/HomePage/HomePage';
import { ProtectedRoute } from '../components/common/ProtectedRoute/ProtectedRoute';
import { AdminRoute } from '../components/common/AdminRoute/AdminRoute';

const ProblemsPage = lazy(() =>
  import('../pages/ProblemsPage/ProblemsPage').then((m) => ({ default: m.ProblemsPage }))
);
const ProblemDetailPage = lazy(() =>
  import('../pages/ProblemDetailPage/ProblemDetailPage').then((m) => ({
    default: m.ProblemDetailPage
  }))
);
const LoginPage = lazy(() =>
  import('../pages/LoginPage/LoginPage').then((m) => ({ default: m.LoginPage }))
);
const RegisterPage = lazy(() =>
  import('../pages/RegisterPage/RegisterPage').then((m) => ({ default: m.RegisterPage }))
);
const DashboardPage = lazy(() =>
  import('../pages/DashboardPage/DashboardPage').then((m) => ({ default: m.DashboardPage }))
);
const BookmarksPage = lazy(() =>
  import('../pages/BookmarksPage/BookmarksPage').then((m) => ({ default: m.BookmarksPage }))
);
const ProfilePage = lazy(() =>
  import('../pages/ProfilePage/ProfilePage').then((m) => ({ default: m.ProfilePage }))
);
const AdminPage = lazy(() =>
  import('../pages/AdminPage/AdminPage').then((m) => ({ default: m.AdminPage }))
);
const NotFoundPage = lazy(() =>
  import('../pages/NotFoundPage/NotFoundPage').then((m) => ({ default: m.NotFoundPage }))
);

function RouteLoadingFallback() {
  return (
    <div
      style={{
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        minHeight: '45vh',
        color: 'var(--color-text-muted)',
        fontSize: '0.875rem'
      }}
      role="status"
      aria-live="polite"
    >
      Loading workspace...
    </div>
  );
}

export function AppRoutes({ healthState }) {
  return (
    <Suspense fallback={<RouteLoadingFallback />}>
      <Routes>
        <Route path="/" element={<HomePage healthState={healthState} />} />
        <Route path="/problems" element={<ProblemsPage />} />
        <Route path="/problems/:slug" element={<ProblemDetailPage />} />
        <Route path="/problems/*" element={<ProblemDetailPage invalidPath />} />
        <Route path="/login" element={<LoginPage />} />
        <Route path="/register" element={<RegisterPage />} />
        <Route
          path="/dashboard"
          element={
            <ProtectedRoute>
              <DashboardPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/bookmarks"
          element={
            <ProtectedRoute>
              <BookmarksPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/saved"
          element={
            <ProtectedRoute>
              <BookmarksPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/profile"
          element={
            <ProtectedRoute>
              <ProfilePage />
            </ProtectedRoute>
          }
        />
        <Route path="/u/:username" element={<ProfilePage publicMode />} />
        <Route path="/users/:username" element={<ProfilePage publicMode />} />
        <Route
          path="/admin"
          element={
            <AdminRoute>
              <AdminPage />
            </AdminRoute>
          }
        />
        <Route path="*" element={<NotFoundPage />} />
      </Routes>
    </Suspense>
  );
}

