import { twMerge } from 'tailwind-merge';

/** Menggabungkan class secara kondisional. Jika ada yang bentrok (mis. bg-white vs bg-[#FFD600]), yang terakhir menang. */
export function cn(...parts: Array<string | false | null | undefined>) {
  return twMerge(parts.filter(Boolean).join(' '));
}