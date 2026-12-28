import React, { useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import AuthLayout from '../../components/layout/AuthLayout';
import Toast from '../../components/ui/Toast';
import { useAuth } from '../../context/useAuth';
import { getSupabaseAuthErrorMessage } from '../../constants/labels';

const INPUT =
  'w-full px-4 py-3 text-sm rounded-md border-2 border-slate-900 bg-[#FAF6EE] placeholder:text-slate-500 transition-all focus:outline-none focus:border-[#2563EB] focus:bg-white focus:ring-4 focus:ring-[#2563EB]/10';
const LABEL = 'block text-xs font-bold text-slate-900 mb-1.5';
const EDUCATION_OPTIONS = ['Pelajar SMA/SMK', 'Mahasiswa', 'Fresh Graduate'] as const;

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

export default function RegisterPage() {
  const navigate = useNavigate();
  const { register } = useAuth();

  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [educationStatus, setEducationStatus] = useState('');
  const [educationOpen, setEducationOpen] = useState(false);
  const [highlightedEducation, setHighlightedEducation] = useState(0);
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [agreed, setAgreed] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);

  const [loading, setLoading] = useState(false);
  const [needsConfirmation, setNeedsConfirmation] = useState(false);
  const [toast, setToast] = useState<{ id: number; tone: 'success' | 'error' | 'info'; message: string } | null>(null);

  const redirectTimerRef = useRef<number | null>(null);
  const educationRef = useRef<HTMLDivElement>(null);
  const selectedEducationIndex = EDUCATION_OPTIONS.findIndex((option) => option === educationStatus);

  useEffect(() => {
    if (!educationOpen) return;
    const onPointerDown = (event: PointerEvent) => {
      if (educationRef.current && !educationRef.current.contains(event.target as Node)) {
        setEducationOpen(false);
      }
    };
    document.addEventListener('pointerdown', onPointerDown);
    return () => document.removeEventListener('pointerdown', onPointerDown);
  }, [educationOpen]);

  const handleEducationKeyDown = (event: React.KeyboardEvent<HTMLButtonElement>) => {
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault();
      const direction = event.key === 'ArrowDown' ? 1 : -1;
      if (!educationOpen) {
        setHighlightedEducation(selectedEducationIndex >= 0 ? selectedEducationIndex : direction > 0 ? 0 : EDUCATION_OPTIONS.length - 1);
        setEducationOpen(true);
      } else {
        setHighlightedEducation((current) => (current + direction + EDUCATION_OPTIONS.length) % EDUCATION_OPTIONS.length);
      }
      return;
    }

    if (event.key === 'Escape' && educationOpen) {
      event.preventDefault();
      setEducationOpen(false);
      return;
    }

    if (event.key === 'Home' && educationOpen) {
      event.preventDefault();
      setHighlightedEducation(0);
      return;
    }

    if (event.key === 'End' && educationOpen) {
      event.preventDefault();
      setHighlightedEducation(EDUCATION_OPTIONS.length - 1);
      return;
    }

    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      if (!educationOpen) {
        setHighlightedEducation(selectedEducationIndex >= 0 ? selectedEducationIndex : 0);
        setEducationOpen(true);
      } else {
        setEducationStatus(EDUCATION_OPTIONS[highlightedEducation]);
        setEducationOpen(false);
      }
    }
  };

  useEffect(() => {
    return () => {
      if (redirectTimerRef.current !== null) {
        window.clearTimeout(redirectTimerRef.current);
      }
    };
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (loading) return;

    if (redirectTimerRef.current !== null) {
      window.clearTimeout(redirectTimerRef.current);
      redirectTimerRef.current = null;
    }

    setNeedsConfirmation(false);

    const trimmedName = fullName.trim();
    const trimmedEmail = email.trim();

    if (!trimmedName) {
      const message = 'Nama lengkap wajib diisi.';
      setToast({ id: Date.now(), tone: 'error', message });
      return;
    }
    if (!trimmedEmail) {
      setToast({ id: Date.now(), tone: 'error', message: 'Email wajib diisi.' });
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
      setToast({ id: Date.now(), tone: 'error', message: 'Format email belum sesuai. Contoh: nama@gmail.com.' });
      return;
    }
    if (!educationStatus) {
      setToast({ id: Date.now(), tone: 'error', message: 'Pilih status pendidikan terlebih dahulu.' });
      return;
    }
    if (password.length < 8) {
      const message = 'Kata sandi minimal harus 8 karakter.';
      setToast({ id: Date.now(), tone: 'error', message });
      return;
    }
    if (password !== confirmPassword) {
      const message = 'Konfirmasi kata sandi tidak cocok.';
      setToast({ id: Date.now(), tone: 'error', message });
      return;
    }
    if (!agreed) {
      const message = 'Anda harus menyetujui Syarat & Ketentuan serta Kebijakan Privasi.';
      setToast({ id: Date.now(), tone: 'error', message });
      return;
    }

    setLoading(true);
    try {
      const result = await register({
        fullName: trimmedName,
        email: trimmedEmail,
        educationStatus,
        whatsapp: '',
        password,
      });

      if (result.needsEmailConfirmation) {
        setNeedsConfirmation(true);
        const message = 'Pendaftaran berhasil! Cek email Anda untuk memverifikasi akun.';
        setToast({ id: Date.now(), tone: 'success', message });
        setPassword('');
        setConfirmPassword('');
      } else {
        const message = 'Pendaftaran berhasil! Mengarahkan ke dashboard...';
        setToast({ id: Date.now(), tone: 'success', message });
        redirectTimerRef.current = window.setTimeout(() => {
          navigate('/dashboard', { replace: true });
        }, 1200);
      }
    } catch (err: unknown) {
      const message = getSupabaseAuthErrorMessage(err);
      setToast({ id: Date.now(), tone: 'error', message });
    } finally {
      setLoading(false);
    }
  };

  return (
    <AuthLayout
      variant="register"
      title="Daftar Akun Baru"
      subtitle="Lengkapi data di bawah ini untuk mulai mengubah keterampilan digital menjadi peluang ekonomi nyata."
    >
      {needsConfirmation && (
        <div
          role="status"
          className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-lg border-2 border-emerald-700 bg-emerald-50 p-3 text-xs font-semibold text-emerald-900"
        >
          <span>Pendaftaran berhasil. Verifikasi email Anda sebelum masuk.</span>
          <Link to="/login" className="font-extrabold underline underline-offset-2">
            Ke Halaman Masuk →
          </Link>
        </div>
      )}

      <form onSubmit={handleSubmit} noValidate className="space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-4">
          <div>
            <label htmlFor="reg-name" className={LABEL}>
              Nama Lengkap
            </label>
            <input
              id="reg-name"
              type="text"
              required
              autoComplete="name"
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              placeholder="Nama lengkap Anda"
              className={INPUT}
            />
          </div>

          <div>
            <label htmlFor="reg-email" className={LABEL}>
              Email Pelajar / Mahasiswa
            </label>
            <input
              id="reg-email"
              type="email"
              required
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="nama@gmail.com"
              className={INPUT}
            />
          </div>

          <div className="sm:col-span-2">
            <label id="reg-edu-label" htmlFor="reg-edu" className={LABEL}>
              Status Pendidikan
            </label>
            <div ref={educationRef} className="relative">
              <button
                id="reg-edu"
                type="button"
                role="combobox"
                aria-haspopup="listbox"
                aria-expanded={educationOpen}
                aria-controls="reg-edu-options"
                aria-activedescendant={educationOpen ? `reg-edu-option-${highlightedEducation}` : undefined}
                aria-labelledby="reg-edu-label"
                aria-required="true"
                onClick={() => {
                  setHighlightedEducation(selectedEducationIndex >= 0 ? selectedEducationIndex : 0);
                  setEducationOpen((open) => !open);
                }}
                onKeyDown={handleEducationKeyDown}
                className={`${INPUT} flex cursor-pointer items-center justify-between gap-3 text-left ${
                  educationStatus ? 'text-slate-900' : 'text-slate-500'
                }`}
              >
                <span className="truncate">{educationStatus || 'Pilih status pendidikan'}</span>
                <svg
                  className={`h-3 w-3 shrink-0 transition-transform ${educationOpen ? 'rotate-180' : ''}`}
                  viewBox="0 0 12 8"
                  fill="none"
                  aria-hidden="true"
                >
                  <path d="m1 1.5 5 5 5-5" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
              </button>
              {educationOpen && (
                <div
                  id="reg-edu-options"
                  role="listbox"
                  aria-labelledby="reg-edu-label"
                  className="sb-rise absolute inset-x-0 top-[calc(100%+6px)] z-20 overflow-hidden rounded-md border-2 border-slate-900 bg-[#FAF6EE] p-1 shadow-[3px_3px_0px_#0f172a]"
                >
                  {EDUCATION_OPTIONS.map((option, index) => {
                    const selected = educationStatus === option;
                    const highlighted = highlightedEducation === index;
                    return (
                      <div
                        key={option}
                        id={`reg-edu-option-${index}`}
                        role="option"
                        aria-selected={selected}
                        onMouseEnter={() => setHighlightedEducation(index)}
                        onMouseDown={(event) => event.preventDefault()}
                        onClick={() => {
                          setEducationStatus(option);
                          setEducationOpen(false);
                        }}
                        className={`flex min-h-11 cursor-pointer items-center justify-between gap-3 rounded-sm border-2 px-3 py-2 text-sm font-semibold text-slate-900 transition-colors ${
                          selected
                            ? 'border-[#2563EB] bg-white'
                            : highlighted
                              ? 'border-slate-300 bg-white'
                              : 'border-transparent hover:bg-white'
                        }`}
                      >
                        <span>{option}</span>
                        {selected && (
                          <svg aria-hidden="true" className="h-4 w-4 shrink-0 text-[#2563EB]" viewBox="0 0 24 24" fill="none">
                            <path d="m5 12 4 4L19 6" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
                          </svg>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>

          <div>
            <label htmlFor="reg-pass" className={LABEL}>
              Kata Sandi
            </label>
            <div className="relative">
              <input
                id="reg-pass"
                type={showPassword ? 'text' : 'password'}
                required
                minLength={8}
                autoComplete="new-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Minimal 8 karakter"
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
            {password.length > 0 && (
              <p className={`mt-1.5 text-[11px] font-bold ${password.length >= 8 ? 'text-emerald-700' : 'text-red-700'}`}>
                {password.length >= 8 ? '✓ Minimal 8 karakter terpenuhi' : `Belum cukup: ${password.length}/8 karakter`}
              </p>
            )}
          </div>

          <div>
            <label htmlFor="reg-confirm" className={LABEL}>
              Konfirmasi Kata Sandi
            </label>
            <div className="relative">
              <input
                id="reg-confirm"
                type={showConfirmPassword ? 'text' : 'password'}
                required
                minLength={8}
                autoComplete="new-password"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                placeholder="Ulangi kata sandi Anda"
                className={`${INPUT} pr-12`}
              />
              <button
                type="button"
                onClick={() => setShowConfirmPassword((visible) => !visible)}
                aria-label={showConfirmPassword ? 'Sembunyikan konfirmasi kata sandi' : 'Tampilkan konfirmasi kata sandi'}
                aria-pressed={showConfirmPassword}
                className="absolute right-2 top-1/2 grid h-9 w-9 -translate-y-1/2 cursor-pointer place-items-center rounded-md text-slate-700 transition-colors hover:bg-slate-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB]"
              >
                <EyeIcon visible={!showConfirmPassword} />
              </button>
            </div>
            {confirmPassword.length > 0 && (
              <p className={`mt-1.5 text-[11px] font-bold ${password === confirmPassword ? 'text-emerald-700' : 'text-red-700'}`}>
                {password === confirmPassword ? '✓ Kata sandi cocok' : 'Kata sandi belum cocok'}
              </p>
            )}
          </div>
        </div>

        <label className="flex items-center gap-3 cursor-pointer select-none">
          <input
            type="checkbox"
            checked={agreed}
            onChange={(e) => setAgreed(e.target.checked)}
            className="peer sr-only"
          />
          <span
            aria-hidden="true"
            className="w-6 h-6 shrink-0 rounded-sm border-2 border-slate-900 bg-white flex items-center justify-center text-base font-bold leading-none text-slate-900 peer-focus-visible:ring-2 peer-focus-visible:ring-[#2563EB]"
          >
            {agreed ? '✓' : ''}
          </span>
          <span className="text-xs text-slate-800">
            Saya menyetujui Syarat &amp; Ketentuan serta Kebijakan Privasi SkillBridge.
          </span>
        </label>

        <button
          type="submit"
          disabled={loading}
          className="w-full py-3.5 px-4 bg-[#FFD600] hover:bg-yellow-400 disabled:opacity-60 text-slate-950 font-extrabold text-sm rounded-sm border-2 border-slate-900 shadow-[4px_4px_0px_#0f172a] active:translate-x-[1px] active:translate-y-[1px] active:shadow-none transition-all cursor-pointer"
        >
          {loading ? (
            <span className="flex items-center justify-center gap-2">
              <span className="h-4 w-4 animate-spin rounded-full border-2 border-slate-950 border-t-transparent" />
              Mendaftarkan...
            </span>
          ) : (
            'Daftar Sekarang →'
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