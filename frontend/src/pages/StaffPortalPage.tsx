import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  Shield,
  Briefcase,
  Wrench,
  Lock,
  LogOut,
  ArrowRight,
  Eye,
  EyeOff,
  UserCheck,
} from 'lucide-react';
import api from '../services/api';
import { useAuthStore } from '../stores/authStore';
import toast from 'react-hot-toast';

// Embedded Role Views
import AdminCommandCenterPage from './AdminCommandCenterPage';
import OfficerQueuePage from './OfficerQueuePage';
import FieldWorkerPage from './FieldWorkerPage';

export default function StaffPortalPage() {
  const navigate = useNavigate();
  const { user, isAuthenticated, login, logout } = useAuthStore();
  const [emailInput, setEmailInput] = useState('');
  const [passwordInput, setPasswordInput] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [isLoading, setIsLoading] = useState(false);

  // 1-Click Role Login Handlers
  const handleRoleLogin = async (roleEmail: string, roleName: string) => {
    setIsLoading(true);
    try {
      const { data } = await api.post('/auth/login', {
        email: roleEmail,
        password: 'password123',
      });
      const { data: userProfile } = await api.get('/auth/me', {
        headers: { Authorization: `Bearer ${data.access_token}` },
      });
      login(userProfile, data.access_token, data.refresh_token);
      toast.success(`Authenticated as ${roleName} (${userProfile.role.toUpperCase()})`);
    } catch {
      toast.error(`Authentication as ${roleName} failed`);
    } finally {
      setIsLoading(false);
    }
  };

  const handleCustomLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!emailInput || !passwordInput) return;
    setIsLoading(true);
    try {
      const { data } = await api.post('/auth/login', {
        email: emailInput,
        password: passwordInput,
      });
      const { data: userProfile } = await api.get('/auth/me', {
        headers: { Authorization: `Bearer ${data.access_token}` },
      });

      if (userProfile.role === 'citizen') {
        toast.error('This portal is restricted to municipal staff (Admin, Officer, Worker). Redirecting to Citizen Portal...');
        navigate('/citizen');
        return;
      }

      login(userProfile, data.access_token, data.refresh_token);
      toast.success(`Welcome ${userProfile.full_name}! Role: ${userProfile.role.toUpperCase()}`);
    } catch (err: any) {
      toast.error(err.response?.data?.detail || 'Invalid staff credentials');
    } finally {
      setIsLoading(false);
    }
  };

  const isStaffAuthenticated =
    isAuthenticated &&
    user &&
    (user.role === 'admin' || user.role === 'officer' || user.role === 'field_worker');

  // ── 1. STAFF GATEWAY LOGIN SCREEN (Appears first when not logged in) ──
  if (!isStaffAuthenticated) {
    return (
      <div className="min-h-screen bg-[#070D18] text-white font-sans flex flex-col justify-between selection:bg-amber-500 selection:text-black">
        {/* Top Minimal Bar */}
        <div className="max-w-6xl mx-auto w-full px-4 sm:px-6 py-6 flex items-center justify-between">
          <Link to="/" className="flex items-center gap-3 group">
            <img
              src="/logo.png"
              alt="CivicAI"
              className="w-10 h-10 rounded-xl object-cover shadow-md border border-white/10 bg-white"
            />
            <div>
              <span className="font-heading font-black text-xl text-white tracking-tight block leading-tight">
                CivicAI
              </span>
              <span className="text-[10px] font-bold text-amber-400 tracking-wider uppercase block font-mono">
                Dehradun Municipal Corporation
              </span>
            </div>
          </Link>

          <Link
            to="/"
            className="text-xs font-bold text-gray-400 hover:text-white transition flex items-center gap-1"
          >
            ← Public Portal
          </Link>
        </div>

        {/* Center Gateway Login Card */}
        <div className="max-w-xl mx-auto w-full px-4 sm:px-6 my-auto py-8">
          <div className="bg-[#0B1528] rounded-3xl p-6 sm:p-9 border border-navy-400/60 shadow-2xl space-y-6">
            <div className="text-center space-y-2">
              <div className="w-14 h-14 rounded-2xl bg-amber-500/10 text-amber-400 border border-amber-500/20 flex items-center justify-center mx-auto shadow-inner">
                <Lock className="w-7 h-7" />
              </div>
              <h1 className="font-heading font-extrabold text-2xl sm:text-3xl text-white tracking-tight">
                Staff & Administration Gateway
              </h1>
              <p className="text-xs text-gray-400 max-w-sm mx-auto leading-relaxed">
                Choose your official role to access authorized city tools. Interfaces adapt dynamically to your credentials.
              </p>

              {isAuthenticated && user?.role === 'citizen' && (
                <div className="p-3 rounded-xl bg-amber-500/15 border border-amber-500/30 text-amber-300 text-xs text-left flex items-start gap-2">
                  <Shield className="w-4 h-4 flex-shrink-0 mt-0.5 text-amber-400" />
                  <div>
                    <span className="font-bold">Citizen Account Detected:</span> You are logged in as a citizen. Municipal tools require staff credentials. Select a staff role below or{' '}
                    <Link to="/citizen" className="text-white underline font-bold">
                      go to your Citizen Dashboard →
                    </Link>
                  </div>
                </div>
              )}
            </div>

            {/* ── 3 DISTINCT ROLE LOGIN OPTIONS ── */}
            <div className="space-y-3 pt-2">
              <span className="text-[11px] font-bold uppercase tracking-wider text-gray-400 block text-center font-mono">
                Select Department Role:
              </span>

              {/* Option 1: Admin Login */}
              <button
                type="button"
                onClick={() => handleRoleLogin('admin@civicai.gov.in', 'City Administrator')}
                disabled={isLoading}
                className="w-full p-4 rounded-2xl bg-[#0F2038] hover:bg-[#152B4D] border border-amber-500/30 hover:border-amber-400 transition flex items-center justify-between text-left group shadow-sm"
              >
                <div className="flex items-center gap-3.5">
                  <div className="w-11 h-11 rounded-xl bg-amber-500/15 text-amber-400 flex items-center justify-center border border-amber-500/25">
                    <Shield className="w-6 h-6" />
                  </div>
                  <div>
                    <div className="font-heading font-bold text-sm text-white flex items-center gap-2">
                      City Administrator
                      <span className="text-[9px] bg-amber-500/20 text-amber-300 px-2 py-0.5 rounded font-mono font-bold uppercase">
                        Full Command
                      </span>
                    </div>
                    <div className="text-xs text-gray-400 font-mono mt-0.5">
                      admin@civicai.gov.in
                    </div>
                  </div>
                </div>
                <div className="w-8 h-8 rounded-lg bg-white/5 text-gray-400 group-hover:text-white group-hover:bg-amber-500/20 flex items-center justify-center transition">
                  <ArrowRight className="w-4 h-4" />
                </div>
              </button>

              {/* Option 2: Officer Login */}
              <button
                type="button"
                onClick={() => handleRoleLogin('officer@civicai.gov.in', 'Nodal Officer')}
                disabled={isLoading}
                className="w-full p-4 rounded-2xl bg-[#0F2038] hover:bg-[#152B4D] border border-blue-500/30 hover:border-blue-400 transition flex items-center justify-between text-left group shadow-sm"
              >
                <div className="flex items-center gap-3.5">
                  <div className="w-11 h-11 rounded-xl bg-blue-500/15 text-blue-400 flex items-center justify-center border border-blue-500/25">
                    <Briefcase className="w-6 h-6" />
                  </div>
                  <div>
                    <div className="font-heading font-bold text-sm text-white flex items-center gap-2">
                      Department Nodal Officer
                      <span className="text-[9px] bg-blue-500/20 text-blue-300 px-2 py-0.5 rounded font-mono font-bold uppercase">
                        Triage & Kanban
                      </span>
                    </div>
                    <div className="text-xs text-gray-400 font-mono mt-0.5">
                      officer@civicai.gov.in
                    </div>
                  </div>
                </div>
                <div className="w-8 h-8 rounded-lg bg-white/5 text-gray-400 group-hover:text-white group-hover:bg-blue-500/20 flex items-center justify-center transition">
                  <ArrowRight className="w-4 h-4" />
                </div>
              </button>

              {/* Option 3: Field Worker Login */}
              <button
                type="button"
                onClick={() => handleRoleLogin('worker@civicai.gov.in', 'Field Operative')}
                disabled={isLoading}
                className="w-full p-4 rounded-2xl bg-[#0F2038] hover:bg-[#152B4D] border border-emerald-500/30 hover:border-emerald-400 transition flex items-center justify-between text-left group shadow-sm"
              >
                <div className="flex items-center gap-3.5">
                  <div className="w-11 h-11 rounded-xl bg-emerald-500/15 text-emerald-400 flex items-center justify-center border border-emerald-500/25">
                    <Wrench className="w-6 h-6" />
                  </div>
                  <div>
                    <div className="font-heading font-bold text-sm text-white flex items-center gap-2">
                      Field Operative / Worker
                      <span className="text-[9px] bg-emerald-500/20 text-emerald-300 px-2 py-0.5 rounded font-mono font-bold uppercase">
                        Mobile Tasks
                      </span>
                    </div>
                    <div className="text-xs text-gray-400 font-mono mt-0.5">
                      worker@civicai.gov.in
                    </div>
                  </div>
                </div>
                <div className="w-8 h-8 rounded-lg bg-white/5 text-gray-400 group-hover:text-white group-hover:bg-emerald-500/20 flex items-center justify-center transition">
                  <ArrowRight className="w-4 h-4" />
                </div>
              </button>
            </div>

            {/* Manual Email/Password Form */}
            <div className="pt-4 border-t border-navy-400/40">
              <form onSubmit={handleCustomLogin} className="space-y-3">
                <span className="text-[10px] font-bold uppercase tracking-wider text-gray-500 block font-mono">
                  Or Sign In with Official Email:
                </span>
                <input
                  type="email"
                  placeholder="name@civicai.gov.in"
                  value={emailInput}
                  onChange={(e) => setEmailInput(e.target.value)}
                  className="w-full px-4 py-2.5 rounded-xl bg-[#070D18] border border-navy-400 text-xs text-white placeholder-gray-500 outline-none focus:border-amber-400"
                />
                <div className="relative">
                  <input
                    type={showPassword ? 'text' : 'password'}
                    placeholder="Enter password..."
                    value={passwordInput}
                    onChange={(e) => setPasswordInput(e.target.value)}
                    className="w-full px-4 py-2.5 rounded-xl bg-[#070D18] border border-navy-400 text-xs text-white placeholder-gray-500 outline-none focus:border-amber-400 pr-10"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-white"
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
                <button
                  type="submit"
                  disabled={isLoading}
                  className="w-full py-2.5 rounded-xl bg-amber-500 hover:bg-amber-600 text-black font-bold text-xs shadow-md transition"
                >
                  Sign In to Municipal Console
                </button>
              </form>
            </div>

            <div className="text-center pt-2">
              <span className="text-[11px] text-gray-500 block">
                Default demonstration password for all roles: <code className="text-amber-400">password123</code>
              </span>
            </div>
          </div>
        </div>

        {/* Bottom Security Footer */}
        <div className="max-w-6xl mx-auto w-full px-4 py-4 text-center text-xs text-gray-600 font-mono">
          GOVERNMENT OF UTTARAKHAND • DEHRADUN MUNICIPAL CORPORATION • INTERNAL USE ONLY
        </div>
      </div>
    );
  }

  // ── 2. AUTHENTICATED STAFF PORTAL (Renders specific interface for the logged-in role) ──
  return (
    <div className="min-h-screen bg-[#F8FAFC] dark:bg-navy flex flex-col font-sans">
      {/* Official Staff Top Operational Bar */}
      <header className="sticky top-0 z-50 bg-[#0B1528] text-white border-b border-navy-400 px-4 sm:px-6 py-3 shadow-md">
        <div className="max-w-7xl mx-auto flex items-center justify-between flex-wrap gap-3">
          {/* Logo & Operational Status */}
          <div className="flex items-center gap-3">
            <img
              src="/logo.png"
              alt="CivicAI"
              className="w-9 h-9 rounded-xl object-cover bg-white p-0.5 shadow-sm"
            />
            <div>
              <div className="flex items-center gap-2">
                <span className="font-heading font-black text-base tracking-tight">
                  CivicAI Staff Console
                </span>
                <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
              </div>
              <div className="text-[10px] text-gray-400 font-mono">
                {user.role === 'admin' && '👑 City Administrator View'}
                {user.role === 'officer' && '👔 Department Nodal Officer View'}
                {user.role === 'field_worker' && '👷 Field Operative Mobile View'}
                {' • '}Dehradun Municipal Corporation
              </div>
            </div>
          </div>

          {/* User Badge, Fast Role Switcher & Logout */}
          <div className="flex items-center gap-2 flex-wrap text-xs">
            {/* Identity Badge */}
            <div className="bg-white/10 px-3 py-1 rounded-xl border border-white/10 hidden sm:flex items-center gap-2">
              <UserCheck className="w-3.5 h-3.5 text-amber-400" />
              <span className="font-bold">{user.full_name}</span>
              <span className="font-mono text-[10px] uppercase bg-amber-500 text-black px-1.5 py-0.5 rounded font-bold">
                {user.role.replace('_', ' ')}
              </span>
            </div>

            {/* Quick Switch Role Buttons (Easy evaluation!) */}
            <div className="flex items-center gap-1 bg-black/30 p-1 rounded-xl border border-white/10">
              <button
                onClick={() => handleRoleLogin('admin@civicai.gov.in', 'City Admin')}
                className={`px-2 py-1 rounded-lg text-[11px] font-bold transition ${
                  user.role === 'admin' ? 'bg-amber-500 text-black' : 'text-gray-300 hover:text-white'
                }`}
                title="Switch to Admin Interface"
              >
                Admin
              </button>
              <button
                onClick={() => handleRoleLogin('officer@civicai.gov.in', 'Nodal Officer')}
                className={`px-2 py-1 rounded-lg text-[11px] font-bold transition ${
                  user.role === 'officer' ? 'bg-blue-500 text-white' : 'text-gray-300 hover:text-white'
                }`}
                title="Switch to Officer Interface"
              >
                Officer
              </button>
              <button
                onClick={() => handleRoleLogin('worker@civicai.gov.in', 'Field Worker')}
                className={`px-2 py-1 rounded-lg text-[11px] font-bold transition ${
                  user.role === 'field_worker' ? 'bg-emerald-500 text-white' : 'text-gray-300 hover:text-white'
                }`}
                title="Switch to Worker Interface"
              >
                Worker
              </button>
            </div>

            <Link
              to="/"
              className="px-2.5 py-1.5 rounded-xl border border-white/20 text-gray-300 hover:text-white hover:bg-white/10 text-xs font-bold transition"
            >
              Public Portal
            </Link>

            <button
              onClick={logout}
              className="p-1.5 rounded-xl bg-rose-500/20 text-rose-300 hover:bg-rose-500 hover:text-white transition"
              title="Sign Out"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        </div>
      </header>

      {/* ── 3. DYNAMIC ROLE-BASED INTERFACE ── */}
      <main className="flex-1">
        {/* ROLE 1: ADMIN INTERFACE */}
        {user.role === 'admin' && (
          <div className="space-y-4">
            <AdminCommandCenterPage />
          </div>
        )}

        {/* ROLE 2: OFFICER INTERFACE */}
        {user.role === 'officer' && (
          <div className="space-y-4">
            <OfficerQueuePage />
          </div>
        )}

        {/* ROLE 3: FIELD WORKER INTERFACE */}
        {user.role === 'field_worker' && (
          <div className="space-y-4">
            <FieldWorkerPage />
          </div>
        )}
      </main>
    </div>
  );
}
