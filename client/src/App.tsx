import { lazy, Suspense, type ReactNode } from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { AccessibilityProvider } from './context/AccessibilityContext';
import { ToastProvider } from './context/ToastContext';
import { AuthProvider, useAuth } from './context/AuthContext';
import { SocketProvider } from './context/SocketContext';
import { AppShell } from './components/layout/AppShell';
import { ErrorBoundary, Skeleton } from './components/ui';

// Eager public landing for fast LCP
import { LandingPage } from './pages/public/LandingPage';
import { AboutPage } from './pages/public/AboutPage';
import { VerifyCertificatePage } from './pages/public/VerifyCertificatePage';
import { PublicProfilePage } from './pages/public/PublicProfilePage';
import { LoginPage } from './pages/auth/LoginPage';
import { RegisterPage } from './pages/auth/RegisterPage';

// Route-level code splitting for authenticated modules
const DashboardPage = lazy(() => import('./pages/app/DashboardPage').then((m) => ({ default: m.DashboardPage })));
const AcademicsPage = lazy(() => import('./pages/app/AcademicsPage').then((m) => ({ default: m.AcademicsPage })));
const TimetablePage = lazy(() => import('./pages/app/TimetablePage').then((m) => ({ default: m.TimetablePage })));
const EventsPage = lazy(() => import('./pages/app/EventsPage').then((m) => ({ default: m.EventsPage })));
const RadarPage = lazy(() => import('./pages/app/RadarPage').then((m) => ({ default: m.RadarPage })));
const PassportPage = lazy(() => import('./pages/app/PassportPage').then((m) => ({ default: m.PassportPage })));
const ProjectsPage = lazy(() => import('./pages/app/ProjectsPage').then((m) => ({ default: m.ProjectsPage })));
const CommunityPage = lazy(() => import('./pages/app/CommunityPage').then((m) => ({ default: m.CommunityPage })));
const HelpdeskPage = lazy(() => import('./pages/app/HelpdeskPage').then((m) => ({ default: m.HelpdeskPage })));
const PulsePage = lazy(() => import('./pages/app/PulsePage').then((m) => ({ default: m.PulsePage })));
const ServicesPage = lazy(() => import('./pages/app/ServicesPage').then((m) => ({ default: m.ServicesPage })));
const CampusMapPage = lazy(() => import('./pages/app/CampusMapPage').then((m) => ({ default: m.CampusMapPage })));
const KnowledgeHubPage = lazy(() => import('./pages/app/KnowledgeHubPage').then((m) => ({ default: m.KnowledgeHubPage })));
const FeedbackPage = lazy(() => import('./pages/app/FeedbackPage').then((m) => ({ default: m.FeedbackPage })));
const EmergencyPage = lazy(() => import('./pages/app/EmergencyPage').then((m) => ({ default: m.EmergencyPage })));
const SettingsPage = lazy(() => import('./pages/app/SettingsPage').then((m) => ({ default: m.SettingsPage })));
const AdminPage = lazy(() => import('./pages/app/AdminPage').then((m) => ({ default: m.AdminPage })));

const queryClient = new QueryClient({
  defaultOptions: { queries: { staleTime: 30_000, retry: 1 } },
});

const PageFallback = () => (
  <div className="space-y-4">
    <Skeleton className="h-12 w-72" />
    <Skeleton className="h-64 w-full" />
  </div>
);

const ProtectedRoute = ({ children, adminOnly = false }: { children: ReactNode; adminOnly?: boolean }) => {
  const { user, loading } = useAuth();
  if (loading) {
    return (
      <div className="min-h-screen bg-[#070b14] flex items-center justify-center p-6">
        <Skeleton className="h-12 w-56" />
      </div>
    );
  }
  if (!user) return <Navigate to="/login" replace />;
  if (adminOnly && !['DEPARTMENT_ADMIN', 'ADMIN', 'SUPER_ADMIN'].includes(user.role)) {
    return <Navigate to="/app" replace />;
  }
  return (
    <AppShell>
      <Suspense fallback={<PageFallback />}>{children}</Suspense>
    </AppShell>
  );
};

export function App() {
  return (
    <ErrorBoundary>
      <QueryClientProvider client={queryClient}>
        <AccessibilityProvider>
          <ToastProvider>
            <AuthProvider>
              <SocketProvider>
                <BrowserRouter>
                  <Routes>
                    {/* Public Routes */}
                    <Route path="/" element={<LandingPage />} />
                    <Route path="/about" element={<AboutPage />} />
                    <Route path="/verify" element={<VerifyCertificatePage />} />
                    <Route path="/profile/:institutionalId" element={<PublicProfilePage />} />
                    <Route path="/login" element={<LoginPage />} />
                    <Route path="/register" element={<RegisterPage />} />

                    {/* Authenticated Campus Ecosystem Routes */}
                    <Route path="/app" element={<ProtectedRoute><DashboardPage /></ProtectedRoute>} />
                    <Route path="/app/academics" element={<ProtectedRoute><AcademicsPage /></ProtectedRoute>} />
                    <Route path="/app/timetable" element={<ProtectedRoute><TimetablePage /></ProtectedRoute>} />
                    <Route path="/app/events" element={<ProtectedRoute><EventsPage /></ProtectedRoute>} />
                    <Route path="/app/radar" element={<ProtectedRoute><RadarPage /></ProtectedRoute>} />
                    <Route path="/app/passport" element={<ProtectedRoute><PassportPage /></ProtectedRoute>} />
                    <Route path="/app/projects" element={<ProtectedRoute><ProjectsPage /></ProtectedRoute>} />
                    <Route path="/app/community" element={<ProtectedRoute><CommunityPage /></ProtectedRoute>} />
                    <Route path="/app/helpdesk" element={<ProtectedRoute><HelpdeskPage /></ProtectedRoute>} />
                    <Route path="/app/pulse" element={<ProtectedRoute><PulsePage /></ProtectedRoute>} />
                    <Route path="/app/services" element={<ProtectedRoute><ServicesPage /></ProtectedRoute>} />
                    <Route path="/app/map" element={<ProtectedRoute><CampusMapPage /></ProtectedRoute>} />
                    <Route path="/app/knowledge" element={<ProtectedRoute><KnowledgeHubPage /></ProtectedRoute>} />
                    <Route path="/app/feedback" element={<ProtectedRoute><FeedbackPage /></ProtectedRoute>} />
                    <Route path="/app/emergency" element={<ProtectedRoute><EmergencyPage /></ProtectedRoute>} />
                    <Route path="/app/settings" element={<ProtectedRoute><SettingsPage /></ProtectedRoute>} />
                    <Route path="/app/admin" element={<ProtectedRoute adminOnly><AdminPage /></ProtectedRoute>} />

                    <Route path="*" element={<Navigate to="/" replace />} />
                  </Routes>
                </BrowserRouter>
              </SocketProvider>
            </AuthProvider>
          </ToastProvider>
        </AccessibilityProvider>
      </QueryClientProvider>
    </ErrorBoundary>
  );
}

export default App;
