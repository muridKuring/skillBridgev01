import type { BusinessPlan, ChecklistItem } from '../types/businessPlan';

export const DEFAULT_CHECKLIST = (): ChecklistItem[] => [
  { id: 'c1', label: 'Siapkan contoh karya', done: false },
  { id: 'c2', label: 'Wawancara 3 calon klien', done: false },
  { id: 'c3', label: 'Kirim penawaran pertama', done: false },
];

/** Rencana contoh untuk akun demo (sesuai desain) */
export const DEMO_PLAN: BusinessPlan = {
  title: 'Landing Page UMKM',
  version: 2,
  target: 'UMKM kuliner.',
  scope: 'Desain dan frontend satu halaman.',
  tiers: [
    { id: 'hemat', name: 'Hemat', price: 500_000, desc: '1 halaman, 1 revisi.' },
    { id: 'standar', name: 'Standar', price: 900_000, desc: '3 bagian utama, 2 revisi.' },
    { id: 'premium', name: 'Premium', price: 1_500_000, desc: 'Desain + kode, 3 revisi.' },
  ],
  selectedTier: 'standar',
  checklist: [
    { id: 'c1', label: 'Siapkan contoh karya', done: true },
    { id: 'c2', label: 'Wawancara 3 calon klien', done: false },
    { id: 'c3', label: 'Kirim penawaran pertama', done: false },
  ],
  hoursPerWeek: 12,
  clientsPerMonth: 2,
};