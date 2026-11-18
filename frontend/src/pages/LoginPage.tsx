import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link, useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import { Eye, EyeOff } from 'lucide-react';
import toast from 'react-hot-toast';
import { signInWithPassword, signUpWithPassword } from '../services/auth';
import { useAuthStore } from '../stores/authStore';

export default function LoginPage() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const login = useAuthStore((s) => s.login);

  const [isRegister, setIsRegister] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);

  const [form, setForm] = useState({
    email: '',
    password: '',
    full_name: '',
    phone: '',
  });

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);

    try {
      if (isRegister) {
        const user = await signUpWithPassword(form.email, form.password, form.full_name, form.phone);
        if (!user) {
          toast.success('Account created. Check your email to confirm it before signing in.');
          setIsRegister(false);
          return;
        }
        login(user);
        toast.success('Account created!');
        navigate(user.role === 'citizen' ? '/citizen' : '/municipal-console');
      } else {
        const user = await signInWithPassword(form.email, form.password);
        login(user);
        toast.success('Welcome back!');
        navigate(user.role === 'citizen' ? '/citizen' : '/municipal-console');
      }
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Something went wrong';
      toast.error(message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#F8FAFC] dark:bg-navy flex items-center justify-center p-4">
      <motion.div
        className="w-full max-w-md"
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5 }}
      >
        {/* Logo */}
        <div className="text-center mb-8">
          <Link to="/" className="inline-flex items-center gap-3">
            <img
              src="/logo.png"
              alt="CivicAI"
              className="w-14 h-14 rounded-2xl object-cover shadow-lg border border-gray-100 dark:border-navy-300 bg-white"
            />
            <div className="text-left">
              <span className="font-heading font-black text-2xl text-navy dark:text-white block leading-tight">
                CivicAI
              </span>
              <span className="text-xs font-bold text-saffron tracking-wider uppercase block">
                Smart Civic Command
              </span>
            </div>
          </Link>
        </div>

        {/* Card */}
        <div className="civic-card">
          <h2 className="font-heading text-2xl font-bold text-navy dark:text-white text-center">
            {isRegister ? t('auth.register_title') : t('auth.login_title')}
          </h2>
          <p className="mt-2 text-sm text-navy-300 dark:text-gray-400 text-center">
            {isRegister ? t('auth.register_subtitle') : t('auth.login_subtitle')}
          </p>

          <form onSubmit={handleSubmit} className="mt-6 space-y-4">
            {isRegister && (
              <div>
                <label className="block text-sm font-medium text-navy dark:text-gray-200 mb-1">
                  {t('auth.full_name')}
                </label>
                <input
                  type="text"
                  required
                  minLength={2}
                  value={form.full_name}
                  onChange={(e) => setForm({ ...form, full_name: e.target.value })}
                  className="w-full px-4 py-3 rounded-xl border border-gray-200 dark:border-navy-300 bg-white dark:bg-navy-400 text-navy dark:text-white focus:ring-2 focus:ring-saffron focus:border-transparent outline-none transition"
                />
              </div>
            )}

            <div>
              <label className="block text-sm font-medium text-navy dark:text-gray-200 mb-1">
                {t('auth.email')}
              </label>
              <input
                type="email"
                required
                value={form.email}
                onChange={(e) => setForm({ ...form, email: e.target.value })}
                className="w-full px-4 py-3 rounded-xl border border-gray-200 dark:border-navy-300 bg-white dark:bg-navy-400 text-navy dark:text-white focus:ring-2 focus:ring-saffron focus:border-transparent outline-none transition"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-navy dark:text-gray-200 mb-1">
                {t('auth.password')}
              </label>
              <div className="relative">
                <input
                  type={showPassword ? 'text' : 'password'}
                  required
                  minLength={isRegister ? 8 : 6}
                  value={form.password}
                  onChange={(e) => setForm({ ...form, password: e.target.value })}
                  className="w-full px-4 py-3 rounded-xl border border-gray-200 dark:border-navy-300 bg-white dark:bg-navy-400 text-navy dark:text-white focus:ring-2 focus:ring-saffron focus:border-transparent outline-none transition pr-12"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-navy-200 hover:text-navy dark:text-gray-400 dark:hover:text-white"
                >
                  {showPassword ? <EyeOff className="w-5 h-5" /> : <Eye className="w-5 h-5" />}
                </button>
              </div>
            </div>

            {isRegister && (
              <div>
                <label className="block text-sm font-medium text-navy dark:text-gray-200 mb-1">
                  {t('auth.phone')}
                </label>
                <input
                  type="tel"
                  value={form.phone}
                  onChange={(e) => setForm({ ...form, phone: e.target.value })}
                  className="w-full px-4 py-3 rounded-xl border border-gray-200 dark:border-navy-300 bg-white dark:bg-navy-400 text-navy dark:text-white focus:ring-2 focus:ring-saffron focus:border-transparent outline-none transition"
                />
              </div>
            )}

            <button
              type="submit"
              disabled={loading}
              className="w-full py-3 rounded-xl bg-saffron hover:bg-saffron-500 disabled:opacity-50 text-white font-semibold transition shadow-sm"
            >
              {loading
                ? '...'
                : isRegister
                ? t('auth.register_button')
                : t('auth.login_button')}
            </button>
          </form>

          <div className="mt-6 text-center text-sm text-navy-300 dark:text-gray-400">
            {isRegister ? t('auth.or_login') : t('auth.or_register')}{' '}
            <button
              onClick={() => setIsRegister(!isRegister)}
              className="text-saffron hover:underline font-medium"
            >
              {isRegister ? t('nav.login') : t('nav.register')}
            </button>
          </div>

        </div>
      </motion.div>
    </div>
  );
}
