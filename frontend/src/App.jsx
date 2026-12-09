import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext';
import { ToastProvider } from './components/ToastProvider';
import { ProtectedRoute } from './components/ProtectedRoute';
import AppLayout from './layouts/AppLayout';

import LandingPage from './pages/LandingPage';
import LoginPage from './pages/LoginPage';
import RegisterPage from './pages/RegisterPage';
import DashboardPage from './pages/DashboardPage';
import ReportLostPage from './pages/ReportLostPage';
import ReportFoundPage from './pages/ReportFoundPage';
import BrowseItemsPage from './pages/BrowseItemsPage';
import AiMatchingPage from './pages/AiMatchingPage';
import VerificationPage from './pages/VerificationPage';
import NotificationsPage from './pages/NotificationsPage';
import MyReportsPage from './pages/MyReportsPage';
import RecoveryTrackingPage from './pages/RecoveryTrackingPage';
import ProfilePage from './pages/ProfilePage';
import SettingsPage from './pages/SettingsPage';
import AdminPage from './pages/AdminPage';

function WithShell({ children }) {
  return (
    <ProtectedRoute>
      <AppLayout>{children}</AppLayout>
    </ProtectedRoute>
  );
}

export default function App() {
  return (
    <BrowserRouter>
      <ToastProvider>
        <AuthProvider>
          <Routes>
            <Route path="/" element={<LandingPage />} />
            <Route path="/login" element={<LoginPage />} />
            <Route path="/register" element={<RegisterPage />} />

            <Route path="/dashboard" element={<WithShell><DashboardPage /></WithShell>} />
            <Route path="/report-lost" element={<WithShell><ReportLostPage /></WithShell>} />
            <Route path="/report-found" element={<WithShell><ReportFoundPage /></WithShell>} />
            <Route path="/browse" element={<WithShell><BrowseItemsPage /></WithShell>} />
            <Route path="/matches" element={<WithShell><AiMatchingPage /></WithShell>} />
            <Route path="/verification/:matchId" element={<WithShell><VerificationPage /></WithShell>} />
            <Route path="/notifications" element={<WithShell><NotificationsPage /></WithShell>} />
            <Route path="/my-reports" element={<WithShell><MyReportsPage /></WithShell>} />
            <Route path="/recovery" element={<WithShell><RecoveryTrackingPage /></WithShell>} />
            <Route path="/profile" element={<WithShell><ProfilePage /></WithShell>} />
            <Route path="/settings" element={<WithShell><SettingsPage /></WithShell>} />

            <Route
              path="/admin"
              element={
                <ProtectedRoute requireAdmin>
                  <AppLayout>
                    <AdminPage />
                  </AppLayout>
                </ProtectedRoute>
              }
            />

            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </AuthProvider>
      </ToastProvider>
    </BrowserRouter>
  );
}
