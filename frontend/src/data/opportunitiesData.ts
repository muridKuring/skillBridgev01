import type { ServiceIdea } from '../types/opportunity';

/** Hasil riset contoh. Nanti datang dari agen/backend. Harga selalu berlabel ESTIMASI. */
export const OPPORTUNITY_IDEAS: ServiceIdea[] = [
  {
    id: 'landing-umkm',
    title: 'Landing Page UMKM',
    problem: 'usaha belum punya halaman online.',
    client: 'UMKM kuliner.',
    assumption: 'pemilik mau membayar.',
    priceMin: 500_000,
    priceMax: 1_500_000,
    confidence: 'Sedang',
    recommended: true,
    why: [
      'Skill UI/UX dan frontend-mu langsung terpakai untuk satu halaman promosi.',
      'Kebutuhan halaman online pada UMKM kuliner mudah dijelaskan ke calon klien.',
      'Pekerjaan kecil dan jelas, cocok dengan waktu luangmu per minggu.',
    ],
    check: 'tanyakan ke 3 pemilik usaha apakah mereka mau membayar untuk halaman online.',
  },
  {
    id: 'redesign-ui',
    title: 'Redesign UI Aplikasi',
    problem: 'tampilan membingungkan.',
    client: 'startup kampus.',
    assumption: 'ada anggaran desain.',
    priceMin: 1_000_000,
    priceMax: 2_500_000,
    confidence: 'Rendah',
    recommended: false,
    why: [
      'Cocok dengan pengalamanmu mendesain ulang aplikasi kantin.',
      'Keyakinan rendah karena belum ada data bahwa startup kampus punya anggaran desain.',
    ],
    check: 'cari 3 startup kampus dan tanyakan apakah ada dana untuk desain.',
  },
  {
    id: 'kit-konten',
    title: 'Kit Konten Promosi',
    problem: 'promosi tidak konsisten.',
    client: 'toko lokal.',
    assumption: 'butuh konten rutin.',
    priceMin: 300_000,
    priceMax: 800_000,
    confidence: 'Sedang',
    recommended: false,
    why: [
      'Memakai kemampuan desain visualmu tanpa perlu menulis kode.',
      'Kebutuhan konten rutin pada toko lokal masih berupa asumsi yang perlu dicek.',
    ],
    check: 'tanyakan ke 3 pemilik toko seberapa sering mereka memposting promosi.',
  },
];