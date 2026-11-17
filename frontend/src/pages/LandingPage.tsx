import { useState, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
  Camera,
  MapPin,
  BarChart3,
  ArrowRight,
  CheckCircle2,
  Clock,
  Users,
  Sparkles,
  Shield,
  Trash2,
  Lightbulb,
  Droplets,
  Route,
  Menu,
  X,
  Phone,
  Mail,
  Building2,
  FileCheck,
} from 'lucide-react';

export default function LandingPage() {
  const navigate = useNavigate();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [activeNav, setActiveNav] = useState('home');

  const scrollToSection = (id: string) => {
    setActiveNav(id);
    setMobileMenuOpen(false);
    const element = document.getElementById(id);
    if (element) {
      element.scrollIntoView({ behavior: 'smooth' });
    }
  };

  useEffect(() => {
    const handleScroll = () => {
      const sections = ['home', 'about', 'features', 'how-it-works', 'contact'];
      const scrollPos = window.scrollY + 120;
      for (const section of sections) {
        const el = document.getElementById(section);
        if (el) {
          const top = el.offsetTop;
          const height = el.offsetHeight;
          if (scrollPos >= top && scrollPos < top + height) {
            setActiveNav(section);
            break;
          }
        }
      }
    };
    window.addEventListener('scroll', handleScroll);
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  return (
    <div className="min-h-screen bg-white text-[#0B1528] font-sans selection:bg-teal-100 selection:text-teal-900 relative overflow-x-hidden">
      {/* ── Background Subtle Pastel Gradient Blobs ── */}
      <div className="absolute top-0 left-0 w-[550px] h-[550px] bg-teal-100/40 rounded-full blur-3xl -z-10 pointer-events-none -translate-x-1/3 -translate-y-1/4" />
      <div className="absolute top-10 right-0 w-[600px] h-[550px] bg-sky-100/50 rounded-full blur-3xl -z-10 pointer-events-none translate-x-1/4" />
      <div className="absolute top-[650px] left-1/3 w-[500px] h-[400px] bg-amber-50/60 rounded-full blur-3xl -z-10 pointer-events-none" />

      {/* ── 2. FLOATING STICKY NAVIGATION BAR ── */}
      <header className="sticky top-4 z-50 px-4 sm:px-6 lg:px-8 max-w-6xl mx-auto">
        <nav className="bg-white/90 backdrop-blur-md rounded-full px-5 py-2.5 shadow-sm border border-gray-100 flex items-center justify-between transition-all">
          {/* Left: Logo & Brand */}
          <Link to="/" className="flex items-center gap-2.5 group">
            <img
              src="/logo.png"
              alt="CivicAI"
              className="w-8 h-8 rounded-full object-cover shadow-xs border border-gray-100 group-hover:scale-105 transition-transform"
            />
            <span className="font-heading font-black text-xl text-[#0B1528] tracking-tight">
              CivicAI
            </span>
          </Link>

          {/* Center: Nav Links */}
          <div className="hidden md:flex items-center gap-7 text-xs font-semibold text-gray-600">
            {[
              { id: 'home', label: 'Home' },
              { id: 'about', label: 'About' },
              { id: 'features', label: 'Features' },
              { id: 'how-it-works', label: 'How It Works' },
              { id: 'contact', label: 'Contact' },
            ].map((link) => (
              <button
                key={link.id}
                onClick={() => scrollToSection(link.id)}
                className={`transition-colors relative py-1 ${
                  activeNav === link.id
                    ? 'text-[#0B1528] font-bold'
                    : 'hover:text-[#0B1528]'
                }`}
              >
                {link.label}
                {activeNav === link.id && (
                  <motion.div
                    layoutId="activeNavIndicator"
                    className="absolute -bottom-1 left-0 right-0 h-0.5 bg-[#0B1528] rounded-full"
                  />
                )}
              </button>
            ))}
          </div>

          {/* Right: Login & Action */}
          <div className="hidden sm:flex items-center gap-2">
            <Link
              to="/citizen"
              className="text-xs font-bold text-gray-700 hover:text-[#0B1528] px-2.5 py-1.5 transition"
            >
              Citizen Login
            </Link>
            <Link
              to="/municipal-console"
              className="text-xs font-bold text-amber-700 hover:text-amber-800 px-2.5 py-1.5 rounded-full bg-amber-50 hover:bg-amber-100 border border-amber-200/60 transition hidden lg:inline-flex items-center gap-1"
            >
              Staff Portal
            </Link>
            <Link
              to="/report"
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-[#0A192F] hover:bg-[#1E293B] text-white text-xs font-bold shadow-md shadow-navy/20 hover:scale-105 active:scale-95 transition-all"
            >
              Report a Problem <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>

          {/* Mobile Menu Toggle */}
          <button
            onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
            className="md:hidden p-1.5 rounded-lg text-gray-700 hover:bg-gray-100"
          >
            {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </nav>

        {/* Mobile Dropdown */}
        {mobileMenuOpen && (
          <div className="md:hidden mt-2 bg-white rounded-2xl shadow-xl border border-gray-100 p-4 space-y-2 animate-in fade-in duration-150">
            {['home', 'about', 'features', 'how-it-works', 'contact'].map((id) => (
              <button
                key={id}
                onClick={() => scrollToSection(id)}
                className="w-full text-left px-3 py-2 text-xs font-bold text-gray-700 hover:bg-gray-50 rounded-lg capitalize"
              >
                {id.replace('-', ' ')}
              </button>
            ))}
            <div className="pt-2 border-t border-gray-100 flex flex-col gap-1.5">
              <Link
                to="/citizen"
                className="w-full py-2 text-center text-xs font-bold text-gray-800 bg-gray-100 rounded-xl"
              >
                Citizen Portal (Google Auth)
              </Link>
              <Link
                to="/municipal-console"
                className="w-full py-2 text-center text-xs font-bold text-amber-800 bg-amber-50 border border-amber-200/80 rounded-xl"
              >
                Municipal Staff Portal
              </Link>
              <Link
                to="/report"
                className="w-full py-2 text-center text-xs font-bold text-white bg-[#0A192F] rounded-xl"
              >
                Report a Problem
              </Link>
            </div>
          </div>
        )}
      </header>

      {/* ── 3. HERO SECTION ── */}
      <section id="home" className="pt-10 sm:pt-14 pb-12 sm:pb-16 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-4 items-center">
          {/* Left Column: Title & CTAs (5.5 cols) */}
          <div className="lg:col-span-6 space-y-6 lg:pr-4">
            <motion.div
              initial={{ opacity: 0, y: 25 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.6 }}
            >
              <h1 className="font-heading text-5xl sm:text-6xl lg:text-[68px] font-extrabold text-[#0B1528] leading-[1.06] tracking-tight">
                Your City, <br />
                <span className="text-[#0D9488] relative inline-block">
                  Your Voice
                  {/* Whimsical yellow brush underline */}
                  <svg
                    className="absolute -bottom-2.5 left-0 w-full h-3 text-[#F59E0B]"
                    viewBox="0 0 240 12"
                    fill="none"
                    xmlns="http://www.w3.org/2000/svg"
                  >
                    <path
                      d="M3 8.5C50 3.5 150 2 237 9"
                      stroke="currentColor"
                      strokeWidth="5"
                      strokeLinecap="round"
                    />
                  </svg>
                </span>
              </h1>
            </motion.div>

            <motion.p
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.6, delay: 0.15 }}
              className="text-base sm:text-lg text-gray-600 font-medium leading-relaxed max-w-lg"
            >
              Report public problems in 30 seconds. AI triages instantly. Track resolution transparently.
            </motion.p>

            {/* CTA Buttons */}
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.6, delay: 0.25 }}
              className="flex flex-wrap items-center gap-3.5 pt-1"
            >
              <Link
                to="/report"
                className="inline-flex items-center gap-2 px-7 py-3.5 rounded-full bg-[#0A192F] hover:bg-[#1E293B] text-white font-bold text-sm shadow-lg shadow-navy/25 hover:scale-105 active:scale-95 transition-all"
              >
                <Camera className="w-4 h-4" /> Report a Problem <ArrowRight className="w-4 h-4" />
              </Link>
              <Link
                to="/track"
                className="inline-flex items-center gap-2 px-7 py-3.5 rounded-full bg-white hover:bg-gray-50 text-[#0B1528] font-bold text-sm shadow-xs border border-gray-300 hover:border-gray-400 hover:scale-105 active:scale-95 transition-all"
              >
                <MapPin className="w-4 h-4 text-[#0B1528]" /> Track Complaint
              </Link>
            </motion.div>

            {/* Three Key Metrics Row */}
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.6, delay: 0.35 }}
              className="pt-4 flex items-center gap-4 sm:gap-7 border-t border-gray-100 max-w-lg"
            >
              <div className="flex items-center gap-2.5">
                <div className="text-gray-700">
                  <Users className="w-5 h-5 text-gray-800" />
                </div>
                <div>
                  <div className="font-heading font-extrabold text-base text-[#0B1528] leading-none">
                    50K+
                  </div>
                  <div className="text-[11px] text-gray-500 font-medium mt-0.5">
                    Citizens Helped
                  </div>
                </div>
              </div>

              <div className="h-8 w-px bg-gray-200" />

              <div className="flex items-center gap-2.5">
                <div className="text-teal-600">
                  <CheckCircle2 className="w-5 h-5 text-[#0D9488]" />
                </div>
                <div>
                  <div className="font-heading font-extrabold text-base text-[#0B1528] leading-none">
                    95%
                  </div>
                  <div className="text-[11px] text-gray-500 font-medium mt-0.5">
                    Resolved on Time
                  </div>
                </div>
              </div>

              <div className="h-8 w-px bg-gray-200" />

              <div className="flex items-center gap-2.5">
                <div className="text-gray-700">
                  <Clock className="w-5 h-5 text-gray-800" />
                </div>
                <div>
                  <div className="font-heading font-extrabold text-base text-[#0B1528] leading-none">
                    24h
                  </div>
                  <div className="text-[11px] text-gray-500 font-medium mt-0.5">
                    Avg. Response
                  </div>
                </div>
              </div>
            </motion.div>
          </div>

          {/* Right Column: Hero Parliament Building Illustration + Floating Badges (6.5 cols) */}
          <div className="lg:col-span-6 relative flex items-center justify-center lg:justify-end">
            <motion.div
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ duration: 0.8 }}
              className="relative w-full max-w-[560px]"
            >
              {/* Decorative Sun Sparkles / Rays */}
              <div className="absolute -top-3 left-8 text-amber-400 font-bold text-xl select-none animate-pulse">
                ✦
              </div>
              <div className="absolute top-12 left-1 text-amber-500 font-bold text-sm select-none">
                ✦
              </div>

              {/* Parliament Building Graphic with Soft Fade */}
              <div className="relative rounded-3xl overflow-hidden">
                <img
                  src="/parliament_hero.png"
                  alt="Government Civic Center"
                  className="w-full h-auto object-cover rounded-3xl drop-shadow-md"
                />
                {/* Soft gradient edge overlay */}
                <div className="absolute inset-0 bg-gradient-to-l from-transparent via-transparent to-white/20 pointer-events-none rounded-3xl" />
              </div>

              {/* ── 4 FLOATING CATEGORY BADGES AROUND ILLUSTRATION ── */}

              {/* 1. Road Issues (Top-Left) */}
              <motion.div
                animate={{ y: [0, -7, 0] }}
                transition={{ duration: 3.4, repeat: Infinity, ease: 'easeInOut' }}
                className="absolute top-4 -left-3 sm:-left-6 bg-white/95 backdrop-blur-md px-3.5 py-2 rounded-2xl shadow-lg border border-gray-100 flex items-center gap-2.5 cursor-pointer hover:scale-105 transition-transform"
                onClick={() => navigate('/report')}
              >
                <div className="w-8 h-8 rounded-xl bg-blue-600 text-white flex items-center justify-center shadow-xs">
                  <Route className="w-4 h-4" />
                </div>
                <div className="text-left">
                  <div className="font-heading font-bold text-xs text-[#0B1528] leading-tight">
                    Road
                  </div>
                  <div className="text-[10px] text-gray-500 font-medium">Issues</div>
                </div>
              </motion.div>

              {/* 2. Waste Management (Top-Right) */}
              <motion.div
                animate={{ y: [0, 8, 0] }}
                transition={{ duration: 3.8, repeat: Infinity, ease: 'easeInOut', delay: 0.4 }}
                className="absolute top-2 right-1 sm:-right-4 bg-white/95 backdrop-blur-md px-3.5 py-2 rounded-2xl shadow-lg border border-gray-100 flex items-center gap-2.5 cursor-pointer hover:scale-105 transition-transform"
                onClick={() => navigate('/report')}
              >
                <div className="w-8 h-8 rounded-xl bg-blue-600 text-white flex items-center justify-center shadow-xs">
                  <Trash2 className="w-4 h-4" />
                </div>
                <div className="text-left">
                  <div className="font-heading font-bold text-xs text-[#0B1528] leading-tight">
                    Waste
                  </div>
                  <div className="text-[10px] text-gray-500 font-medium">Management</div>
                </div>
              </motion.div>

              {/* 3. Water Supply (Bottom-Left) */}
              <motion.div
                animate={{ y: [0, -6, 0] }}
                transition={{ duration: 4.2, repeat: Infinity, ease: 'easeInOut', delay: 0.8 }}
                className="absolute bottom-6 -left-2 sm:-left-4 bg-white/95 backdrop-blur-md px-3.5 py-2 rounded-2xl shadow-lg border border-gray-100 flex items-center gap-2.5 cursor-pointer hover:scale-105 transition-transform"
                onClick={() => navigate('/report')}
              >
                <div className="w-8 h-8 rounded-xl bg-blue-600 text-white flex items-center justify-center shadow-xs">
                  <Droplets className="w-4 h-4" />
                </div>
                <div className="text-left">
                  <div className="font-heading font-bold text-xs text-[#0B1528] leading-tight">
                    Water
                  </div>
                  <div className="text-[10px] text-gray-500 font-medium">Supply</div>
                </div>
              </motion.div>

              {/* 4. Street Lights (Right-Middle) */}
              <motion.div
                animate={{ y: [0, 6, 0] }}
                transition={{ duration: 3.6, repeat: Infinity, ease: 'easeInOut', delay: 0.2 }}
                className="absolute top-1/2 -right-3 sm:-right-6 -translate-y-1/2 bg-white/95 backdrop-blur-md px-3.5 py-2 rounded-2xl shadow-lg border border-gray-100 flex items-center gap-2.5 cursor-pointer hover:scale-105 transition-transform"
                onClick={() => navigate('/report')}
              >
                <div className="w-8 h-8 rounded-xl bg-blue-600 text-white flex items-center justify-center shadow-xs">
                  <Lightbulb className="w-4 h-4" />
                </div>
                <div className="text-left">
                  <div className="font-heading font-bold text-xs text-[#0B1528] leading-tight">
                    Street
                  </div>
                  <div className="text-[10px] text-gray-500 font-medium">Lights</div>
                </div>
              </motion.div>
            </motion.div>
          </div>
        </div>
      </section>

      {/* ── 4. FEATURE CARDS (Immediately Below Hero) ── */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pb-20">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {/* CARD 1: 30-Second Reports */}
          <motion.div
            whileHover={{ y: -5, boxShadow: '0 20px 25px -5px rgba(245, 158, 11, 0.12)' }}
            transition={{ duration: 0.25 }}
            className="relative rounded-3xl p-6 sm:p-7 bg-gradient-to-br from-[#FFFBEB] via-[#FEF3C7]/40 to-[#FFF7ED] border border-[#FDE68A] overflow-hidden flex flex-col justify-between group shadow-sm"
          >
            {/* Watermark Illustration */}
            <div className="absolute right-0 bottom-0 w-32 h-32 opacity-85 pointer-events-none transition-transform group-hover:scale-110">
              <img
                src="/watermark_dome.png"
                alt="Civic Dome"
                className="w-full h-full object-contain mix-blend-multiply"
              />
            </div>

            <div className="relative z-10 space-y-3">
              <div className="w-12 h-12 rounded-full bg-[#FEF3C7] text-[#D97706] flex items-center justify-center shadow-xs border border-amber-200">
                <Camera className="w-6 h-6" />
              </div>
              <h3 className="font-heading font-extrabold text-2xl text-[#0B1528] pt-1">
                30-Second Reports
              </h3>
              <p className="text-xs sm:text-sm text-gray-600 leading-relaxed max-w-[240px]">
                Snap a photo, drop a pin, done. AI categorizes and routes instantly.
              </p>
            </div>

            <div className="pt-6 relative z-10">
              <Link
                to="/report"
                className="inline-flex items-center gap-1.5 text-xs font-bold text-[#D97706] hover:text-[#B45309] group-hover:translate-x-1 transition-transform"
              >
                Report Now <ArrowRight className="w-4 h-4" />
              </Link>
            </div>
          </motion.div>

          {/* CARD 2: AI-Powered Triage */}
          <motion.div
            whileHover={{ y: -5, boxShadow: '0 20px 25px -5px rgba(20, 184, 166, 0.12)' }}
            transition={{ duration: 0.25 }}
            className="relative rounded-3xl p-6 sm:p-7 bg-gradient-to-br from-[#F0FDFA] via-[#CCFBF1]/40 to-[#ECFDF5] border border-[#99F6E4] overflow-hidden flex flex-col justify-between group shadow-sm"
          >
            {/* Watermark Illustration */}
            <div className="absolute right-0 bottom-0 w-32 h-32 opacity-85 pointer-events-none transition-transform group-hover:scale-110">
              <img
                src="/watermark_robot.png"
                alt="AI Robot"
                className="w-full h-full object-contain mix-blend-multiply"
              />
            </div>

            <div className="relative z-10 space-y-3">
              <div className="w-12 h-12 rounded-full bg-[#CCFBF1] text-[#0D9488] flex items-center justify-center shadow-xs border border-teal-200">
                <BarChart3 className="w-6 h-6" />
              </div>
              <h3 className="font-heading font-extrabold text-2xl text-[#0B1528] pt-1">
                AI-Powered Triage
              </h3>
              <p className="text-xs sm:text-sm text-gray-600 leading-relaxed max-w-[240px]">
                Automatically categorize, prioritize and detect duplicate complaints.
              </p>
            </div>

            <div className="pt-6 relative z-10">
              <Link
                to="/municipal-console"
                className="inline-flex items-center gap-1.5 text-xs font-bold text-[#0D9488] hover:text-[#0F766E] group-hover:translate-x-1 transition-transform"
              >
                Learn More <ArrowRight className="w-4 h-4" />
              </Link>
            </div>
          </motion.div>

          {/* CARD 3: Live City Map */}
          <motion.div
            whileHover={{ y: -5, boxShadow: '0 20px 25px -5px rgba(99, 102, 241, 0.12)' }}
            transition={{ duration: 0.25 }}
            className="relative rounded-3xl p-6 sm:p-7 bg-gradient-to-br from-[#EEF2FF] via-[#E0E7FF]/40 to-[#F5F3FF] border border-[#C7D2FE] overflow-hidden flex flex-col justify-between group shadow-sm"
          >
            {/* Watermark Illustration */}
            <div className="absolute right-0 bottom-0 w-32 h-32 opacity-85 pointer-events-none transition-transform group-hover:scale-110">
              <img
                src="/watermark_map.png"
                alt="City Map"
                className="w-full h-full object-contain mix-blend-multiply"
              />
            </div>

            <div className="relative z-10 space-y-3">
              <div className="w-12 h-12 rounded-full bg-[#E0E7FF] text-[#4F46E5] flex items-center justify-center shadow-xs border border-indigo-200">
                <MapPin className="w-6 h-6" />
              </div>
              <h3 className="font-heading font-extrabold text-2xl text-[#0B1528] pt-1">
                Live City Map
              </h3>
              <p className="text-xs sm:text-sm text-gray-600 leading-relaxed max-w-[240px]">
                Real-time heatmaps, hotspot detection, and ward-level analytics.
              </p>
            </div>

            <div className="pt-6 relative z-10">
              <Link
                to="/transparency"
                className="inline-flex items-center gap-1.5 text-xs font-bold text-[#4F46E5] hover:text-[#4338CA] group-hover:translate-x-1 transition-transform"
              >
                Explore Map <ArrowRight className="w-4 h-4" />
              </Link>
            </div>
          </motion.div>
        </div>
      </section>

      {/* ── 5. ABOUT SECTION ── */}
      <section id="about" className="py-20 bg-gray-50/70 border-t border-gray-100">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center max-w-3xl mx-auto space-y-3">
            <span className="text-xs font-bold text-[#0D9488] tracking-widest uppercase bg-teal-50 border border-teal-200/60 px-3 py-1 rounded-full">
              ABOUT CIVICAI
            </span>
            <h2 className="font-heading font-extrabold text-3xl sm:text-4xl text-[#0B1528]">
              Empowering Cities with Intelligent Public Redressal
            </h2>
            <p className="text-sm sm:text-base text-gray-600 leading-relaxed">
              CivicAI is a production-grade civic management operating system built for Municipal Corporations. We bridge the gap between citizen reporting and on-ground field execution through cutting-edge multimodal machine learning.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-4 gap-6 mt-14">
            <div className="bg-white p-6 rounded-2xl border border-gray-100 shadow-xs space-y-2">
              <div className="w-10 h-10 rounded-xl bg-teal-50 text-teal-600 flex items-center justify-center font-bold">
                01
              </div>
              <h4 className="font-heading font-bold text-base text-[#0B1528]">Citizen-First</h4>
              <p className="text-xs text-gray-500 leading-relaxed">
                No complex forms. Snap a picture, auto-locate via GPS, and submit in under 30 seconds.
              </p>
            </div>

            <div className="bg-white p-6 rounded-2xl border border-gray-100 shadow-xs space-y-2">
              <div className="w-10 h-10 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center font-bold">
                02
              </div>
              <h4 className="font-heading font-bold text-base text-[#0B1528]">Sub-3s CPU Triage</h4>
              <p className="text-xs text-gray-500 leading-relaxed">
                NLP and vision classifiers categorize, prioritize, and assign to departments instantly on commodity CPUs.
              </p>
            </div>

            <div className="bg-white p-6 rounded-2xl border border-gray-100 shadow-xs space-y-2">
              <div className="w-10 h-10 rounded-xl bg-indigo-50 text-indigo-600 flex items-center justify-center font-bold">
                03
              </div>
              <h4 className="font-heading font-bold text-base text-[#0B1528]">SLA Accountability</h4>
              <p className="text-xs text-gray-500 leading-relaxed">
                Strict multi-tier escalation bots (L1 to L3) prevent grievances from languishing unaddressed.
              </p>
            </div>

            <div className="bg-white p-6 rounded-2xl border border-gray-100 shadow-xs space-y-2">
              <div className="w-10 h-10 rounded-xl bg-rose-50 text-rose-600 flex items-center justify-center font-bold">
                04
              </div>
              <h4 className="font-heading font-bold text-base text-[#0B1528]">Photographic Proof</h4>
              <p className="text-xs text-gray-500 leading-relaxed">
                Field operatives upload resolution proof verified by citizens using split before/after sliders.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* ── 6. FEATURES DEEP DIVE ── */}
      <section id="features" className="py-20 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="text-center max-w-3xl mx-auto space-y-3 mb-14">
          <span className="text-xs font-bold text-[#D97706] tracking-widest uppercase bg-amber-50 border border-amber-200/60 px-3 py-1 rounded-full">
            INTELLIGENT CAPABILITIES
          </span>
          <h2 className="font-heading font-extrabold text-3xl sm:text-4xl text-[#0B1528]">
            Engineered for Modern Governance
          </h2>
          <p className="text-sm sm:text-base text-gray-600">
            From spatial clustering to multimodal duplicate suppression, every module is designed for accuracy and speed.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
          <div className="bg-white p-7 rounded-3xl border border-gray-100 shadow-xs space-y-4 hover:border-teal-200 transition">
            <div className="w-12 h-12 rounded-2xl bg-teal-50 text-teal-600 flex items-center justify-center">
              <Sparkles className="w-6 h-6" />
            </div>
            <h3 className="font-heading font-bold text-xl text-[#0B1528]">Explainable Priority Chips</h3>
            <p className="text-xs sm:text-sm text-gray-600 leading-relaxed">
              No opaque black-box decisions. CivicAI breaks down priority into top-3 transparent rationale chips (e.g. Traffic Arterial Hazard, Repeat Cluster, School Zone Proximity).
            </p>
          </div>

          <div className="bg-white p-7 rounded-3xl border border-gray-100 shadow-xs space-y-4 hover:border-amber-200 transition">
            <div className="w-12 h-12 rounded-2xl bg-amber-50 text-amber-600 flex items-center justify-center">
              <Shield className="w-6 h-6" />
            </div>
            <h3 className="font-heading font-bold text-xl text-[#0B1528]">Duplicate Detection</h3>
            <p className="text-xs sm:text-sm text-gray-600 leading-relaxed">
              Fuses a 150m spatial radius query with 0.5 text Jaccard similarity, 0.3 perceptual image hash (pHash), and distance decay. Prompting citizens with 1-click &quot;Me Too&quot; upvotes.
            </p>
          </div>

          <div className="bg-white p-7 rounded-3xl border border-gray-100 shadow-xs space-y-4 hover:border-indigo-200 transition">
            <div className="w-12 h-12 rounded-2xl bg-indigo-50 text-indigo-600 flex items-center justify-center">
              <MapPin className="w-6 h-6" />
            </div>
            <h3 className="font-heading font-bold text-xl text-[#0B1528]">Spatial Hotspot Clusters</h3>
            <p className="text-xs sm:text-sm text-gray-600 leading-relaxed">
              HDBSCAN clustering automatically aggregates localized complaints into convex hull polygons with severity scores, helping city administrators deploy targeted maintenance drives.
            </p>
          </div>
        </div>
      </section>

      {/* ── 7. HOW IT WORKS SECTION ── */}
      <section id="how-it-works" className="py-20 bg-gray-50/70 border-t border-gray-100">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center max-w-2xl mx-auto space-y-3 mb-14">
            <span className="text-xs font-bold text-[#4F46E5] tracking-widest uppercase bg-indigo-50 border border-indigo-200/60 px-3 py-1 rounded-full">
              WORKFLOW
            </span>
            <h2 className="font-heading font-extrabold text-3xl sm:text-4xl text-[#0B1528]">
              From Report to Resolution in 4 Steps
            </h2>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-4 gap-6 relative">
            {[
              {
                step: '01',
                title: 'Snap & Locate',
                desc: 'Upload photo with camera, drop a pin on the Leaflet map with automatic ward detection.',
                icon: Camera,
              },
              {
                step: '02',
                title: 'AI Auto-Triage',
                desc: 'Multilingual MiniLM + Vision model classifies category, assigns department, and sets SLA.',
                icon: Sparkles,
              },
              {
                step: '03',
                title: 'Field Execution',
                desc: 'Field operatives receive turn-by-turn navigation on mobile PWA and complete remediation.',
                icon: Building2,
              },
              {
                step: '04',
                title: 'Citizen Verified',
                desc: 'Citizens inspect after-photo proofs, confirm resolution with 1-5 stars, and earn Civic Points.',
                icon: FileCheck,
              },
            ].map((st, i) => (
              <div key={i} className="bg-white p-6 rounded-2xl border border-gray-100 shadow-xs space-y-3 relative">
                <div className="text-xs font-mono font-extrabold text-[#D97706] bg-amber-50 w-8 h-8 rounded-lg flex items-center justify-center">
                  {st.step}
                </div>
                <h4 className="font-heading font-bold text-base text-[#0B1528]">{st.title}</h4>
                <p className="text-xs text-gray-500 leading-relaxed">{st.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ── 8. CONTACT & HELPLINES SECTION ── */}
      <section id="contact" className="py-20 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="bg-[#0A192F] text-white rounded-3xl p-8 sm:p-12 shadow-xl border border-navy-400/40 grid grid-cols-1 lg:grid-cols-2 gap-8 items-center">
          <div className="space-y-4">
            <span className="text-xs font-bold text-teal-400 tracking-wider uppercase font-mono">
              24/7 MUNICIPAL HELPLINE
            </span>
            <h2 className="font-heading font-extrabold text-3xl sm:text-4xl text-white leading-tight">
              Dehradun Municipal Control Room
            </h2>
            <p className="text-sm text-gray-300 leading-relaxed max-w-md">
              Need immediate emergency civic dispatch? Our centralized municipal control room operates 24 hours a day, 7 days a week.
            </p>

            <div className="space-y-3 pt-2 text-sm text-gray-200">
              <div className="flex items-center gap-3">
                <Phone className="w-4 h-4 text-amber-400" />
                <span>Control Room: 0135-2651477 / Toll Free: 1800-180-2094</span>
              </div>
              <div className="flex items-center gap-3">
                <Mail className="w-4 h-4 text-teal-400" />
                <span>grievances@nagarnigamdehradun.com</span>
              </div>
              <div className="flex items-center gap-3">
                <Building2 className="w-4 h-4 text-sky-400" />
                <span>Nagar Nigam Dehradun, Near Clock Tower, Uttarakhand - 248001</span>
              </div>
            </div>
          </div>

          <div className="bg-white/10 backdrop-blur-md rounded-2xl p-6 border border-white/10 space-y-4 text-center sm:text-left">
            <h3 className="font-heading font-bold text-xl text-white">Have a Citizen Inquiry?</h3>
            <p className="text-xs text-gray-300">
              Our automated AI assistant can answer questions about municipal policies, ward officials, and tracking IDs right now.
            </p>
            <div className="pt-2 flex flex-col sm:flex-row gap-3">
              <Link
                to="/report"
                className="px-6 py-3 rounded-full bg-saffron hover:bg-saffron-500 text-white font-bold text-xs text-center shadow-md transition"
              >
                File an Issue Now
              </Link>
              <Link
                to="/transparency"
                className="px-6 py-3 rounded-full bg-white/20 hover:bg-white/30 text-white font-bold text-xs text-center transition"
              >
                Open Transparency Portal
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* ── 9. FOOTER ── */}
      <footer className="border-t border-gray-100 py-10 bg-white">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-gray-500">
          <div className="flex items-center gap-2">
            <img src="/logo.png" alt="CivicAI" className="w-6 h-6 rounded-full" />
            <span className="font-bold text-gray-700">CivicAI</span>
            <span>• Dehradun Smart City Municipal Redressal Platform</span>
          </div>

          <div className="flex items-center gap-6">
            <Link to="/transparency" className="hover:text-gray-900 transition">
              City Portal
            </Link>
            <Link to="/report" className="hover:text-gray-900 transition">
              File Grievance
            </Link>
            <Link to="/track" className="hover:text-gray-900 transition">
              Track
            </Link>
            <Link to="/login" className="hover:text-gray-900 transition">
              Officer Login
            </Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
