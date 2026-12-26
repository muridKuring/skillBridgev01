import type { CSSProperties } from 'react';

/** Kartu dasar bergaya neo-brutalism */
export const CARD = 'bg-white border-2 border-slate-900 rounded-2xl shadow-[3px_3px_0px_#0f172a]';

/** Efek hover + fokus keyboard untuk kartu yang bisa diklik */
export const CARD_HOVER =
  'transition-all duration-200 hover:-translate-y-0.5 hover:shadow-[5px_5px_0px_#0f172a] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0A84FF] focus-visible:ring-offset-2';

/** Delay animasi masuk berurutan (pakai bersama class `sb-rise`) */
export const riseStyle = (index: number): CSSProperties => ({ animationDelay: `${index * 70}ms` });