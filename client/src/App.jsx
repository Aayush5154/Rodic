import { Navigate, Route, Routes } from 'react-router-dom';
import Layout from './components/Layout';
import { ProtectedRoute, RequireRole } from './components/ProtectedRoute';
import { EmptyState } from './components/ui';
import { WorkspaceProvider } from './context/WorkspaceContext';
import AdminAuditPage from './pages/AuditPage';
import AdminPackagesPage from './pages/AdminPackagesPage';
import AdminUsersPage from './pages/AdminUsersPage';
import DashboardPage from './pages/DashboardPage';
import LoginPage from './pages/LoginPage';
import NewRfiPage from './pages/NewRfiPage';
import PlansPage from './pages/PlansPage';
import RfiDetailPage from './pages/RfiDetailPage';
import RfiListPage from './pages/RfiListPage';
import StripPage from './pages/StripPage';
import StuckPage from './pages/StuckPage';

function NotFoundPage() {
  return (
    <EmptyState
      title="Page not found"
      description="The page you opened does not exist. Use the navigation to continue."
    />
  );
}

export default function App() {
  return (
    <Routes>
      <Route path="/login" element={<LoginPage />} />
      <Route
        element={
          <ProtectedRoute>
            <WorkspaceProvider>
              <Layout />
            </WorkspaceProvider>
          </ProtectedRoute>
        }
      >
        <Route index element={<DashboardPage />} />
        <Route path="/rfis" element={<RfiListPage />} />
        <Route path="/rfis/new" element={<NewRfiPage />} />
        <Route path="/rfis/:id" element={<RfiDetailPage />} />
        <Route path="/strip" element={<StripPage />} />
        <Route path="/stuck" element={<StuckPage />} />
        <Route
          path="/plans"
          element={
            <RequireRole roles={['Project Manager', 'Admin']}>
              <PlansPage />
            </RequireRole>
          }
        />
        <Route
          path="/admin/packages"
          element={
            <RequireRole roles={['Admin']}>
              <AdminPackagesPage />
            </RequireRole>
          }
        />
        <Route
          path="/admin/users"
          element={
            <RequireRole roles={['Admin']}>
              <AdminUsersPage />
            </RequireRole>
          }
        />
        <Route
          path="/admin/audit"
          element={
            <RequireRole roles={['Admin']}>
              <AdminAuditPage />
            </RequireRole>
          }
        />
        <Route path="*" element={<NotFoundPage />} />
      </Route>
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
