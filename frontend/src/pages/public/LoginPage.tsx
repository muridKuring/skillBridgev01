import React, { useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { getSafeRedirectTarget } from '../../utils/authRedirect';
import AuthLayout from '../../components/layout/AuthLayout';
import Toast from '../../components/ui/Toast';
import { useAuth } from '../../context/useAuth';
import { useToast } from '../../context/ToastContext.tsx';
import { getSupabaseAuthErrorMessage } from '../../constants/labels';

const INPUT =
  'w-full px-4 py-3 text-sm rounded-lg border-2 border-slate-900 bg-[#FAF6EE] placeholder:text-slate-500 transition-all focus:outline-none focus:border-[#2563EB] focus:bg-white focus:ring-4 focus:ring-[#2563EB]/10';
const LABEL = 'block text-xs font-bold text-slate-900 mb-1.5';

function EyeIcon({ visible }: { visible: boolean }) {
  return (
    <svg
      width="20"
      height="20"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M2.5 12s3.5-6 9.5-6 9.5 6 9.5 6-3.5 6-9.5 6-9.5-6-9.5-6Z" />
      <circle cx="12" cy="12" r="2.5" />
      {visible && <path d="M4 20 20 4" />}
    </svg>
  );
}

export default function LoginPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const { login, loginAsDemo } = useAuth();
  const notify = useToast();
  const redirectTo = getSafeRedirectTarget(location.state);

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loadingMode, setLoadingMode] = useState<'form' | 'demo' | null>(null);
  const [toast, setToast] = useState<{ id: number; tone: 'success' | 'error' | 'info'; message: string } | null>(null);

  const isBusy = loadingMode !== null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isBusy) return;

    if (!email.trim()) {
      setToast({ id: Date.now(), tone: 'error', message: 'Masukkan email terlebih dahulu.' });
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      setToast({ id: Date.now(), tone: 'error', message: 'Format email belum sesuai. Contoh: nama@gmail.com.' });
      return;
    }
    if (!password) {
      setToast({ id: Date.now(), tone: 'error', message: 'Masukkan kata sandi terlebih dahulu.' });
      return;
    }
    setLoadingMode('form');
    try {
      await login(email.trim(), password);
      notify('Berhasil masuk. Selamat datang kembali!', 'success');
      navigate(redirectTo, { replace: true });
    } catch (err: unknown) {
      const message = getSupabaseAuthErrorMessage(err);
      setToast({ id: Date.now(), tone: 'error', message });
    } finally {
      setLoadingMode(null);
    }
  };

  const handleDemoLogin = async () => {
    if (isBusy) return;

    setLoadingMode('demo');
    try {
      await loginAsDemo();
      notify('Berhasil masuk dengan akun demo.', 'success');
      navigate(redirectTo, { replace: true });
    } catch (err: unknown) {
      const message = getSupabaseAuthErrorMessage(err);
      setToast({ id: Date.now(), tone: 'error', message });
    } finally {
      setLoadingMode(null);
    }
  };

  const demoCard = (
    <section className="sb-rise bg-white border-2 border-slate-900 rounded-2xl shadow-[4px_4px_0px_#0f172a] overflow-hidden">
      <div className="flex items-center gap-2.5 bg-[#0A84FF] border-b-2 border-slate-900 px-5 py-3">
        <span className="w-7 h-7 rounded-md bg-white border-2 border-slate-900 flex items-center justify-center">
          <svg
            width="14"
            height="14"
            viewBox="0 0 24 24"
            fill="#FFD600"
            stroke="#0f172a"
            strokeWidth="2"
            strokeLinejoin="round"
            aria-hidden="true"
          >
            <path d="M12 2l2.4 6.6L21 11l-6.6 2.4L12 20l-2.4-6.6L3 11l6.6-2.4L12 2Z" />
          </svg>
        </span>
        <h2 className="text-lg font-extrabold text-slate-950">Akun Demo (Data Sintetis)</h2>
      </div>
      <div className="p-5">
        <p className="text-sm text-slate-700 mb-4">
          Coba seluruh alur Skill-to-Service tanpa mendaftar
        </p>
        <button
          type="button"
          disabled={isBusy}
          onClick={handleDemoLogin}
          className="w-full py-2.5 px-4 bg-white hover:bg-slate-50 disabled:opacity-60 text-slate-900 font-bold text-sm rounded-lg border-2 border-slate-900 shadow-[3px_3px_0px_#0f172a] active:translate-x-[1px] active:translate-y-[1px] active:shadow-none transition-all cursor-pointer"
        >
          {loadingMode === 'demo'
            ? 'Memproses...'
            : 'Masuk sebagai Steven Aidil (Demo) →'}
        </button>
      </div>
    </section>
  );

  return (
    <AuthLayout variant="login" title="Masuk ke SkillBridge" belowCard={demoCard}>
      <form onSubmit={handleSubmit} noValidate className="space-y-4">
        <div>
          <label htmlFor="login-email" className={LABEL}>
            Email
          </label>
          <input
            id="login-email"
            type="email"
            required
            autoComplete="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="nama@gmail.com"
            className={INPUT}
          />
        </div>

        <div>
          <label htmlFor="login-password" className={LABEL}>
            Kata Sandi
          </label>
          <div className="relative">
            <input
              id="login-password"
              type={showPassword ? 'text' : 'password'}
              required
              autoComplete="current-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Masukkan kata sandi"
              className={`${INPUT} pr-12`}
            />
            <button
              type="button"
              onClick={() => setShowPassword((visible) => !visible)}
              aria-label={showPassword ? 'Sembunyikan kata sandi' : 'Tampilkan kata sandi'}
              aria-pressed={showPassword}
              className="absolute right-2 top-1/2 grid h-9 w-9 -translate-y-1/2 cursor-pointer place-items-center rounded-md text-slate-700 transition-colors hover:bg-slate-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB]"
            >
              <EyeIcon visible={!showPassword} />
            </button>
          </div>
        </div>

        <button
          type="submit"
          disabled={isBusy}
          className="w-full py-3 px-4 bg-[#FFD600] hover:bg-yellow-400 disabled:opacity-60 text-slate-950 font-extrabold text-sm rounded-lg border-2 border-slate-900 shadow-[4px_4px_0px_#0f172a] active:translate-x-[1px] active:translate-y-[1px] active:shadow-none transition-all cursor-pointer"
        >
          {loadingMode === 'form' ? (
            <span className="flex items-center justify-center gap-2">
              <span className="h-4 w-4 animate-spin rounded-full border-2 border-slate-950 border-t-transparent" />
              Memproses...
            </span>
          ) : (
            'Masuk →'
          )}
        </button>
      </form>
      {toast && (
        <Toast
          key={toast.id}
          tone={toast.tone}
          message={toast.message}
          onClose={() => setToast(null)}
        />
      )}
    </AuthLayout>
  );
}