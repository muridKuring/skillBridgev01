export default function HeroIllustration() {
  return (
    <svg viewBox="0 0 300 200" fill="none" className="sb-float w-full max-w-sm" aria-hidden="true">
      <g transform="rotate(-5 140 105)">
        <rect x="26" y="40" width="226" height="130" rx="10" fill="#0f172a" />
        <rect x="20" y="34" width="226" height="130" rx="10" fill="#fff" stroke="#0f172a" strokeWidth="3" />
        <path d="M40 70h186M40 95h186M40 120h186" stroke="#cbd5e1" strokeWidth="1.5" />
        <rect x="52" y="112" width="24" height="32" fill="#0A84FF" stroke="#0f172a" strokeWidth="2.5" />
        <rect x="90" y="92" width="24" height="52" fill="#0A84FF" stroke="#0f172a" strokeWidth="2.5" />
        <rect x="128" y="74" width="24" height="70" fill="#0A84FF" stroke="#0f172a" strokeWidth="2.5" />
        <rect x="166" y="52" width="24" height="92" fill="#FFD600" stroke="#0f172a" strokeWidth="2.5" />
        <path d="M42 144h170" stroke="#0f172a" strokeWidth="3" strokeLinecap="round" />
      </g>
      <rect x="226" y="26" width="52" height="52" rx="10" fill="#0f172a" transform="translate(4 4)" />
      <rect x="226" y="26" width="52" height="52" rx="10" fill="#FFD600" stroke="#0f172a" strokeWidth="3" />
      <path d="M241 63 263 41M247 41h16v16" stroke="#0f172a" strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round" />
      <path
        d="M14 100c1 8 5 14 14 17-9 3-13 9-14 17-1-8-5-14-14-17 9-3 13-9 14-17Z"
        transform="translate(6 -6) scale(1.1)"
        fill="#FFD600"
        stroke="#0f172a"
        strokeWidth="2.5"
        strokeLinejoin="round"
      />
    </svg>
  );
}