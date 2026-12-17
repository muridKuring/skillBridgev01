import type { AssetBundle } from '../types/asset';

/** Aset contoh untuk akun demo (sesuai desain) */
export const DEMO_ASSETS: AssetBundle = {
  portfolio: {
    kind: 'portfolio',
    version: 2,
    name: 'Alex Morgan',
    tagline: 'Landing page rapi untuk UMKM',
    projects: 'Web portofolio · Aplikasi kantin',
  },
  proposal: {
    kind: 'proposal',
    version: 1,
    title: 'Penawaran Landing Page',
    summary: 'Ruang lingkup, jadwal 7 hari, paket Standar Rp900rb (ESTIMASI)',
  },
  pitch: {
    kind: 'pitch',
    version: 1,
    to: 'ujidemo@skillbridge.id',
    subject: 'Halaman online untuk usaha Anda',
    message: 'Halo, saya Alex. Saya bisa bantu membuat landing page usaha Anda.',
  },
};