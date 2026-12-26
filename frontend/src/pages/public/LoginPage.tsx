import React, { useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { getSafeRedirectTarget } from '../../utils/authRedirect';
import AuthLayout from '../../components/layout/AuthLayout';
import { useAuth } from '../../context/useAuth';
import { getSupabaseAuthErrorMessage } from '../../constants/labels';

const INPUT =
  'w-full px-4 py-2.5 text-sm rounded-lg border-2 border-slate-900 bg-[#FAF6EE] placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-[#2563EB]';
const LABEL = 'block text-xs font-bold text-slate-900 mb-1.5';

export default function LoginPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const { login, loginAsDemo } = useAuth();
  const redirectTo = getSafeRedirectTarget(location.state);

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loadingMode, setLoadingMode] = useState<'form' | 'demo' | null>(null);
  const [errorMsg, setErrorMsg] = useState('');

  const isBusy = loadingMode !== null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isBusy) return;

    setErrorMsg('');
    setLoadingMode('form');
    try {
      await login(email.trim(), password);
      navigate(redirectTo, { replace: true });
    } catch (err: unknown) {
      setErrorMsg(getSupabaseAuthErrorMessage(err));
    } finally {
      setLoadingMode(null);
    }
  };

  const handleDemoLogin = async () => {
    if (isBusy) return;

    setErrorMsg('');
    setLoadingMode('demo');
    try {
      await loginAsDemo();
      navigate(redirectTo, { replace: true });
    } catch (err: unknown) {
      setErrorMsg(getSupabaseAuthErrorMessage(err));
    } finally {
      setLoadingMode(null);
    }
  };

  const demoCard = (
    <section className="bg-white border-2 border-slate-900 rounded-2xl shadow-[4px_4px_0px_#0f172a] overflow-hidden">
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
      {errorMsg && (
        <div
          role="alert"
          className="mb-4 p-3 rounded-lg bg-red-50 border-2 border-red-600 text-red-700 text-xs font-semibold"
        >
          {errorMsg}
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-4">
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
          <input
            id="login-password"
            type="password"
            required
            autoComplete="current-password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="Masukkan kata sandi"
            className={INPUT}
          />
        </div>

        <button
          type="submit"
          disabled={isBusy}
          className="w-full py-3 px-4 bg-[#FFD600] hover:bg-yellow-400 disabled:opacity-60 text-slate-950 font-extrabold text-sm rounded-lg border-2 border-slate-900 shadow-[4px_4px_0px_#0f172a] active:translate-x-[1px] active:translate-y-[1px] active:shadow-none transition-all cursor-pointer"
        >
          {loadingMode === 'form' ? 'Memproses...' : 'Masuk →'}
        </button>
      </form>
    </AuthLayout>
  );
}