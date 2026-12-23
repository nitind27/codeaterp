'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import toast from 'react-hot-toast';

export default function LoginPage() {
  const router = useRouter();
  const [formData, setFormData] = useState({ email: '', password: '' });
  const [errors, setErrors] = useState({ email: '', password: '' });
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);

  useEffect(() => {
    if (typeof window !== 'undefined') {
      const urlParams = new URLSearchParams(window.location.search);
      if (urlParams.get('sessionExpired') === 'true') {
        setError('You logged in from another device. Your previous session has been logged out.');
        toast.error('Session expired — another device signed in.', { duration: 6000 });
        window.history.replaceState({}, document.title, '/login');
      }
    }
  }, []);

  const validateEmail = (email) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    const newErrors = { email: '', password: '' };
    let invalid = false;

    if (!formData.email) {
      newErrors.email = 'Email is required';
      invalid = true;
    } else if (!validateEmail(formData.email)) {
      newErrors.email = 'Enter a valid email address';
      invalid = true;
    }

    if (!formData.password) {
      newErrors.password = 'Password is required';
      invalid = true;
    } else if (formData.password.length < 6) {
      newErrors.password = 'Password must be at least 6 characters';
      invalid = true;
    }

    setErrors(newErrors);
    if (invalid) return;

    setLoading(true);
    try {
      const response = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(formData),
      });
      const data = await response.json();
      if (data.success) {
        localStorage.setItem('token', data.token);
        localStorage.setItem('sessionToken', data.sessionToken);
        localStorage.setItem('user', JSON.stringify(data.user));
        toast.success(data.previousSessionLoggedOut ? 'Logged in! Previous device signed out.' : 'Welcome to Codeat Infotech ERP!');
        router.push('/dashboard');
      } else {
        const msg = data.error || 'Invalid email or password.';
        setError(msg);
        toast.error(msg);
      }
    } catch {
      const msg = 'Network error. Please try again.';
      setError(msg);
      toast.error(msg);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#0b1324] flex flex-col items-center justify-center px-4 py-10">
      <div className="w-full max-w-md">
        <div className="bg-white rounded-2xl shadow-2xl overflow-hidden border border-slate-800">
          {/* Dark Brand Header Strip */}
          <div className="bg-gradient-to-r from-[#0f172a] via-[#15253d] to-[#196B7A] px-8 py-6 text-center text-white">
            <div className="mx-auto mb-3 w-16 h-16 p-1.5 rounded-2xl bg-white/10 border border-white/20 shadow-md flex items-center justify-center">
              <img src="/letterhead/top.png" alt="Codeat Infotech" className="h-full w-full object-contain drop-shadow" />
            </div>
            <h1 className="text-xl font-extrabold tracking-tight">CODEAT <span className="text-cyan-300">INFOTECH</span></h1>
            <p className="text-xs text-slate-200 mt-1">Enterprise ERP · Sign in to your workspace</p>
          </div>

          {/* Crisp White Form Body */}
          <div className="p-8">
            {error && (
              <div className="mb-5 p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-medium">
                {error}
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1.5">
                  Email Address
                </label>
                <input
                  type="email"
                  value={formData.email}
                  onChange={(e) => { setFormData({ ...formData, email: e.target.value }); setErrors({ ...errors, email: '' }); setError(''); }}
                  placeholder="name@codeatinfotech.com"
                  className="input-field"
                  autoComplete="email"
                />
                {errors.email && <p className="text-xs text-rose-600 mt-1">{errors.email}</p>}
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1.5">
                  Password
                </label>
                <div className="relative">
                  <input
                    type={showPassword ? 'text' : 'password'}
                    value={formData.password}
                    onChange={(e) => { setFormData({ ...formData, password: e.target.value }); setErrors({ ...errors, password: '' }); setError(''); }}
                    placeholder="••••••••"
                    className="input-field pr-14"
                    autoComplete="current-password"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((p) => !p)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-xs font-semibold text-slate-500 hover:text-[#0f172a]"
                  >
                    {showPassword ? 'Hide' : 'Show'}
                  </button>
                </div>
                {errors.password && <p className="text-xs text-rose-600 mt-1">{errors.password}</p>}
              </div>

              <button
                type="submit"
                disabled={loading}
                className="btn-primary w-full h-[42px] text-sm font-bold flex items-center justify-center gap-2 disabled:opacity-60 mt-2"
              >
                {loading ? 'Signing in...' : 'Sign In →'}
              </button>
            </form>

            <div className="mt-6 pt-4 border-t border-slate-100 text-center text-[11px] text-slate-500 flex items-center justify-center gap-2 flex-wrap">
              <span>Admin · HR · Project Manager · Staff · Student Portals</span>
              <span>·</span>
              <a href="/privacy" className="font-semibold text-[#196B7A] hover:underline">
                Privacy Policy
              </a>
              <span>·</span>
              <a href="/terms" className="font-semibold text-[#196B7A] hover:underline">
                Terms &amp; Conditions
              </a>
            </div>
          </div>
        </div>
        <p className="text-center text-[11px] text-slate-300 mt-4">
          © {new Date().getFullYear()} Codeat Infotech · Surat, Gujarat
        </p>
      </div>
    </div>
  );
}
