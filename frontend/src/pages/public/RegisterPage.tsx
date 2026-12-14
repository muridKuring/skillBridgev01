import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import AuthLayout from '../../components/layout/AuthLayout';
import { useAuth } from '../../context/useAuth';

const INPUT =
  'w-full px-4 py-2.5 text-sm rounded-md border-2 border-slate-900 bg-[#FAF6EE] placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-[#2563EB]';
const LABEL = 'block text-xs font-bold text-slate-900 mb-1.5';

export default function RegisterPage() {
  const navigate = useNavigate();
  const { register } = useAuth();

  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [educationStatus, setEducationStatus] = useState('');
  const [whatsapp, setWhatsapp] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [agreed, setAgreed] = useState(false);

  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [successMsg, setSuccessMsg] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    setSuccessMsg('');

    if (password.length < 8) {
      setErrorMsg('Kata sandi minimal harus 8 karakter.');
      return;
    }
    if (password !== confirmPassword) {
      setErrorMsg('Konfirmasi kata sandi tidak cocok.');
      return;
    }
    if (!agreed) {
      setErrorMsg('Kamu harus menyetujui Syarat & Ketentuan serta Kebijakan Privasi.');
      return;
    }

    setLoading(true);
    try {
      await register({
        fullName,
        email,
        educationStatus,
        whatsapp,
        password,
      });
      setSuccessMsg('Pendaftaran berhasil! Mengarahkan ke halaman masuk...');
      setTimeout(() => navigate('/login'), 1500);
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal mendaftarkan akun. Coba lagi.');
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
      {errorMsg && (
        <div
          role="alert"
          className="mb-4 p-3 rounded-lg bg-red-50 border-2 border-red-600 text-red-700 text-xs font-semibold"
        >
          {errorMsg}
        </div>
      )}

      {successMsg && (
        <div
          role="status"
          className="mb-4 p-3 rounded-lg bg-emerald-50 border-2 border-emerald-600 text-emerald-800 text-xs font-semibold"
        >
          {successMsg}
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-4">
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
              placeholder="Alex Morgan"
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

          <div>
            <label htmlFor="reg-edu" className={LABEL}>
              Status Pendidikan
            </label>
            <div className="relative">
              <select
                id="reg-edu"
                required
                value={educationStatus}
                onChange={(e) => setEducationStatus(e.target.value)}
                className={`${INPUT} appearance-none pr-10 ${educationStatus ? 'text-slate-900' : 'text-slate-500'}`}
              >
                <option value="" disabled>
                  Pilih status (Pelajar SMA/SMK / Mahasiswa)
                </option>
                <option value="Pelajar SMA/SMK">Pelajar SMA/SMK</option>
                <option value="Mahasiswa">Mahasiswa</option>
                <option value="Fresh Graduate">Fresh Graduate</option>
              </select>
              <svg
                className="pointer-events-none absolute right-4 top-1/2 -translate-y-1/2"
                width="12"
                height="8"
                viewBox="0 0 12 8"
                fill="none"
                aria-hidden="true"
              >
                <path d="m1 1.5 5 5 5-5" stroke="#0f172a" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
            </div>
          </div>

          <div>
            <label htmlFor="reg-wa" className={LABEL}>
              Nomor WhatsApp / Kontak
            </label>
            <input
              id="reg-wa"
              type="tel"
              required
              autoComplete="tel"
              value={whatsapp}
              onChange={(e) => setWhatsapp(e.target.value)}
              placeholder="0812xxxxxxx"
              className={INPUT}
            />
          </div>

          <div>
            <label htmlFor="reg-pass" className={LABEL}>
              Kata Sandi
            </label>
            <input
              id="reg-pass"
              type="password"
              required
              minLength={8}
              autoComplete="new-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Minimal 8 karakter"
              className={INPUT}
            />
          </div>

          <div>
            <label htmlFor="reg-confirm" className={LABEL}>
              Konfirmasi Kata Sandi
            </label>
            <input
              id="reg-confirm"
              type="password"
              required
              minLength={8}
              autoComplete="new-password"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              placeholder="Ulangi kata sandi Anda"
              className={INPUT}
            />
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
          {loading ? 'Mendaftarkan...' : 'Daftar Sekarang →'}
        </button>
      </form>
    </AuthLayout>
  );
}