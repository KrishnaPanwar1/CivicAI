import { Link, useLocation } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import {
  FilePlus,
  Search,
  UserCheck,
  BarChart3,
  Sun,
  Moon,
  LogOut,
  LogIn,
  Menu,
  X,
} from 'lucide-react';
import { useAuthStore } from '../../stores/authStore';
import { useState, useEffect } from 'react';
import { signOut } from '../../services/auth';
import toast from 'react-hot-toast';

export default function Navbar() {
  const { i18n } = useTranslation();
  const location = useLocation();
  const { user, isAuthenticated, logout } = useAuthStore();
  const [isDark, setIsDark] = useState(false);
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);

  useEffect(() => {
    const isDarkMode = document.documentElement.classList.contains('dark');
    setIsDark(isDarkMode);
  }, []);

  useEffect(() => {
    setIsMobileMenuOpen(false);
  }, [location.pathname]);

  const toggleDarkMode = () => {
    if (document.documentElement.classList.contains('dark')) {
      document.documentElement.classList.remove('dark');
      setIsDark(false);
      localStorage.setItem('theme', 'light');
    } else {
      document.documentElement.classList.add('dark');
      setIsDark(true);
      localStorage.setItem('theme', 'dark');
    }
  };

  const toggleLanguage = () => {
    const nextLang = i18n.language.startsWith('hi') ? 'en' : 'hi';
    i18n.changeLanguage(nextLang);
  };

  const navLinks = [
    { to: '/report', label: 'Report a Problem', icon: FilePlus },
    { to: '/track', label: 'Track', icon: Search },
    { to: '/transparency', label: 'Public Transparency & Hotspots', icon: BarChart3 },
    { to: '/citizen', label: 'Citizen Dashboard', icon: UserCheck },
  ];

  return (
    <header className="sticky top-0 z-40 bg-white/95 dark:bg-navy/95 backdrop-blur-md border-b border-gray-200/80 dark:border-navy-400/80 shadow-sm">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-4">
        {/* Brand */}
        <Link to="/" className="flex items-center gap-2.5 flex-shrink-0">
          <img
            src="/logo.png"
            alt="CivicAI"
            className="w-10 h-10 rounded-xl object-cover shadow-md shadow-navy/10 dark:shadow-saffron/10 border border-gray-100 dark:border-navy-300 bg-white"
          />
          <div>
            <div className="font-heading font-black text-lg text-navy dark:text-white leading-none">
              CivicAI
            </div>
            <div className="text-[10px] font-bold text-saffron tracking-wider uppercase">
              Dehradun Smart City
            </div>
          </div>
        </Link>

        {/* Links */}
        <nav className="hidden lg:flex items-center gap-1 overflow-x-auto py-1">
          {navLinks.map((item) => {
            const Icon = item.icon;
            const isActive = location.pathname === item.to || (item.to !== '/' && location.pathname.startsWith(item.to));
            return (
              <Link
                key={item.to}
                to={item.to}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition ${
                  isActive
                    ? 'bg-navy dark:bg-saffron text-white dark:text-navy font-bold shadow-sm'
                    : 'text-navy-300 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-navy-400 hover:text-navy dark:hover:text-white'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                {item.label}
              </Link>
            );
          })}
        </nav>

        <button
          type="button"
          onClick={() => setIsMobileMenuOpen((open) => !open)}
          aria-expanded={isMobileMenuOpen}
          aria-label={isMobileMenuOpen ? 'Close navigation menu' : 'Open navigation menu'}
          className="lg:hidden p-2 rounded-lg text-navy dark:text-gray-200 hover:bg-gray-100 dark:hover:bg-navy-400 transition"
        >
          {isMobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
        </button>

        {/* Controls */}
        <div className="flex items-center gap-2">
          {/* Language Switch */}
          <button
            onClick={toggleLanguage}
            title="Toggle English / हिन्दी"
            className="px-2.5 py-1 rounded-lg border border-gray-200 dark:border-navy-400 text-xs font-bold text-navy dark:text-gray-200 hover:bg-gray-100 dark:hover:bg-navy-400 transition"
          >
            {i18n.language.startsWith('hi') ? 'English' : 'हिन्दी'}
          </button>

          {/* Dark Mode */}
          <button
            onClick={toggleDarkMode}
            title="Toggle theme"
            className="p-1.5 rounded-lg border border-gray-200 dark:border-navy-400 text-navy-300 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-navy-400 transition"
          >
            {isDark ? <Sun className="w-4 h-4 text-amber-400" /> : <Moon className="w-4 h-4 text-navy" />}
          </button>

          {/* User / Login */}
          {isAuthenticated ? (
            <div className="flex items-center gap-2 pl-1 border-l border-gray-200 dark:border-navy-400">
              <Link
                to={user?.role === 'citizen' ? '/citizen' : '/municipal-console'}
                className="flex items-center gap-2 px-2 py-1 rounded-xl hover:bg-gray-100 dark:hover:bg-navy-300 transition"
                title="Go to your portal"
              >
                {user?.avatar_url ? (
                  <img
                    src={user.avatar_url}
                    alt={user.full_name}
                    className="w-7 h-7 rounded-full object-cover border border-saffron"
                  />
                ) : (
                  <div className="w-7 h-7 rounded-full bg-saffron/20 text-saffron flex items-center justify-center font-bold text-xs">
                    {user?.full_name?.charAt(0) || 'U'}
                  </div>
                )}
                <div className="text-left hidden sm:block">
                  <div className="text-xs font-bold text-navy dark:text-white truncate max-w-[110px]">
                    {user?.full_name}
                  </div>
                  <div className="text-[10px] text-saffron uppercase font-mono font-bold leading-none">
                    {user?.role === 'citizen' ? `⭐ ${user?.civic_points || 50} pts` : user?.role}
                  </div>
                </div>
              </Link>
              <button
                onClick={async () => {
                  try {
                    await signOut();
                    logout();
                  } catch (err: unknown) {
                    toast.error(err instanceof Error ? err.message : 'Sign out failed');
                  }
                }}
                title="Log out"
                className="p-1.5 rounded-lg text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/30 transition"
              >
                <LogOut className="w-4 h-4" />
              </button>
            </div>
          ) : (
            <Link
              to="/citizen"
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-saffron hover:bg-saffron-500 text-white text-xs font-bold shadow-sm transition"
            >
              <LogIn className="w-3.5 h-3.5" />
              <span>Citizen Login</span>
            </Link>
          )}
        </div>
      </div>

      {isMobileMenuOpen && (
        <nav aria-label="Mobile navigation" className="lg:hidden border-t border-gray-200 dark:border-navy-400 bg-white dark:bg-navy px-4 py-3 shadow-lg">
          <div className="max-w-7xl mx-auto grid gap-1">
            <Link
              to="/"
              className="px-3 py-2.5 rounded-lg text-sm font-semibold text-navy dark:text-gray-200 hover:bg-gray-100 dark:hover:bg-navy-400"
            >
              Home
            </Link>
            {navLinks.map((item) => {
              const Icon = item.icon;
              const isActive = location.pathname === item.to || location.pathname.startsWith(`${item.to}/`);
              return (
                <Link
                  key={item.to}
                  to={item.to}
                  className={`flex items-center gap-2 px-3 py-2.5 rounded-lg text-sm font-semibold transition ${
                    isActive
                      ? 'bg-navy dark:bg-saffron text-white dark:text-navy'
                      : 'text-navy-300 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-navy-400'
                  }`}
                >
                  <Icon className="w-4 h-4" />
                  {item.label}
                </Link>
              );
            })}
          </div>
        </nav>
      )}
    </header>
  );
}
