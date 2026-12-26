import type { ReactNode } from 'react';

export type IconName =
  | 'home'
  | 'bars'
  | 'sparkle'
  | 'search'
  | 'briefcase'
  | 'hexagon'
  | 'shield'
  | 'panel'
  | 'chevron'
  | 'cap'
  | 'trophy'
  | 'check'
  | 'logout'
  | 'menu'
  | 'bell'
  | 'arrow-up-right'
  | 'lock';

const PATHS: Record<IconName, ReactNode> = {
  home: <path d="M3 11.5 12 4l9 7.5V21h-6v-6H9v6H3v-9.5Z" fill="currentColor" />,
  bars: (
    <>
      <rect x="3" y="12" width="4.5" height="9" fill="currentColor" />
      <rect x="9.75" y="7" width="4.5" height="14" fill="currentColor" />
      <rect x="16.5" y="3" width="4.5" height="18" fill="currentColor" />
    </>
  ),
  sparkle: (
    <path
      d="M12 2c.6 4.8 2.7 8.4 8 10-5.3 1.6-7.4 5.2-8 10-.6-4.8-2.7-8.4-8-10 5.3-1.6 7.4-5.2 8-10Z"
      fill="currentColor"
    />
  ),
  search: (
    <>
      <circle cx="10.5" cy="10.5" r="6" stroke="currentColor" strokeWidth="2.5" />
      <path d="m15.5 15.5 5.5 5.5" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" />
    </>
  ),
  briefcase: (
    <>
      <path
        d="M9 7V5.5A1.5 1.5 0 0 1 10.5 4h3A1.5 1.5 0 0 1 15 5.5V7"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
      />
      <rect x="3" y="7" width="18" height="13" rx="2" fill="currentColor" />
    </>
  ),
  hexagon: <path d="M12 2.5 20.5 7.5v9L12 21.5 3.5 16.5v-9L12 2.5Z" fill="currentColor" />,
  shield: (
    <>
      <path d="M12 2.5 20 6v6c0 4.5-3.2 8-8 9.5C7.2 20 4 16.5 4 12V6l8-3.5Z" fill="currentColor" />
      <path d="m8.5 12 2.5 2.5 4.5-5" stroke="#fff" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
    </>
  ),
  panel: (
    <>
      <rect x="3" y="4" width="18" height="16" rx="3" stroke="currentColor" strokeWidth="2" />
      <path d="M9.5 4v16" stroke="currentColor" strokeWidth="2" />
      <path d="m15.5 10-2 2 2 2" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
    </>
  ),
  chevron: <path d="m6 9 6 6 6-6" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />,
  cap: (
    <>
      <path d="M12 4 2 9l10 5 10-5-10-5Z" fill="currentColor" />
      <path d="M6 12v4.5c0 1.4 2.7 2.8 6 2.8s6-1.4 6-2.8V12" stroke="currentColor" strokeWidth="2" />
    </>
  ),
  trophy: (
    <>
      <path d="M7.5 3.5h9v6a4.5 4.5 0 0 1-9 0v-6Z" fill="currentColor" />
      <path
        d="M7.5 5.5H4.5v1.5a3 3 0 0 0 3 3M16.5 5.5h3v1.5a3 3 0 0 1-3 3"
        stroke="currentColor"
        strokeWidth="2"
      />
      <path d="M12 14v4M8 20.5h8" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" />
    </>
  ),
  check: <path d="m5 12.5 4.5 4.5L19 7.5" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />,
  logout: (
    <path
      d="M9 4H5.5A1.5 1.5 0 0 0 4 5.5v13A1.5 1.5 0 0 0 5.5 20H9M16 8l4 4-4 4M20 12H9"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  ),
  bell: (
    <>
      <path d="M6 17v-6a6 6 0 1 1 12 0v6l1.5 2h-15L6 17Z" fill="currentColor" />
      <path d="M10 21.5h4" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
    </>
  ),
  menu: <path d="M4 7h16M4 12h16M4 17h16" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" />,
  'arrow-up-right': (
    <path d="M7 17 17 7M8 7h9v9" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
  ),
  lock: (
    <>
      <rect x="5" y="11" width="14" height="10" rx="2" fill="currentColor" />
      <path
        d="M8 11V8a4 4 0 0 1 8 0v3"
        stroke="currentColor"
        strokeWidth="2.2"
        strokeLinecap="round"
      />
    </>
  ),
};

export function Icon({ name, className = 'w-5 h-5' }: { name: IconName; className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
      {PATHS[name]}
    </svg>
  );
}