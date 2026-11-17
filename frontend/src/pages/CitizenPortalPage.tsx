import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Award,
  Plus,
  ArrowRight,
  BarChart3,
  MapPin,
  Sparkles,
  Shield,
  CheckCircle2,
  User,
  LogOut,
  ThumbsUp,
  LogIn,
  Star,
  RefreshCw,
  Search,
  UserPlus,
  Lock,
  Mail,
  Camera,
  X,
} from 'lucide-react';
import api from '../services/api';
import { useAuthStore } from '../stores/authStore';
import toast from 'react-hot-toast';

// Google Multi-Color SVG Icon
function GoogleIcon({ className = 'w-5 h-5' }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24">
      <path
        fill="#4285F4"
        d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
      />
      <path
        fill="#34A853"
        d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
      />
      <path
        fill="#FBBC05"
        d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z"
      />
      <path
        fill="#EA4335"
        d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z"
      />
    </svg>
  );
}

export default function CitizenPortalPage() {
  const { user, isAuthenticated, login, logout } = useAuthStore();
  const [complaints, setComplaints] = useState<any[]>([]);
  const [communityComplaints, setCommunityComplaints] = useState<any[]>([]);
  const [activeTab, setActiveTab] = useState<'all' | 'open' | 'resolved'>('all');
  const [portalView, setPortalView] = useState<'my' | 'community'>('my');
  const [isLoading, setIsLoading] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');

  // Login & Register Form State
  const [authMode, setAuthMode] = useState<'signin' | 'register'>('signin');
  const [emailInput, setEmailInput] = useState('');
  const [passwordInput, setPasswordInput] = useState('');
  const [nameInput, setNameInput] = useState('');
  const [phoneInput, setPhoneInput] = useState('');

  // Google OAuth Modal State
  const [showGoogleModal, setShowGoogleModal] = useState(false);
  const [customGoogleEmail, setCustomGoogleEmail] = useState('');
  const [customGoogleName, setCustomGoogleName] = useState('');

  // Resolution Verification Modal State
  const [verifyModalTicket, setVerifyModalTicket] = useState<any | null>(null);
  const [verifyRating, setVerifyRating] = useState(5);
  const [verifyFeedback, setVerifyFeedback] = useState('Excellent work, the issue has been resolved completely.');
  const [isVerifying, setIsVerifying] = useState(false);

  // Upvoted community ticket IDs
  const [upvotedIds, setUpvotedIds] = useState<Set<number>>(new Set());

  // 1. Google OAuth Flow
  const handleGoogleSignIn = async (googleEmail: string, googleName: string, avatarUrl?: string) => {
    setIsLoading(true);
    try {
      const { data } = await api.post('/auth/google', {
        email: googleEmail,
        full_name: googleName,
        avatar_url: avatarUrl || `https://api.dicebear.com/7.x/initials/svg?seed=${encodeURIComponent(googleName)}`,
      });

      const { data: userProfile } = await api.get('/auth/me', {
        headers: { Authorization: `Bearer ${data.access_token}` },
      });

      login(userProfile, data.access_token, data.refresh_token);
      setShowGoogleModal(false);
      toast.success(`Google Sign-In successful! Welcome, ${userProfile.full_name} (+50 Civic Points awarded)!`);
    } catch {
      toast.error('Google Sign-In failed. Please try again.');
    } finally {
      setIsLoading(false);
    }
  };

  // 2. Standard Email/Password Login
  const handleEmailLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!emailInput || !passwordInput) {
      toast.error('Please enter both email and password');
      return;
    }
    setIsLoading(true);
    try {
      const { data } = await api.post('/auth/login', {
        email: emailInput,
        password: passwordInput,
      });
      const { data: userProfile } = await api.get('/auth/me', {
        headers: { Authorization: `Bearer ${data.access_token}` },
      });
      login(userProfile, data.access_token, data.refresh_token);
      toast.success(`Welcome back, ${userProfile.full_name}!`);
    } catch (err: any) {
      toast.error(err.response?.data?.detail || 'Invalid email or password');
    } finally {
      setIsLoading(false);
    }
  };

  // 3. Citizen Registration
  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!emailInput || !passwordInput || !nameInput) {
      toast.error('Please fill in all required fields');
      return;
    }
    setIsLoading(true);
    try {
      const { data } = await api.post('/auth/register', {
        email: emailInput,
        password: passwordInput,
        full_name: nameInput,
        phone: phoneInput || undefined,
      });
      const { data: userProfile } = await api.get('/auth/me', {
        headers: { Authorization: `Bearer ${data.access_token}` },
      });
      login(userProfile, data.access_token, data.refresh_token);
      toast.success(`Account created successfully! Welcome ${userProfile.full_name}!`);
    } catch (err: any) {
      toast.error(err.response?.data?.detail || 'Registration failed');
    } finally {
      setIsLoading(false);
    }
  };

  // 4. Quick Demo Login (Pooja Verma)
  const handleQuickCitizenDemo = async () => {
    setIsLoading(true);
    try {
      const { data } = await api.post('/auth/login', {
        email: 'citizen@civicai.gov.in',
        password: 'password123',
      });
      const { data: userProfile } = await api.get('/auth/me', {
        headers: { Authorization: `Bearer ${data.access_token}` },
      });
      login(userProfile, data.access_token, data.refresh_token);
      toast.success('Authenticated as Pooja Verma (Citizen Account)');
    } catch {
      toast.error('Demo citizen login failed');
    } finally {
      setIsLoading(false);
    }
  };

  // Fetch Citizen Complaints & City Grievances
  const fetchComplaintsData = async () => {
    if (!user) return;
    setIsLoading(true);
    try {
      // 1. Fetch complaints filed by this specific citizen
      const { data: myData } = await api.get('/complaints', {
        params: {
          page_size: 50,
          citizen_id: user.id,
        },
      });
      setComplaints(myData.items || []);

      // 2. Fetch community grievances
      const { data: commData } = await api.get('/complaints', {
        params: { page_size: 20 },
      });
      setCommunityComplaints(commData.items || []);
    } catch {
      // Fallback
      setComplaints([]);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    if (isAuthenticated && user) {
      fetchComplaintsData();
    }
  }, [user, isAuthenticated]);

  // Handle Resolution Verification
  const submitVerification = async (reopen: boolean = false) => {
    if (!verifyModalTicket) return;
    setIsVerifying(true);
    try {
      await api.post(`/complaints/${verifyModalTicket.id}/verify`, {
        rating: verifyRating,
        feedback: verifyFeedback,
        reopen: reopen,
      });

      toast.success(
        reopen
          ? 'Ticket reopened. Municipal department notified for immediate reinvestigation.'
          : 'Resolution confirmed! +15 Civic Points added to your citizen profile!'
      );
      setVerifyModalTicket(null);
      fetchComplaintsData();
    } catch {
      toast.error('Verification failed. Please try again.');
    } finally {
      setIsVerifying(false);
    }
  };

  // Handle Community Upvote
  const handleUpvote = async (id: number) => {
    if (upvotedIds.has(id)) {
      toast('You already supported this issue!');
      return;
    }
    try {
      await api.post(`/complaints/${id}/upvote`);
      setUpvotedIds((prev) => new Set([...prev, id]));
      setCommunityComplaints((prev) =>
        prev.map((c) => (c.id === id ? { ...c, affected_count: (c.affected_count || 1) + 1 } : c))
      );
      toast.success('Vote added! Priority escalated for municipal dispatch.');
    } catch {
      toast.error('Upvote failed');
    }
  };

  const isCitizenLoggedIn = isAuthenticated && user && user.role === 'citizen';

  // Filter complaints
  const filteredMyComplaints = complaints.filter((c) => {
    if (activeTab === 'open') return c.status !== 'resolved' && c.status !== 'verified' && c.status !== 'closed';
    if (activeTab === 'resolved') return c.status === 'resolved' || c.status === 'verified' || c.status === 'closed';
    return true;
  });

  const searchedComplaints = filteredMyComplaints.filter((c) => {
    if (!searchQuery) return true;
    const q = searchQuery.toLowerCase();
    return (
      c.title?.toLowerCase().includes(q) ||
      c.tracking_id?.toLowerCase().includes(q) ||
      c.category?.toLowerCase().includes(q)
    );
  });

  const civicPoints = user?.civic_points || 50;

  // ═════════════════════════════════════════════════════════════════
  // ── 1. GATED ENTRY: CITIZEN GATEWAY LOGIN (If not authenticated) ──
  // ═════════════════════════════════════════════════════════════════
  if (!isCitizenLoggedIn) {
    return (
      <div className="min-h-screen bg-[#F0F5FA] dark:bg-[#070D18] flex flex-col font-sans text-navy dark:text-white">
        <div className="flex-1 flex items-center justify-center p-4 sm:p-6 my-6">
          <div className="max-w-md w-full bg-white dark:bg-[#0D1829] rounded-3xl p-6 sm:p-8 border border-gray-200 dark:border-navy-400 shadow-xl space-y-6">
            {/* Header */}
            <div className="text-center space-y-2">
              <div className="w-14 h-14 rounded-2xl bg-saffron/15 text-saffron flex items-center justify-center mx-auto shadow-sm border border-saffron/30">
                <User className="w-7 h-7" />
              </div>
              <h1 className="font-heading font-extrabold text-2xl text-navy dark:text-white tracking-tight">
                Citizen Redressal Gateway
              </h1>
              <p className="text-xs text-gray-500 dark:text-gray-400 leading-relaxed">
                Sign in to view your filed grievances, earn Civic Points, unlock citizen grade badges, and verify on-ground resolutions.
              </p>
            </div>

            {/* ── GOOGLE AUTH PRIMARY ACTION ── */}
            <div className="space-y-3">
              <button
                type="button"
                onClick={() => setShowGoogleModal(true)}
                disabled={isLoading}
                className="w-full py-3.5 px-4 rounded-2xl bg-white dark:bg-navy-300 hover:bg-gray-50 dark:hover:bg-navy-200 text-gray-800 dark:text-white font-bold text-sm border-2 border-gray-200 dark:border-navy-200 shadow-sm transition flex items-center justify-center gap-3 group"
              >
                <GoogleIcon className="w-5 h-5 flex-shrink-0" />
                <span>Continue with Google</span>
              </button>

              <button
                type="button"
                onClick={handleQuickCitizenDemo}
                disabled={isLoading}
                className="w-full py-3 px-4 rounded-2xl bg-saffron hover:bg-saffron-500 text-white font-bold text-xs shadow-md shadow-saffron/20 transition flex items-center justify-center gap-2"
              >
                <LogIn className="w-4 h-4" /> 1-Click Citizen Login (Pooja Verma)
              </button>
            </div>

            {/* Divider */}
            <div className="relative flex items-center justify-center">
              <div className="border-t border-gray-200 dark:border-navy-400 w-full" />
              <span className="bg-white dark:bg-[#0D1829] px-3 text-[11px] font-bold text-gray-400 uppercase tracking-wider">
                Or with Email
              </span>
            </div>

            {/* Tabs: Sign In / Register */}
            <div className="flex bg-gray-100 dark:bg-navy-400 p-1 rounded-xl">
              <button
                type="button"
                onClick={() => setAuthMode('signin')}
                className={`flex-1 py-1.5 rounded-lg text-xs font-bold transition ${
                  authMode === 'signin'
                    ? 'bg-white dark:bg-navy-300 text-navy dark:text-white shadow-xs'
                    : 'text-gray-500 hover:text-navy dark:hover:text-white'
                }`}
              >
                Sign In
              </button>
              <button
                type="button"
                onClick={() => setAuthMode('register')}
                className={`flex-1 py-1.5 rounded-lg text-xs font-bold transition ${
                  authMode === 'register'
                    ? 'bg-white dark:bg-navy-300 text-navy dark:text-white shadow-xs'
                    : 'text-gray-500 hover:text-navy dark:hover:text-white'
                }`}
              >
                New Citizen Registration
              </button>
            </div>

            {/* Auth Form */}
            {authMode === 'signin' ? (
              <form onSubmit={handleEmailLogin} className="space-y-3">
                <div>
                  <label className="text-[11px] font-bold text-gray-600 dark:text-gray-300 mb-1 block">
                    Citizen Email Address
                  </label>
                  <div className="relative">
                    <Mail className="w-4 h-4 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="email"
                      placeholder="citizen@example.com"
                      value={emailInput}
                      onChange={(e) => setEmailInput(e.target.value)}
                      className="w-full pl-9 pr-4 py-2.5 rounded-xl bg-gray-50 dark:bg-navy-400 border border-gray-200 dark:border-navy-300 text-xs text-navy dark:text-white placeholder-gray-400 outline-none focus:border-saffron"
                    />
                  </div>
                </div>

                <div>
                  <label className="text-[11px] font-bold text-gray-600 dark:text-gray-300 mb-1 block">
                    Password
                  </label>
                  <div className="relative">
                    <Lock className="w-4 h-4 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="password"
                      placeholder="Enter password..."
                      value={passwordInput}
                      onChange={(e) => setPasswordInput(e.target.value)}
                      className="w-full pl-9 pr-4 py-2.5 rounded-xl bg-gray-50 dark:bg-navy-400 border border-gray-200 dark:border-navy-300 text-xs text-navy dark:text-white placeholder-gray-400 outline-none focus:border-saffron"
                    />
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={isLoading}
                  className="w-full py-2.5 rounded-xl bg-navy dark:bg-saffron hover:bg-navy-300 dark:hover:bg-saffron-500 text-white dark:text-navy font-bold text-xs transition shadow-sm"
                >
                  Sign In to Citizen Dashboard
                </button>
              </form>
            ) : (
              <form onSubmit={handleRegister} className="space-y-3">
                <div>
                  <label className="text-[11px] font-bold text-gray-600 dark:text-gray-300 mb-1 block">
                    Full Name
                  </label>
                  <input
                    type="text"
                    placeholder="e.g. Ramesh Kumar"
                    value={nameInput}
                    onChange={(e) => setNameInput(e.target.value)}
                    className="w-full px-3 py-2.5 rounded-xl bg-gray-50 dark:bg-navy-400 border border-gray-200 dark:border-navy-300 text-xs text-navy dark:text-white placeholder-gray-400 outline-none focus:border-saffron"
                  />
                </div>

                <div>
                  <label className="text-[11px] font-bold text-gray-600 dark:text-gray-300 mb-1 block">
                    Email Address
                  </label>
                  <input
                    type="email"
                    placeholder="ramesh@example.com"
                    value={emailInput}
                    onChange={(e) => setEmailInput(e.target.value)}
                    className="w-full px-3 py-2.5 rounded-xl bg-gray-50 dark:bg-navy-400 border border-gray-200 dark:border-navy-300 text-xs text-navy dark:text-white placeholder-gray-400 outline-none focus:border-saffron"
                  />
                </div>

                <div>
                  <label className="text-[11px] font-bold text-gray-600 dark:text-gray-300 mb-1 block">
                    Phone (Optional)
                  </label>
                  <input
                    type="tel"
                    placeholder="+91 9876543210"
                    value={phoneInput}
                    onChange={(e) => setPhoneInput(e.target.value)}
                    className="w-full px-3 py-2.5 rounded-xl bg-gray-50 dark:bg-navy-400 border border-gray-200 dark:border-navy-300 text-xs text-navy dark:text-white placeholder-gray-400 outline-none focus:border-saffron"
                  />
                </div>

                <div>
                  <label className="text-[11px] font-bold text-gray-600 dark:text-gray-300 mb-1 block">
                    Create Password
                  </label>
                  <input
                    type="password"
                    placeholder="Minimum 8 characters"
                    value={passwordInput}
                    onChange={(e) => setPasswordInput(e.target.value)}
                    className="w-full px-3 py-2.5 rounded-xl bg-gray-50 dark:bg-navy-400 border border-gray-200 dark:border-navy-300 text-xs text-navy dark:text-white placeholder-gray-400 outline-none focus:border-saffron"
                  />
                </div>

                <button
                  type="submit"
                  disabled={isLoading}
                  className="w-full py-2.5 rounded-xl bg-saffron hover:bg-saffron-500 text-white font-bold text-xs transition shadow-sm flex items-center justify-center gap-1.5"
                >
                  <UserPlus className="w-4 h-4" /> Create Citizen Account
                </button>
              </form>
            )}

            <div className="pt-4 border-t border-gray-100 dark:border-navy-400 text-center text-xs text-gray-500">
              Want to explore public city data?{' '}
              <Link to="/transparency" className="text-teal-700 dark:text-teal-300 font-bold hover:underline inline-flex items-center gap-0.5">
                Open Transparency Portal <ArrowRight className="w-3 h-3" />
              </Link>
            </div>

          </div>
        </div>

        {/* ── GOOGLE AUTH MODAL ── */}
        {showGoogleModal && (
          <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4">
            <div className="bg-white rounded-3xl max-w-sm w-full p-6 shadow-2xl space-y-4 text-navy">
              <div className="flex items-center justify-between pb-2 border-b border-gray-100">
                <div className="flex items-center gap-2">
                  <GoogleIcon className="w-5 h-5" />
                  <span className="font-heading font-bold text-sm text-gray-700">
                    Sign in with Google
                  </span>
                </div>
                <button
                  onClick={() => setShowGoogleModal(false)}
                  className="p-1 rounded-lg text-gray-400 hover:text-gray-700"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <p className="text-xs text-gray-600">
                Choose an account to continue to <strong>CivicAI Dehradun</strong>:
              </p>

              {/* Preset Google Accounts */}
              <div className="space-y-2">
                <button
                  type="button"
                  onClick={() =>
                    handleGoogleSignIn(
                      'rohit.sharma@gmail.com',
                      'Rohit Sharma',
                      'https://api.dicebear.com/7.x/avataaars/svg?seed=Rohit'
                    )
                  }
                  className="w-full p-2.5 rounded-xl hover:bg-blue-50 border border-gray-200 hover:border-blue-300 transition flex items-center gap-3 text-left"
                >
                  <img
                    src="https://api.dicebear.com/7.x/avataaars/svg?seed=Rohit"
                    alt="Rohit"
                    className="w-9 h-9 rounded-full bg-blue-100 p-0.5 border"
                  />
                  <div>
                    <div className="font-bold text-xs text-gray-900">Rohit Sharma</div>
                    <div className="text-[11px] text-gray-500 font-mono">rohit.sharma@gmail.com</div>
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() =>
                    handleGoogleSignIn(
                      'ananya.sen@gmail.com',
                      'Ananya Sen',
                      'https://api.dicebear.com/7.x/avataaars/svg?seed=Ananya'
                    )
                  }
                  className="w-full p-2.5 rounded-xl hover:bg-blue-50 border border-gray-200 hover:border-blue-300 transition flex items-center gap-3 text-left"
                >
                  <img
                    src="https://api.dicebear.com/7.x/avataaars/svg?seed=Ananya"
                    alt="Ananya"
                    className="w-9 h-9 rounded-full bg-purple-100 p-0.5 border"
                  />
                  <div>
                    <div className="font-bold text-xs text-gray-900">Ananya Sen</div>
                    <div className="text-[11px] text-gray-500 font-mono">ananya.sen@gmail.com</div>
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() =>
                    handleGoogleSignIn(
                      'amit.verma@gmail.com',
                      'Amit Verma',
                      'https://api.dicebear.com/7.x/avataaars/svg?seed=Amit'
                    )
                  }
                  className="w-full p-2.5 rounded-xl hover:bg-blue-50 border border-gray-200 hover:border-blue-300 transition flex items-center gap-3 text-left"
                >
                  <img
                    src="https://api.dicebear.com/7.x/avataaars/svg?seed=Amit"
                    alt="Amit"
                    className="w-9 h-9 rounded-full bg-emerald-100 p-0.5 border"
                  />
                  <div>
                    <div className="font-bold text-xs text-gray-900">Amit Verma</div>
                    <div className="text-[11px] text-gray-500 font-mono">amit.verma@gmail.com</div>
                  </div>
                </button>
              </div>

              {/* Or enter custom Google Account */}
              <div className="pt-2 border-t border-gray-100 space-y-2">
                <span className="text-[10px] font-bold text-gray-500 uppercase tracking-wider block">
                  Or enter your Google details:
                </span>
                <input
                  type="text"
                  placeholder="Your Full Name"
                  value={customGoogleName}
                  onChange={(e) => setCustomGoogleName(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-gray-200 text-xs outline-none focus:border-blue-500"
                />
                <input
                  type="email"
                  placeholder="name@gmail.com"
                  value={customGoogleEmail}
                  onChange={(e) => setCustomGoogleEmail(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-gray-200 text-xs outline-none focus:border-blue-500"
                />
                <button
                  type="button"
                  disabled={!customGoogleEmail || !customGoogleName || isLoading}
                  onClick={() => handleGoogleSignIn(customGoogleEmail, customGoogleName)}
                  className="w-full py-2 rounded-xl bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white font-bold text-xs transition"
                >
                  Sign in with this Google Account
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    );
  }

  // ═════════════════════════════════════════════════════════════════
  // ── 2. UNIQUE CITIZEN DASHBOARD (Opens ONLY after login) ─────────
  // ═════════════════════════════════════════════════════════════════
  return (
    <div className="min-h-screen bg-[#F8FAFC] dark:bg-navy flex flex-col font-sans">
      <main className="flex-1 max-w-6xl mx-auto w-full px-4 sm:px-6 py-8 space-y-6">
        {/* ── Personalized Citizen Profile Header ── */}
        <div className="bg-white dark:bg-navy-400 p-6 rounded-3xl border border-gray-200 dark:border-navy-300 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            {user.avatar_url ? (
              <img
                src={user.avatar_url}
                alt={user.full_name}
                className="w-16 h-16 rounded-2xl object-cover border-2 border-saffron shadow-sm"
              />
            ) : (
              <div className="w-16 h-16 rounded-2xl bg-saffron/15 text-saffron flex items-center justify-center font-bold text-2xl border-2 border-saffron/30 shadow-sm">
                {user.full_name?.charAt(0) || 'C'}
              </div>
            )}
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <h1 className="font-heading font-black text-2xl text-navy dark:text-white leading-tight">
                  {user.full_name}
                </h1>
                <span className="text-[10px] font-mono font-bold bg-emerald-100 text-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-300 px-2.5 py-0.5 rounded-full uppercase flex items-center gap-1">
                  <CheckCircle2 className="w-3 h-3 text-emerald-500" /> Verified Citizen
                </span>
              </div>
              <p className="text-xs text-gray-500 dark:text-gray-400 mt-0.5">
                {user.email} • Citizen ID: <code className="font-bold text-navy dark:text-white">#CIT-00{user.id}</code> • Dehradun Ward 14
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2.5">
            <Link
              to="/report"
              className="px-4 py-2.5 rounded-xl bg-saffron hover:bg-saffron-500 text-white font-bold text-xs shadow-sm transition flex items-center gap-1.5"
            >
              <Plus className="w-4 h-4" /> Report New Problem
            </Link>
            <button
              onClick={logout}
              className="p-2.5 rounded-xl border border-gray-200 dark:border-navy-300 text-gray-400 hover:text-rose-500 hover:bg-rose-50 transition"
              title="Sign Out"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        </div>

        <Link
          to="/transparency"
          className="group flex flex-col sm:flex-row sm:items-center justify-between gap-4 rounded-3xl border border-teal-200 bg-gradient-to-r from-teal-50 via-white to-indigo-50 p-5 shadow-sm transition hover:-translate-y-0.5 hover:shadow-md dark:border-teal-900/60 dark:from-teal-950/30 dark:via-navy-400 dark:to-indigo-950/20"
        >
          <div className="flex items-center gap-4">
            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-teal-600 text-white shadow-sm shadow-teal-600/20">
              <BarChart3 className="h-6 w-6" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="font-heading text-base font-extrabold text-navy dark:text-white">
                  City Transparency Portal
                </h2>
                <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-[9px] font-bold uppercase tracking-wide text-emerald-800 dark:bg-emerald-950/50 dark:text-emerald-300">
                  Public
                </span>
              </div>
              <p className="mt-1 text-xs text-gray-600 dark:text-gray-300">
                Explore city-wide progress, ward hotspots, resolved issues, and community reports.
              </p>
            </div>
          </div>
          <span className="inline-flex items-center gap-1.5 self-start rounded-xl bg-teal-700 px-4 py-2.5 text-xs font-bold text-white transition group-hover:bg-teal-800 sm:self-center">
            Explore city data <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />
          </span>
        </Link>

        {/* ── Civic Score & Grade Points Gamification Card ── */}
        <div className="civic-card p-6 bg-gradient-to-r from-saffron/15 via-teal-500/10 to-white dark:to-navy-400 border border-saffron/20 flex flex-col md:flex-row md:items-center justify-between gap-6 shadow-sm">
          <div className="flex items-center gap-4">
            <div className="w-16 h-16 rounded-2xl bg-saffron text-white flex items-center justify-center shadow-lg shadow-saffron/30">
              <Award className="w-8 h-8" />
            </div>
            <div>
              <span className="text-xs font-bold uppercase tracking-wider text-saffron">
                Citizen Civic Score & Grade Points
              </span>
              <div className="flex items-baseline gap-2 mt-0.5">
                <span className="font-heading font-black text-3xl text-navy dark:text-white">
                  {civicPoints}
                </span>
                <span className="text-xs font-bold text-emerald-600 dark:text-emerald-400">
                  Grade A+ (Elite Contributor)
                </span>
              </div>
              <p className="text-xs text-gray-500 dark:text-gray-400 mt-1">
                Earned via valid grievances (+10 pts), resolution confirmations (+15 pts), and community votes (+2 pts).
              </p>
            </div>
          </div>

          {/* Active Badges */}
          <div className="flex items-center gap-2 flex-wrap">
            <span className="px-3 py-1.5 rounded-xl bg-white dark:bg-navy-300 border border-amber-200 text-xs font-bold text-amber-700 dark:text-amber-300 shadow-2xs flex items-center gap-1.5">
              <Sparkles className="w-3.5 h-3.5 text-amber-500" /> Clean Warden
            </span>
            <span className="px-3 py-1.5 rounded-xl bg-white dark:bg-navy-300 border border-teal-200 text-xs font-bold text-teal-700 dark:text-teal-300 shadow-2xs flex items-center gap-1.5">
              <Shield className="w-3.5 h-3.5 text-teal-500" /> Civic Guardian
            </span>
            <span className="px-3 py-1.5 rounded-xl bg-white dark:bg-navy-300 border border-emerald-200 text-xs font-bold text-emerald-700 dark:text-emerald-300 shadow-2xs flex items-center gap-1.5">
              <Star className="w-3.5 h-3.5 text-emerald-500" /> Eco Champion
            </span>
          </div>
        </div>

        {/* ── Dashboard Navigation View Tabs ── */}
        <div className="flex items-center justify-between border-b border-gray-200 dark:border-navy-300 pb-3 flex-wrap gap-3">
          <div className="flex items-center gap-2">
            <button
              onClick={() => setPortalView('my')}
              className={`px-4 py-2 rounded-xl text-xs font-bold transition flex items-center gap-1.5 ${
                portalView === 'my'
                  ? 'bg-navy dark:bg-saffron text-white dark:text-navy shadow-sm'
                  : 'text-gray-600 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-navy-300'
              }`}
            >
              <User className="w-3.5 h-3.5" />
              My Grievance History ({complaints.length})
            </button>

            <button
              onClick={() => setPortalView('community')}
              className={`px-4 py-2 rounded-xl text-xs font-bold transition flex items-center gap-1.5 ${
                portalView === 'community'
                  ? 'bg-navy dark:bg-saffron text-white dark:text-navy shadow-sm'
                  : 'text-gray-600 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-navy-300'
              }`}
            >
              <ThumbsUp className="w-3.5 h-3.5" />
              City-Wide Grievances & Upvote ({communityComplaints.length})
            </button>
          </div>

          <button
            onClick={fetchComplaintsData}
            disabled={isLoading}
            className="p-2 rounded-xl border border-gray-200 dark:border-navy-300 text-gray-500 hover:text-navy transition flex items-center gap-1 text-xs font-bold"
            title="Refresh Complaints"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${isLoading ? 'animate-spin' : ''}`} />
            <span>Refresh</span>
          </button>
        </div>

        {/* ── VIEW 1: MY GRIEVANCE HISTORY (OLD COMPLAINTS) ── */}
        {portalView === 'my' && (
          <div className="space-y-4">
            {/* Filter Pills & Search */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                {(['all', 'open', 'resolved'] as const).map((tab) => (
                  <button
                    key={tab}
                    onClick={() => setActiveTab(tab)}
                    className={`px-3 py-1.5 rounded-xl text-xs font-bold transition capitalize ${
                      activeTab === tab
                        ? 'bg-gray-200 dark:bg-navy-300 text-navy dark:text-white font-extrabold'
                        : 'text-gray-500 hover:bg-gray-100 dark:hover:bg-navy-400'
                    }`}
                  >
                    {tab === 'all' ? 'All My Reports' : tab === 'open' ? 'In Progress' : 'Resolved & Verified'}
                  </button>
                ))}
              </div>

              <div className="relative">
                <Search className="w-3.5 h-3.5 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  placeholder="Search tracking ID or title..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="pl-8 pr-3 py-1.5 rounded-xl bg-white dark:bg-navy-400 border border-gray-200 dark:border-navy-300 text-xs outline-none focus:border-saffron"
                />
              </div>
            </div>

            {/* Complaints List */}
            <div className="space-y-3.5">
              {searchedComplaints.length === 0 ? (
                <div className="civic-card p-12 text-center space-y-3 bg-white dark:bg-navy-400">
                  <CheckCircle2 className="w-12 h-12 text-emerald-500 mx-auto" />
                  <h3 className="font-heading font-bold text-base text-navy dark:text-white">
                    {complaints.length === 0 ? 'No Grievances Filed Yet' : 'No matching complaints found'}
                  </h3>
                  <p className="text-xs text-gray-500 max-w-sm mx-auto">
                    {complaints.length === 0
                      ? 'Notice a pothole, overflowing garbage, or dark street? File your report in 30 seconds!'
                      : 'Try adjusting your search terms or filter.'}
                  </p>
                  <Link
                    to="/report"
                    className="inline-flex items-center gap-1 px-4 py-2 rounded-xl bg-saffron text-white font-bold text-xs shadow-sm mt-2"
                  >
                    File New Grievance <ArrowRight className="w-3.5 h-3.5" />
                  </Link>
                </div>
              ) : (
                searchedComplaints.map((item) => {
                  const isResolved = item.status === 'resolved' || item.status === 'verified';
                  return (
                    <div
                      key={item.id}
                      className="civic-card p-4 sm:p-5 hover:border-saffron/40 transition flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white dark:bg-navy-400"
                    >
                      <div className="space-y-2 flex-1">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="font-mono text-xs font-bold text-saffron bg-saffron/10 px-2 py-0.5 rounded">
                            {item.tracking_id}
                          </span>
                          <span
                            className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase ${
                              item.status === 'verified'
                                ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-400'
                                : item.status === 'resolved'
                                ? 'bg-teal-100 text-teal-700 dark:bg-teal-950/40 dark:text-teal-400'
                                : item.status === 'in_progress'
                                ? 'bg-blue-100 text-blue-700 dark:bg-blue-950/40 dark:text-blue-400'
                                : 'bg-amber-100 text-amber-700 dark:bg-amber-950/40 dark:text-amber-400'
                            }`}
                          >
                            {item.status.replace('_', ' ')}
                          </span>
                          <span className="text-[10px] uppercase font-mono font-bold text-gray-500">
                            {item.priority} Priority
                          </span>
                          <span className="text-xs text-gray-400">•</span>
                          <span className="text-xs text-gray-400 font-mono">
                            {new Date(item.created_at).toLocaleDateString()}
                          </span>
                        </div>

                        <h3 className="font-heading font-bold text-sm text-navy dark:text-white">
                          {item.title}
                        </h3>

                        <p className="text-xs text-gray-500 dark:text-gray-400 line-clamp-1">
                          {item.description}
                        </p>

                        <div className="text-xs text-gray-500 flex items-center gap-2 flex-wrap pt-1">
                          <span className="flex items-center gap-1 font-medium">
                            <MapPin className="w-3.5 h-3.5 text-saffron" /> {item.ward?.name || 'Dehradun'}
                          </span>
                          <span>•</span>
                          <span className="capitalize font-medium">{item.category?.replace('_', ' ')}</span>
                          {item.media && item.media.length > 0 && (
                            <span className="flex items-center gap-1 text-[11px] text-gray-400">
                              <Camera className="w-3 h-3" /> {item.media.length} photo(s)
                            </span>
                          )}
                        </div>
                      </div>

                      <div className="flex items-center gap-2 flex-shrink-0 flex-wrap">
                        {/* Verify Resolution Button */}
                        {isResolved && item.status !== 'verified' && (
                          <button
                            onClick={() => setVerifyModalTicket(item)}
                            className="px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs transition flex items-center gap-1 shadow-sm"
                          >
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            Verify Resolution (+15 pts)
                          </button>
                        )}

                        <Link
                          to={`/track/${item.tracking_id}`}
                          className="px-3.5 py-2 rounded-xl bg-gray-100 dark:bg-navy-300 hover:bg-saffron hover:text-white text-navy dark:text-white font-bold text-xs transition flex items-center gap-1 shadow-2xs"
                        >
                          Track Status <ArrowRight className="w-3.5 h-3.5" />
                        </Link>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        )}

        {/* ── VIEW 2: CITY-WIDE GRIEVANCES & COMMUNITY UPVOTE ── */}
        {portalView === 'community' && (
          <div className="space-y-4">
            <div>
              <h2 className="font-heading font-black text-xl text-navy dark:text-white">
                Dehradun City-Wide Grievances
              </h2>
              <p className="text-xs text-gray-500 dark:text-gray-400 mt-0.5">
                Vote &quot;Me Too&quot; on neighboring complaints to increase urgency and expedite municipal dispatch.
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {communityComplaints.map((ticket) => {
                const hasUpvoted = upvotedIds.has(ticket.id);
                return (
                  <div
                    key={ticket.id}
                    className="civic-card p-4 space-y-3 flex flex-col justify-between hover:border-saffron/40 transition bg-white dark:bg-navy-400"
                  >
                    <div className="space-y-1.5">
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-mono font-bold text-saffron">{ticket.tracking_id}</span>
                        <span className="bg-gray-100 dark:bg-navy-300 text-gray-700 dark:text-gray-300 px-2 py-0.5 rounded-full font-bold uppercase text-[10px]">
                          {ticket.status}
                        </span>
                      </div>

                      <h3 className="font-heading font-bold text-sm text-navy dark:text-white line-clamp-2">
                        {ticket.title}
                      </h3>

                      <div className="text-xs text-gray-500 flex items-center gap-1.5">
                        <MapPin className="w-3.5 h-3.5" />
                        <span>{ticket.ward?.name || 'Dehradun'}</span>
                        <span>•</span>
                        <span className="capitalize">{ticket.category?.replace('_', ' ')}</span>
                      </div>
                    </div>

                    <div className="pt-3 border-t border-gray-100 dark:border-navy-300 flex items-center justify-between gap-2">
                      <button
                        onClick={() => handleUpvote(ticket.id)}
                        className={`px-3 py-1.5 rounded-xl text-xs font-bold transition flex items-center gap-1.5 shadow-2xs ${
                          hasUpvoted
                            ? 'bg-emerald-500 text-white'
                            : 'bg-saffron/10 hover:bg-saffron hover:text-white text-saffron'
                        }`}
                      >
                        <ThumbsUp className="w-3.5 h-3.5" />
                        <span>{hasUpvoted ? 'Voted' : 'Me Too'}</span>
                        <span className="ml-1 font-mono text-[10px] bg-black/10 px-1 rounded">
                          {ticket.affected_count || 1}
                        </span>
                      </button>

                      <Link
                        to={`/track/${ticket.tracking_id}`}
                        className="text-xs font-bold text-gray-500 hover:text-navy dark:hover:text-white flex items-center gap-0.5"
                      >
                        Timeline <ArrowRight className="w-3 h-3" />
                      </Link>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* ── RESOLUTION VERIFICATION MODAL ── */}
        {verifyModalTicket && (
          <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4">
            <div className="bg-white dark:bg-navy-400 rounded-3xl max-w-md w-full p-6 shadow-2xl space-y-4 text-navy dark:text-white">
              <div className="flex items-center justify-between pb-2 border-b border-gray-100 dark:border-navy-300">
                <div className="flex items-center gap-2">
                  <CheckCircle2 className="w-5 h-5 text-emerald-500" />
                  <span className="font-heading font-bold text-sm">
                    Verify Resolution & Earn +15 Pts
                  </span>
                </div>
                <button
                  onClick={() => setVerifyModalTicket(null)}
                  className="p-1 rounded-lg text-gray-400 hover:text-gray-700"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div>
                <span className="text-xs text-gray-400 font-mono">
                  {verifyModalTicket.tracking_id}
                </span>
                <h4 className="font-heading font-bold text-sm mt-0.5">
                  {verifyModalTicket.title}
                </h4>
              </div>

              {/* Rating Stars */}
              <div>
                <label className="text-xs font-bold block mb-1.5">
                  How satisfied are you with the resolution work?
                </label>
                <div className="flex items-center gap-2">
                  {[1, 2, 3, 4, 5].map((star) => (
                    <button
                      key={star}
                      type="button"
                      onClick={() => setVerifyRating(star)}
                      className="p-1 text-amber-400 hover:scale-110 transition"
                    >
                      <Star
                        className={`w-6 h-6 ${
                          star <= verifyRating ? 'fill-amber-400 text-amber-400' : 'text-gray-300'
                        }`}
                      />
                    </button>
                  ))}
                  <span className="text-xs font-bold text-amber-500 ml-2">
                    {verifyRating} of 5 Stars
                  </span>
                </div>
              </div>

              {/* Feedback text */}
              <div>
                <label className="text-xs font-bold block mb-1.5">
                  Citizen Comments & Feedback
                </label>
                <textarea
                  rows={3}
                  value={verifyFeedback}
                  onChange={(e) => setVerifyFeedback(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-gray-200 dark:border-navy-300 bg-gray-50 dark:bg-navy-300 text-xs outline-none focus:border-emerald-500"
                  placeholder="Share feedback on the on-ground resolution quality..."
                />
              </div>

              {/* Actions */}
              <div className="flex items-center gap-2 pt-2">
                <button
                  type="button"
                  disabled={isVerifying}
                  onClick={() => submitVerification(false)}
                  className="flex-1 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs shadow-md transition"
                >
                  Confirm & Verify (+15 pts)
                </button>
                <button
                  type="button"
                  disabled={isVerifying}
                  onClick={() => submitVerification(true)}
                  className="px-3 py-2.5 rounded-xl bg-rose-50 dark:bg-rose-950/40 text-rose-600 dark:text-rose-400 hover:bg-rose-100 font-bold text-xs transition"
                  title="If the problem still persists on the ground"
                >
                  Reopen Issue
                </button>
              </div>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
