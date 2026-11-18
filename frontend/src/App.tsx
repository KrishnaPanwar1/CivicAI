import { useEffect } from 'react';
import { Navigate, Route, Routes } from 'react-router-dom';
import type { Session } from '@supabase/supabase-js';
import { AxiosError } from 'axios';
import { Toaster } from 'react-hot-toast';
import { fetchApplicationProfile } from './services/auth';
import { supabase } from './lib/supabase';
import { useAuthStore } from './stores/authStore';
import LandingPage from './pages/LandingPage';
import LoginPage from './pages/LoginPage';
import ReportPage from './pages/ReportPage';
import TrackPage from './pages/TrackPage';
import PublicTransparencyPage from './pages/PublicTransparencyPage';
import UnifiedPortalPage from './pages/UnifiedPortalPage';
import CitizenPortalPage from './pages/CitizenPortalPage';
import StaffPortalPage from './pages/StaffPortalPage';
import AdminCommandCenterPage from './pages/AdminCommandCenterPage';
import NotFoundPage from './pages/NotFoundPage';
import AskCivicAIChat from './components/chat/AskCivicAIChat';

type ProtectedRouteProps = {
  allowedRoles: string[];
  children: React.ReactNode;
};

function ProtectedRoute({ allowedRoles, children }: ProtectedRouteProps) {
  const { user, isLoading } = useAuthStore();
  if (isLoading) {
    return <div className="min-h-screen bg-[#F8FAFC] dark:bg-navy" aria-busy="true" />;
  }
  if (!user) return <Navigate to="/login" replace />;
  if (!allowedRoles.includes(user.role)) {
    return <Navigate to={user.role === 'citizen' ? '/citizen' : '/municipal-console'} replace />;
  }
  return children;
}

function AuthSessionBootstrap() {
  const setUser = useAuthStore((state) => state.setUser);
  const logout = useAuthStore((state) => state.logout);
  const setLoading = useAuthStore((state) => state.setLoading);

  useEffect(() => {
    const client = supabase;
    if (!client) {
      setLoading(false);
      return;
    }

    let active = true;
    let activeToken: string | null = null;

    const syncSession = async (session: Session | null) => {
      if (!active) return;
      const accessToken = session?.access_token ?? null;
      if (!accessToken) {
        activeToken = null;
        logout();
        return;
      }
      if (activeToken === accessToken) return;
      activeToken = accessToken;

      try {
        const user = await fetchApplicationProfile(accessToken);
        if (active && activeToken === accessToken) setUser(user);
      } catch (error) {
        if (!active || activeToken !== accessToken) return;
        setLoading(false);
        if (error instanceof AxiosError && error.response?.status === 401) {
          activeToken = null;
          logout();
          await client.auth.signOut();
        }
      }
    };

    const { data: { subscription } } = client.auth.onAuthStateChange((_event, session) => {
      void syncSession(session);
    });

    void client.auth.getSession().then(({ data, error }) => {
      if (error) {
        setLoading(false);
        return;
      }
      return syncSession(data.session);
    });

    return () => {
      active = false;
      subscription.unsubscribe();
    };
  }, [logout, setLoading, setUser]);

  return null;
}

function App() {
  return (
    <>
      <AuthSessionBootstrap />
      <Toaster
        position="top-right"
        toastOptions={{
          duration: 4000,
          style: {
            fontFamily: 'Manrope, system-ui, sans-serif',
            borderRadius: '12px',
          },
        }}
      />
      <Routes>
        {/* Portal 1: Citizen & Public Portal */}
        <Route path="/" element={<LandingPage />} />
        <Route path="/report" element={<ReportPage />} />
        <Route path="/track" element={<TrackPage />} />
        <Route path="/track/:trackingId" element={<TrackPage />} />
        <Route path="/transparency" element={<PublicTransparencyPage />} />
        <Route path="/citizen" element={<CitizenPortalPage />} />
        <Route path="/my-complaints" element={<CitizenPortalPage />} />

        {/* Dedicated municipal staff URL (Admin, Officer, Worker) */}
        <Route path="/municipal-console" element={<StaffPortalPage />} />
        <Route path="/staff" element={<StaffPortalPage />} />

        {/* Admin and public transparency routes */}
        <Route
          path="/admin"
          element={
            <ProtectedRoute allowedRoles={['admin']}>
              <AdminCommandCenterPage />
            </ProtectedRoute>
          }
        />
        <Route path="/portal" element={<PublicTransparencyPage />} />

        {/* Legacy / Direct Routes */}
        <Route path="/login" element={<LoginPage />} />
        <Route
          path="/unified"
          element={
            <ProtectedRoute allowedRoles={['admin', 'officer', 'field_worker']}>
              <UnifiedPortalPage />
            </ProtectedRoute>
          }
        />
        <Route path="*" element={<NotFoundPage />} />
      </Routes>
      <AskCivicAIChat />
    </>
  );
}

export default App;
