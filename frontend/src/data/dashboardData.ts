import type { IconName } from '../components/ui/Icons';

/* Data sementara. Nanti ganti dengan data dari Supabase/API. */

export interface Stat {
  value: number;
  label: string;
  icon: IconName;
  color: string;
  to: string;
}
export interface Workflow {
  steps: string[];
  current: number; // 1-based
  note: string;
  cta: { label: string; to: string };
}
export interface Activity {
  tool: string;
  desc: string;
  icon: IconName;
  status: 'Sukses' | 'Diproses';
  time: string;
}
export interface Opportunity {
  title: string;
  desc: string;
  price: string;
  icon: IconName;
  color: string;
  match: number; // persen
}
export interface Notice {
  id: string;
  title: string;
  time: string;
  to: string;
}

export const PENDING_APPROVALS = 3;

export const STATS: Stat[] = [
  { value: 5, label: 'Skill Aktif', icon: 'cap', color: 'bg-[#FFD600]', to: '/skill-profile' },
  { value: 4, label: 'Peluang Ditemukan', icon: 'trophy', color: 'bg-[#0A84FF]', to: '/opportunities' },
  { value: PENDING_APPROVALS, label: 'Menunggu Approval', icon: 'shield', color: 'bg-[#FF2D20]', to: '/approval-center' },
];

export const WORKFLOW: Workflow = {
  steps: ['Profil', 'Riset', 'Paket', 'Aset', 'Approval'],
  current: 4,
  note: '3 aset draf siap ditinjau sebelum dijalankan.',
  cta: { label: 'Tinjau Aset', to: '/asset-preview' },
};

export const ACTIVITIES: Activity[] = [
  { tool: 'get_user_skills', desc: 'Profil skill diambil', icon: 'bars', status: 'Sukses', time: '12 mnt lalu' },
  { tool: 'search_market_data', desc: 'Riset pasar bersumber', icon: 'search', status: 'Sukses', time: '8 mnt lalu' },
  { tool: 'generate_business_asset', desc: 'Membuat draf pitch', icon: 'sparkle', status: 'Diproses', time: 'Sekarang' },
];

export const OPPORTUNITIES: Opportunity[] = [
  {
    title: 'Landing Page untuk UMKM',
    desc: 'Buat halaman promosi untuk bisnis lokal.',
    price: 'Rp500 rb–1,5 jt',
    icon: 'search',
    color: 'bg-[#0A84FF]',
    match: 92,
  },
  {
    title: 'Rencana Bisnis untuk UMKM',
    desc: 'Bantu bisnis lokal menyusun rencana usaha.',
    price: 'Rp300 rb–750 rb',
    icon: 'briefcase',
    color: 'bg-[#FFD600]',
    match: 85,
  },
];

export const NOTIFICATIONS: Notice[] = [
  { id: 'n1', title: '3 draf aset siap ditinjau', time: 'Baru saja', to: '/approval-center' },
  { id: 'n2', title: 'Riset pasar UMKM selesai', time: '8 mnt lalu', to: '/opportunities' },
  { id: 'n3', title: 'Profil skill diperbarui', time: '1 jam lalu', to: '/skill-profile' },
];