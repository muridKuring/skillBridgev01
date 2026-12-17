import { APPROVALS_CHANGED_EVENT } from '../data/approvalsData';
import { DEMO_ASSETS } from '../data/assetsData';
import type { Asset, AssetBundle, AssetKind, AssetLoadResult, AssetRequests } from '../types/asset';
import type { BusinessPlan } from '../types/businessPlan';
import { formatRupiahCompact } from '../utils/formatCurrency';
import { pricingService } from './pricingService';
import { skillService } from './skillService';

/* Mock: aset dan permintaan approval disimpan di localStorage per user.
   Permintaan ada di `sb_asset_requests_<userId>` agar Approval Center bisa membacanya nanti.
   Saat backend siap, ganti isi `assetService`. */

const wait = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));
const key = (uid: string, part: 'assets' | 'requests') => `sb_asset_${part}_${uid}`;

function read<T>(k: string): T | null {
  try {
    const raw = localStorage.getItem(k);
    return raw ? (JSON.parse(raw) as T) : null;
  } catch {
    return null;
  }
}
function write(k: string, v: unknown) {
  try {
    localStorage.setItem(k, JSON.stringify(v));
  } catch {
    /* abaikan jika storage tidak tersedia */
  }
}

export const ASSET_LABEL: Record<AssetKind, string> = {
  portfolio: 'portofolio',
  proposal: 'proposal',
  pitch: 'pitch',
};

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** Mengembalikan objek kosong jika draf valid, atau pesan error per field. */
export function validateAsset(a: Asset): Record<string, string> {
  const e: Record<string, string> = {};
  const need = (field: string, value: string, msg: string) => {
    if (!value.trim()) e[field] = msg;
  };
  switch (a.kind) {
    case 'portfolio':
      need('name', a.name, 'Nama wajib diisi.');
      need('tagline', a.tagline, 'Tagline wajib diisi.');
      need('projects', a.projects, 'Isi minimal satu proyek.');
      break;
    case 'proposal':
      need('title', a.title, 'Judul wajib diisi.');
      need('summary', a.summary, 'Ringkasan wajib diisi.');
      break;
    case 'pitch':
      if (!EMAIL.test(a.to.trim())) e.to = 'Isi email penerima yang valid.';
      need('subject', a.subject, 'Subjek wajib diisi.');
      need('message', a.message, 'Pesan wajib diisi.');
      break;
  }
  return e;
}

function buildAssets(plan: BusinessPlan, projects: string, ownerName: string): AssetBundle {
  const tier = plan.tiers.find((t) => t.id === plan.selectedTier) ?? plan.tiers[0];
  const first = ownerName.split(' ')[0] || ownerName;
  const idea = plan.title.toLowerCase();
  return {
    portfolio: {
      kind: 'portfolio',
      version: 1,
      name: ownerName,
      tagline: `Layanan ${idea} untuk ${plan.target.replace(/\.$/, '')}`,
      projects:
        projects
          .split(/[,;]/)
          .map((s) => s.trim())
          .filter(Boolean)
          .join(' · ') || 'Tambahkan proyekmu lewat tombol Edit',
    },
    proposal: {
      kind: 'proposal',
      version: 1,
      title: `Penawaran ${plan.title}`,
      summary: `Ruang lingkup, jadwal 7 hari, paket ${tier.name} ${formatRupiahCompact(tier.price)} (ESTIMASI)`,
    },
    pitch: {
      kind: 'pitch',
      version: 1,
      to: '',
      subject: `Bantuan ${idea} untuk usaha Anda`,
      message: `Halo, saya ${first}. Saya bisa bantu ${idea} untuk usaha Anda.`,
    },
  };
}

export const assetService = {
  async load(userId: string, isDemo: boolean, ownerName: string): Promise<AssetLoadResult> {
    const requests = read<AssetRequests>(key(userId, 'requests')) ?? {};
    const stored = read<AssetBundle>(key(userId, 'assets'));
    if (stored) {
      await wait(300);
      return { status: 'ready', assets: stored, requests };
    }
    if (isDemo) {
      await wait(300);
      return { status: 'ready', assets: DEMO_ASSETS, requests };
    }
    const [plan, { profile }] = await Promise.all([pricingService.load(userId, isDemo), skillService.load(userId, isDemo)]);
    if (plan.status !== 'ready') return { status: 'no-plan' };
    return { status: 'ready', assets: buildAssets(plan.plan, profile.projects, ownerName), requests };
  },

  async saveAssets(userId: string, bundle: AssetBundle): Promise<void> {
    await wait(350);
    write(key(userId, 'assets'), bundle);
  },

  saveRequests(userId: string, requests: AssetRequests) {
    write(key(userId, 'requests'), requests);
    window.dispatchEvent(new CustomEvent(APPROVALS_CHANGED_EVENT, {
      detail: { userId, requests },
    }));
  },

  /** Dipakai Approval Center: permintaan selesai (disetujui, direvisi, atau ditolak) dihapus dari daftar */
  removeRequest(userId: string, kind: AssetKind) {
    const current = read<AssetRequests>(key(userId, 'requests')) ?? {};
    delete current[kind];
    write(key(userId, 'requests'), current);
    window.dispatchEvent(new Event(APPROVALS_CHANGED_EVENT));
  },
};