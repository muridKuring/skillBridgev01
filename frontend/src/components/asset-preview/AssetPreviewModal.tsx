import type { Asset } from '../../types/asset';
import Button from '../ui/Button';
import Modal from '../ui/Modal';

const TITLE = { portfolio: 'Pratinjau Portofolio', proposal: 'Pratinjau Proposal', pitch: 'Pratinjau Email Pitch' };
const splitProjects = (s: string) =>
  s
    .split(/[·,;]/)
    .map((p) => p.trim())
    .filter(Boolean);

function Body({ asset }: { asset: Asset }) {
  switch (asset.kind) {
    case 'portfolio':
      return (
        <div className="overflow-hidden rounded-lg border-2 border-slate-900">
          <div className="flex items-center gap-1.5 border-b-2 border-slate-900 bg-slate-100 px-3 py-2" aria-hidden="true">
            {['bg-[#FF2D20]', 'bg-[#FFD600]', 'bg-green-400'].map((c) => (
              <span key={c} className={`h-2.5 w-2.5 rounded-full border border-slate-900 ${c}`} />
            ))}
          </div>
          <div className="bg-white p-6 text-center">
            <h3 className="text-3xl font-extrabold tracking-tight text-slate-950">{asset.name}</h3>
            <p className="mt-1 text-sm text-slate-700">{asset.tagline}</p>
            <ul className="mt-5 grid gap-2 sm:grid-cols-2">
              {splitProjects(asset.projects).map((p) => (
                <li key={p} className="rounded-lg border-2 border-slate-900 bg-[#FAF6EE] px-3 py-4 text-sm font-bold text-slate-950">
                  {p}
                </li>
              ))}
            </ul>
          </div>
        </div>
      );
    case 'proposal':
      return (
        <div className="rounded-lg border-2 border-slate-900 bg-white p-6">
          <p className="font-mono text-[10px] tracking-widest text-slate-600">PROPOSAL / DRAF v{asset.version}</p>
          <h3 className="mt-1 text-2xl font-extrabold tracking-tight text-slate-950">{asset.title}</h3>
          <p className="mt-3 text-sm text-slate-800">{asset.summary}</p>
          <hr className="my-4 border-t border-slate-300" />
          <p className="text-xs text-slate-600">Semua harga berlabel ESTIMASI sampai ada sumbernya.</p>
        </div>
      );
    case 'pitch':
      return (
        <div className="rounded-lg border-2 border-slate-900 bg-white p-5">
          <dl className="space-y-1 text-sm">
            <div className="flex gap-2">
              <dt className="w-16 shrink-0 font-bold text-slate-950">Kepada</dt>
              <dd className="break-all text-slate-800">{asset.to || 'Belum diisi'}</dd>
            </div>
            <div className="flex gap-2">
              <dt className="w-16 shrink-0 font-bold text-slate-950">Subjek</dt>
              <dd className="text-slate-800">{asset.subject}</dd>
            </div>
          </dl>
          <hr className="my-3 border-t border-slate-300" />
          <p className="whitespace-pre-line text-sm text-slate-900">{asset.message}</p>
        </div>
      );
  }
}

export default function AssetPreviewModal({ asset, onClose }: { asset: Asset | null; onClose: () => void }) {
  if (!asset) return null;
  return (
    <Modal
      open
      size="lg"
      title={TITLE[asset.kind]}
      onClose={onClose}
      footer={
        <Button variant="primary" onClick={onClose}>
          Tutup
        </Button>
      }
    >
      <p className="mb-4 rounded-lg border-2 border-slate-900 bg-[#FFF7CC] px-3 py-2 text-xs font-bold text-slate-900">
        DRAF · belum dipublikasikan, diekspor, atau dikirim.
      </p>
      <Body asset={asset} />
    </Modal>
  );
}