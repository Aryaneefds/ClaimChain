import { Routes, Route, Navigate } from 'react-router-dom';
import { useEffect } from 'react';
import { useAuthStore } from './stores/authStore';

// Public pages
import ClaimListPage from './pages/public/ClaimListPage';
import ClaimDetailPage from './pages/public/ClaimDetailPage';
import SourcesPage from './pages/public/SourcesPage';

// Admin pages
import LoginPage from './pages/admin/LoginPage';
import AdminDashboard from './pages/admin/AdminDashboard';
import ClaimFormPage from './pages/admin/ClaimFormPage';
import CorrectionFormPage from './pages/admin/CorrectionFormPage';
import EventLogPage from './pages/admin/EventLogPage';

// Layout components
import PublicLayout from './components/shared/PublicLayout';
import AdminLayout from './components/shared/AdminLayout';

function ProtectedRoute({ children }: { children: React.ReactNode }) {
  const { admin, checkAuth } = useAuthStore();

  useEffect(() => {
    checkAuth();
  }, [checkAuth]);

  if (!admin) {
    return <Navigate to="/admin/login" replace />;
  }

  return <>{children}</>;
}

function App() {
  return (
    <Routes>
      {/* Public Routes */}
      <Route element={<PublicLayout />}>
        <Route path="/" element={<ClaimListPage />} />
        <Route path="/claims/:id" element={<ClaimDetailPage />} />
        <Route path="/sources" element={<SourcesPage />} />
      </Route>

      {/* Admin Routes */}
      <Route path="/admin/login" element={<LoginPage />} />

      <Route
        path="/admin"
        element={
          <ProtectedRoute>
            <AdminLayout />
          </ProtectedRoute>
        }
      >
        <Route index element={<AdminDashboard />} />
        <Route path="claims/new" element={<ClaimFormPage />} />
        <Route path="corrections/new" element={<CorrectionFormPage />} />
        <Route path="events" element={<EventLogPage />} />
      </Route>
    </Routes>
  );
}

export default App;
