import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import logoS from '../../assets/Logo_S.svg';

interface AuthLayoutProps {
  variant: 'login' | 'register';
  title: string;
  subtitle?: string;
  children: ReactNode;
  /** Kartu tambahan di bawah kartu form (dipakai untuk Akun Demo di halaman login) */
  belowCard?: ReactNode;
}

const SHADOW = 'shadow-[4px_4px_0px_#0f172a]';

function Logo({ className = '' }: { className?: string }) {
  return (
    <div className={`flex items-center gap-3 ${className}`}>
      <div
        className={`w-11 h-11 rounded-xl bg-white border-2 border-slate-900 ${SHADOW} flex items-center justify-center`}
      >
        <img src={logoS} alt="" aria-hidden="true" className="w-7 h-7" />
      </div>
      <span className="text-xl font-extrabold tracking-tight text-slate-900">SkillBridge</span>
    </div>
  );
}

function AuthTabs({ active }: { active: 'login' | 'register' }) {
  const base =
    'flex-1 text-center py-2.5 text-sm font-bold transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#2563EB]';
  return (
    <div className="flex rounded-lg border-2 border-slate-900 overflow-hidden bg-white mb-5 shadow-[2px_2px_0px_#0f172a]">
      <Link
        to="/login"
        aria-current={active === 'login' ? 'page' : undefined}
        className={`${base} ${active === 'login' ? 'bg-[#FFD600]' : 'bg-white hover:bg-slate-50'}`}
      >
        Masuk
      </Link>
      <Link
        to="/daftar"
        aria-current={active === 'register' ? 'page' : undefined}
        className={`${base} border-l-2 border-slate-900 ${
          active === 'register' ? 'bg-[#FFD600]' : 'bg-white hover:bg-slate-50'
        }`}
      >
        Daftar Akun
      </Link>
    </div>
  );
}

function FlowStep({
  no,
  label,
  color,
  children,
}: {
  no: string;
  label: string;
  color: string;
  children: ReactNode;
}) {
  return (
    <div className="flex flex-col items-center gap-2">
      <div className="relative">
        <span className="absolute -top-2 -left-2 z-10 text-[9px] font-bold font-mono bg-white border border-slate-900 rounded px-1 leading-4">
          {no}
        </span>
        <div
          className={`w-16 h-16 rounded-xl border-2 border-slate-900 ${SHADOW} flex items-center justify-center ${color}`}
        >
          {children}
        </div>
      </div>
      <span className="text-[11px] font-bold text-slate-900 text-center">{label}</span>
    </div>
  );
}

function Arrow() {
  return (
    <svg width="28" height="12" viewBox="0 0 28 12" fill="none" className="mb-6 shrink-0" aria-hidden="true">
      <path d="M0 6h26M21 1l5 5-5 5" stroke="#0f172a" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function BrandPanel() {
  return (
    <section
      className={`sb-rise bg-[#FFD600] border-2 border-slate-900 rounded-2xl ${SHADOW} p-6 sm:p-8 flex flex-col`}
    >
      <div className="flex items-center justify-between gap-3">
        <Logo />
        <span className="hidden sm:inline-block font-mono text-[10px] tracking-widest bg-white border-2 border-slate-900 rounded-md px-2.5 py-1 text-slate-900">
          SKILL-TO-SERVICE
        </span>
      </div>

      <h2 className="mt-8 text-4xl sm:text-5xl font-extrabold leading-[1.05] tracking-tight text-slate-950">
        Dari Skill Jadi
        <br />
        Layanan Siap Jual
      </h2>
      <p className="mt-4 text-sm sm:text-base font-semibold text-slate-900 max-w-md">
        Kenali skill-mu, riset peluang pasar, dan susun layanan yang siap ditawarkan.
      </p>

      {/* Alur Skill-to-Service */}
      <div className={`mt-6 bg-[#FAF6EE] border-2 border-slate-900 rounded-xl ${SHADOW} overflow-hidden`}>
        <div className="flex items-center justify-between px-4 py-2 border-b-2 border-slate-900 bg-[#FAF6EE] font-mono text-[10px] tracking-widest text-slate-900">
          <span>ALUR SKILL-TO-SERVICE</span>
          <span>01 → 03</span>
        </div>
        <div className="flex items-center justify-around px-3 py-5 bg-[linear-gradient(to_right,#e7e2d6_1px,transparent_1px),linear-gradient(to_bottom,#e7e2d6_1px,transparent_1px)] bg-[size:14px_14px]">
          <FlowStep no="01" label="Profil Skill" color="bg-[#0A84FF]">
            <svg width="26" height="26" viewBox="0 0 26 26" fill="none" aria-hidden="true">
              <rect x="4" y="2" width="18" height="22" rx="3" fill="#fff" stroke="#0f172a" strokeWidth="1.8" />
              <circle cx="13" cy="9" r="2.4" fill="#FFD600" stroke="#0f172a" strokeWidth="1.4" />
              <path d="M8 15h10M8 19h7" stroke="#0f172a" strokeWidth="1.8" strokeLinecap="round" />
            </svg>
          </FlowStep>
          <Arrow />
          <FlowStep no="02" label="Riset AI" color="bg-[#FF2D20]">
            <svg width="26" height="26" viewBox="0 0 26 26" fill="none" aria-hidden="true">
              <rect x="3" y="2" width="18" height="21" rx="3" fill="#fff" stroke="#0f172a" strokeWidth="1.8" />
              <path d="M7 8h8M7 12h5" stroke="#0f172a" strokeWidth="1.8" strokeLinecap="round" />
              <circle cx="16" cy="17" r="4" fill="#FFD600" stroke="#0f172a" strokeWidth="1.8" />
              <path d="m19 20 4 4" stroke="#0f172a" strokeWidth="2" strokeLinecap="round" />
            </svg>
          </FlowStep>
          <Arrow />
          <FlowStep no="03" label="Layanan Siap Jual" color="bg-[#FFD600]">
            <svg width="28" height="28" viewBox="0 0 28 28" fill="none" aria-hidden="true">
              <path d="m14 3 9 5v11l-9 6-9-6V8l9-5Z" fill="#fff" stroke="#0f172a" strokeWidth="1.8" strokeLinejoin="round" />
              <path d="m5 8 9 5 9-5M14 13v12" stroke="#0f172a" strokeWidth="1.8" strokeLinejoin="round" />
            </svg>
          </FlowStep>
        </div>
      </div>

      <hr className="mt-6 border-t-2 border-slate-900" />

      <ul className="mt-5 flex flex-wrap gap-2.5">
        {[
          { label: 'AI Skill Analysis', dot: 'bg-[#0A84FF]' },
          { label: 'Riset Pasar Bersumber', dot: 'bg-[#FFD600]' },
          { label: 'Human Approval Control', dot: 'bg-[#FF2D20]' },
        ].map((item) => (
          <li
            key={item.label}
            className="flex items-center gap-2 bg-white border-2 border-slate-900 rounded-lg px-3 py-1.5 text-[11px] font-bold text-slate-900"
          >
            <span className={`w-2.5 h-2.5 rounded-full border border-slate-900 ${item.dot}`} />
            {item.label}
          </li>
        ))}
      </ul>
    </section>
  );
}

function Decorations() {
  return (
    <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden">
      <span className="absolute top-10 left-6 text-xl font-light text-slate-900">+</span>
      <span className="hidden md:block absolute top-6 left-1/2 text-xl font-light text-slate-900">+</span>
      <span className="hidden md:block absolute top-1/2 right-4 text-xl font-light text-slate-900">+</span>
      <span className="hidden md:block absolute bottom-10 left-[32%] text-xl font-light text-slate-900">+</span>

      <span className="hidden md:block absolute top-8 right-[16%] w-8 h-8 bg-[#FF2D20] border-2 border-slate-900 rounded-md rotate-12 shadow-[2px_2px_0px_#0f172a]" />
      <span className="hidden md:block absolute top-8 right-[6%] w-9 h-9 bg-[#FFD600] border-2 border-slate-900 rounded-full shadow-[2px_2px_0px_#0f172a]" />
      <span className="hidden md:block absolute top-[70%] left-4 w-8 h-8 bg-[#0A84FF] border-2 border-slate-900 rounded-full shadow-[2px_2px_0px_#0f172a]" />
      <span className="hidden md:block absolute bottom-6 left-10 w-8 h-8 bg-[#FFD600] border-2 border-slate-900 rounded-md -rotate-12 shadow-[2px_2px_0px_#0f172a]" />
      <span className="hidden md:block absolute bottom-8 right-[10%] w-12 h-5 bg-[#0A84FF] border-2 border-slate-900 rounded-md -rotate-12 shadow-[2px_2px_0px_#0f172a]" />
      <span className="hidden md:block absolute bottom-10 right-[5%] w-5 h-5 bg-[#FF2D20] border-2 border-slate-900 rounded-full shadow-[2px_2px_0px_#0f172a]" />
    </div>
  );
}

export default function AuthLayout({ variant, title, subtitle, children, belowCard }: AuthLayoutProps) {
  const isLogin = variant === 'login';

  return (
    <div className="relative min-h-screen bg-[#FAF6EE] bg-[linear-gradient(to_right,#ece7da_1px,transparent_1px),linear-gradient(to_bottom,#ece7da_1px,transparent_1px)] bg-[size:20px_20px] px-4 sm:px-8 py-6">
      <Decorations />

      <div className="relative z-10 mx-auto max-w-6xl">
        <Link
          to="/"
          className={`inline-flex items-center gap-2 bg-white border-2 border-slate-900 rounded-lg px-4 py-2.5 text-xs font-bold text-slate-900 shadow-[3px_3px_0px_#0f172a] hover:-translate-y-0.5 hover:bg-slate-50 active:translate-x-[1px] active:translate-y-[1px] active:shadow-none transition-all`}
        >
          ← Kembali ke Beranda
        </Link>

        {isLogin ? (
          <div className="mt-8 grid lg:grid-cols-2 gap-8 items-start pb-10">
            <BrandPanel />

            <div className="flex flex-col gap-6">
              <section className={`sb-rise bg-white border-2 border-slate-900 rounded-2xl ${SHADOW} p-6 sm:p-7`}>
                <h1 className="text-3xl font-extrabold tracking-tight text-slate-950 mb-5">{title}</h1>
                <AuthTabs active="login" />
                {children}
              </section>
              {belowCard}
            </div>
          </div>
        ) : (
          <div className="mt-8 mx-auto max-w-4xl pb-10">
            <section className="sb-rise bg-white border-2 border-slate-900 rounded-lg shadow-[6px_6px_0px_#0f172a] p-6 sm:p-9">
              <Logo />
              <h1 className="mt-6 text-3xl sm:text-4xl font-extrabold tracking-tight text-slate-950">{title}</h1>
              {subtitle && <p className="mt-2 mb-5 text-sm text-slate-700">{subtitle}</p>}
              <AuthTabs active="register" />
              {children}
            </section>
          </div>
        )}
      </div>
    </div>
  );
}