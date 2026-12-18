import { useCallback, useState } from 'react';
import AssetPreviewModal from '../../components/asset-preview/AssetPreviewModal';
import PitchDraftCard from '../../components/asset-preview/PitchDraftCard';
import PortfolioPreviewCard from '../../components/asset-preview/PortfolioPreviewCard';
import ProposalPreviewCard from '../../components/asset-preview/ProposalPreviewCard';
import DashboardLayout from '../../components/layout/DashboardLayout';
import Button from '../../components/ui/Button';
import EmptyState from '../../components/ui/EmptyState';
import { Icon } from '../../components/ui/Icons';
import { CARD } from '../../components/ui/Styles';
import Toast from '../../components/ui/Toast';
import { useAssets } from '../../hooks/useAssets';
import type { Asset, AssetKind } from '../../types/asset';
import type { ActionResult } from '../../types/skill';

interface ToastState {
  id: number;
  tone: 'success' | 'error';
  message: string;
}

const STEPS = [
  { n: '1', text: 'Permintaanmu masuk ke Pusat Persetujuan.' },
  { n: '2', text: 'Kamu meninjau, lalu setuju, revisi, atau tolak.' },
  { n: '3', text: 'Aksi baru dijalankan setelah kamu menyetujuinya.' },
];

function Skeleton() {
  return (
    <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3" aria-busy="true">
      {[0, 1, 2].map((i) => (
        <div key={i} className="h-80 animate-pulse rounded-2xl border-2 border-slate-900 bg-white" />
      ))}
    </div>
  );
}

export default function AssetPreviewPage() {
  const assets = useAssets();
  const [previewKind, setPreviewKind] = useState<AssetKind | null>(null);
  const [toast, setToast] = useState<ToastState | null>(null);

  const notify = useCallback(
    (r: ActionResult) => setToast({ id: Date.now(), tone: r.ok ? 'success' : 'error', message: r.message }),
    [],
  );
  const closeToast = useCallback(() => setToast(null), []);

  const save = async (next: Asset): Promise<ActionResult> => {
    const r = await assets.saveAsset(next);
    notify(r);
    return r;
  };
  const request = (kind: AssetKind) => notify(assets.requestApproval(kind));

  const { bundle } = assets;
  const icon = <Icon name="hexagon" className="h-6 w-6 text-slate-950" />;

  return (
    <DashboardLayout
      title="Pratinjau Aset"
      subtitle="Semua aset masih draf, belum dipublikasikan atau dikirim."
    >
      {assets.loading ? (
        <Skeleton />
      ) : assets.error ? (
        <div className={CARD}>
          <EmptyState
            icon={icon}
            title="Aset belum bisa dimuat"
            description="Koneksi bermasalah. Coba muat ulang sebentar lagi."
            action={
              <Button variant="primary" onClick={assets.reload}>
                Coba lagi
              </Button>
            }
          />
        </div>
      ) : assets.noPlan || !bundle ? (
        <div className={CARD}>
          <EmptyState
            icon={icon}
            title="Belum ada aset"
            description="Aset disusun dari rencana bisnis. Pilih ide di Peluang dan simpan rencananya terlebih dahulu."
            action={
              <Button variant="primary" to="/business-plan">
                Buka Rencana Bisnis →
              </Button>
            }
          />
        </div>
      ) : (
        <>
          <div className="grid items-stretch gap-4 md:grid-cols-2 xl:grid-cols-3">
            <PortfolioPreviewCard
              asset={bundle.portfolio}
              status={assets.statusOf('portfolio')}
              index={0}
              onSave={save}
              onRequest={() => request('portfolio')}
              onPreview={() => setPreviewKind('portfolio')}
            />
            <ProposalPreviewCard
              asset={bundle.proposal}
              status={assets.statusOf('proposal')}
              index={1}
              onSave={save}
              onRequest={() => request('proposal')}
              onPreview={() => setPreviewKind('proposal')}
            />
            <PitchDraftCard
              asset={bundle.pitch}
              status={assets.statusOf('pitch')}
              index={2}
              onSave={save}
              onRequest={() => request('pitch')}
              onPreview={() => setPreviewKind('pitch')}
            />
          </div>

          <section className={`${CARD} p-5`} aria-label="Alur pengajuan">
            <h2 className="text-base font-extrabold text-slate-950">Apa yang terjadi setelah “Ajukan”?</h2>
            <ol className="mt-3 grid gap-3 sm:grid-cols-3">
              {STEPS.map((s) => (
                <li key={s.n} className="flex items-start gap-3">
                  <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full border-2 border-slate-900 bg-[#FFD600] text-xs font-extrabold text-slate-950">
                    {s.n}
                  </span>
                  <span className="text-sm text-slate-800">{s.text}</span>
                </li>
              ))}
            </ol>
            <p className="mt-4 text-xs text-slate-600">
              Ekspor dan publikasi masuk <strong className="text-slate-900">Tingkat 2</strong>. Kirim email masuk{' '}
              <strong className="text-slate-900">Tingkat 3</strong> dan tidak bisa ditarik setelah terkirim.
            </p>
          </section>
        </>
      )}

      <AssetPreviewModal asset={bundle && previewKind ? bundle[previewKind] : null} onClose={() => setPreviewKind(null)} />
      {toast && <Toast key={toast.id} tone={toast.tone} message={toast.message} onClose={closeToast} />}
    </DashboardLayout>
  );
}