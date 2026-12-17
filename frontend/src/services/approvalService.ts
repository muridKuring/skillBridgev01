import { TOOL } from '../constants/toolNames';
import { APPROVAL_META, APPROVAL_ORDER, DAILY_EMAIL_LIMIT } from '../data/approvalsData';
import type { Approval, ApprovalData, ApprovalDecision, EmailQuota, ExecutionResult } from '../types/approval';
import type { Asset, AssetKind } from '../types/asset';
import { assetService } from './assetService';
import { skillService } from './skillService';

/* Mock: keputusan, hasil eksekusi, dan kuota email disimpan di localStorage per user.
   Permintaan datang dari Asset Preview (`sb_asset_requests_<userId>`).
   Saat backend siap, aturan persetujuan dan batas email harus ditegakkan di server. */

const wait = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));
const key = (uid: string, part: 'decisions' | 'results' | 'quota') => `sb_approval_${part}_${uid}`;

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

type Decisions = Partial<Record<AssetKind, { decidedAt: string }>>;

function today() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}
function readQuota(uid: string): EmailQuota {
  const q = read<{ date: string; sent: number }>(key(uid, 'quota'));
  return { sent: q && q.date === today() ? q.sent : 0, limit: DAILY_EMAIL_LIMIT };
}

const NUMBER_WORDS = ['nol', 'satu', 'dua', 'tiga', 'empat', 'lima'];
const countWord = (n: number) => NUMBER_WORDS[n] ?? String(n);

function describe(a: Asset): string {
  switch (a.kind) {
    case 'portfolio': {
      const n = a.projects.split(/[·,;]/).map((s) => s.trim()).filter(Boolean).length;
      return `Isi penuh: portofolio v${a.version}, ${countWord(n)} proyek.`;
    }
    case 'proposal': {
      const pkg = /paket .*?\(ESTIMASI\)/i.exec(a.summary)?.[0];
      return `Isi penuh: proposal v${a.version}, ${pkg ?? 'ringkasan lengkap'}.`;
    }
    case 'pitch':
      return `Email ke ${a.to} dengan subjek "${a.subject}".`;
  }
}

const OUTCOME = {
  approve: { verb: 'disetujui', label: 'Completed / Sukses', tone: 'yellow' },
  revise: { verb: 'perlu revisi', label: 'Revisi diminta', tone: 'blue' },
  reject: { verb: 'ditolak', label: 'Ditolak', tone: 'red' },
} as const;

export const approvalService = {
  async load(userId: string, isDemo: boolean, ownerName: string): Promise<ApprovalData> {
    const [assetRes, { analysis }] = await Promise.all([
      assetService.load(userId, isDemo, ownerName),
      skillService.load(userId, isDemo),
    ]);

    // Hasil: keputusan user (terbaru di atas), lalu aksi otomatis Tingkat 1
    const auto: ExecutionResult[] = analysis?.saved
      ? [
          {
            id: 'auto-analysis',
            title: `Analisis disimpan (v${analysis.version})`,
            tool: TOOL.SAVE_SKILL_ANALYSIS,
            note: 'Tingkat 1 otomatis',
            outcome: 'Completed / Sukses',
            tone: 'yellow',
          },
        ]
      : [];
    const results = [...(read<ExecutionResult[]>(key(userId, 'results')) ?? []), ...auto];
    const quota = readQuota(userId);

    if (assetRes.status !== 'ready') return { approvals: [], assets: null, results, quota };

    const approvals: Approval[] = [];
    for (const kind of APPROVAL_ORDER) {
      const request = assetRes.requests[kind];
      const asset = assetRes.assets[kind];
      if (!request) continue;
      // A draft changed after it was submitted: wait for the user to resubmit
      // it from Asset Preview instead of approving the wrong version.
      if (request.version !== asset.version) continue;
      approvals.push({
        id: kind,
        kind,
        ...APPROVAL_META[kind],
        detail: describe(asset),
        assetVersion: asset.version,
        requestedAt: request.requestedAt,
      });
    }
    return { approvals, assets: assetRes.assets, results, quota };
  },

  async decide(userId: string, approval: Approval, decision: ApprovalDecision, note: string) {
    await wait(500);

    let quota = readQuota(userId);
    if (decision === 'approve' && approval.tier === 3) {
      if (quota.sent >= quota.limit) throw new Error('QUOTA');
      quota = { ...quota, sent: quota.sent + 1 };
      write(key(userId, 'quota'), { date: today(), sent: quota.sent });
    }

    const o = OUTCOME[decision];
    const cleanNote = note.trim();
    const result: ExecutionResult = {
      id: `${approval.kind}-${Date.now()}`,
      title: `${approval.short} ${o.verb}`,
      tool: approval.tool,
      note: `Tingkat ${approval.tier}${cleanNote ? ` · “${cleanNote}”` : ''}`,
      outcome: o.label,
      tone: o.tone,
      at: new Date().toISOString(),
    };

    write(key(userId, 'results'), [result, ...(read<ExecutionResult[]>(key(userId, 'results')) ?? [])]);
    write(key(userId, 'decisions'), { ...(read<Decisions>(key(userId, 'decisions')) ?? {}), [approval.kind]: { decidedAt: result.at } });
    assetService.removeRequest(userId, approval.kind);

    return { result, quota };
  },
};