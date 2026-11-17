import { Routes, Route } from 'react-router-dom';
import { Toaster } from 'react-hot-toast';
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

function App() {
  return (
    <>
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
        <Route path="/admin" element={<AdminCommandCenterPage />} />
        <Route path="/portal" element={<PublicTransparencyPage />} />

        {/* Legacy / Direct Routes */}
        <Route path="/login" element={<LoginPage />} />
        <Route path="/unified" element={<UnifiedPortalPage />} />
        <Route path="*" element={<NotFoundPage />} />
      </Routes>
      <AskCivicAIChat />
    </>
  );
}

export default App;
