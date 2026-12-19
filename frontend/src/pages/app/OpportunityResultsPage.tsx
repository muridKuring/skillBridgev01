import { useCallback, useState } from 'react';
import DashboardLayout from '../../components/layout/DashboardLayout';
import OpportunityCard from '../../components/opportunities/OpportunityCard';
import SelectionBar from '../../components/opportunities/SelectionBar';
import ConfidenceBadge from '../../components/skill-profile/ConfidenceBadge';
import Button from '../../components/ui/Button';
import EmptyState from '../../components/ui/EmptyState';
import { Icon } from '../../components/ui/Icons';
import { CARD } from '../../components/ui/Styles';
import Toast from '../../components/ui/Toast';
import WhyReasoningModal from '../../components/ui/WhyReasoningModal';
import { PENDING_APPROVALS } from '../../data/dashboardData';
import { useOpportunities } from '../../hooks/useOpportunities';
import type { ActionResult } from '../../types/skill';

interface ToastState {
  id: number;
  tone: 'success' | 'error';
  message: string;
}

function Skeleton() {
  return (
    <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3" aria-busy="true">
      {[0, 1, 2].map((i) => (
        <div
          key={i}
          className="h-[27rem] animate-pulse rounded-2xl border-2 border-slate-900 bg-white"
        />
      ))}
    </div>
  );
}

export default function OpportunityResultsPage() {
  const op = useOpportunities();
  const [whyId, setWhyId] = useState<string | null>(null);
  const [toast, setToast] = useState<ToastState | null>(null);

  const whyIdea = op.ideas.find((i) => i.id === whyId) ?? null;
  const primaryId = op.selectedId ?? op.ideas[0]?.id ?? null;

  const notify = useCallback(
    (result: ActionResult) =>
      setToast({
        id: Date.now(),
        tone: result.ok ? 'success' : 'error',
        message: result.message,
      }),
    [],
  );
  const closeToast = useCallback(() => setToast(null), []);

  const handleChoose = async (id: string) => {
    const result = await op.choose(id);
    notify(result);
  };

  return (
    <DashboardLayout
      title="Peluang & Riset Pasar"
      subtitle="Pilih satu ide peluang layanan hasil riset AI Agent untuk dilanjutkan ke Rencana Bisnis."
      pendingApprovals={PENDING_APPROVALS}
    >
      {op.loading ? (
        <Skeleton />
      ) : op.error ? (
        <div className={CARD}>
          <EmptyState
            icon={<Icon name="search" className="h-6 w-6 text-slate-950" />}
            title="Riset pasar belum bisa dimuat"
            description={
              op.errorMessage ?? 'Koneksi bermasalah. Coba muat ulang sebentar lagi.'
            }
            action={
              <Button type="button" variant="primary" onClick={op.reload}>
                Coba lagi
              </Button>
            }
          />
        </div>
      ) : !op.hasAnalysis ? (
        <div className={CARD}>
          <EmptyState
            icon={<Icon name="search" className="h-6 w-6 text-slate-950" />}
            title="Belum ada riset pasar"
            description="Agen meriset peluang dari analisis skill Anda. Lengkapi Profil Skill dan jalankan analisis terlebih dahulu."
            action={
              <Button variant="primary" to="/skill-profile">
                Buka Profil Skill →
              </Button>
            }
          />
        </div>
      ) : op.ideas.length === 0 ? (
        <div className={CARD}>
          <EmptyState
            icon={<Icon name="search" className="h-6 w-6 text-slate-950" />}
            title="Belum ada ide peluang tersimpan"
            description="Analisis Skill sudah tersedia, namun daftar peluangnya masih kosong. Jalankan ulang analisis di Profil Skill untuk membuat 3–5 ide layanan."
            action={
              <Button variant="primary" to="/skill-profile">
                Jalankan Ulang Analisis →
              </Button>
            }
          />
        </div>
      ) : (
        <>
          <p className="mb-4 text-xs text-slate-600">
            <strong className="text-slate-900">ESTIMASI</strong> = peluang belum
            memiliki tautan sumber eksternal; harga paket akan dihitung pada tahap{' '}
            <strong className="text-slate-900">Rencana Bisnis</strong>.{' '}
            <strong className="text-slate-900">Keyakinan</strong> = seberapa kuat
            data yang mendukung ide.
          </p>

          <div className="mb-4 grid gap-4 md:grid-cols-2 xl:grid-cols-3">
            {op.ideas.map((idea, i) => (
              <OpportunityCard
                key={idea.id}
                idea={idea}
                index={i}
                selected={op.selectedId === idea.id}
                selecting={op.selectingId === idea.id}
                busy={op.selectingId !== null}
                primary={primaryId === idea.id}
                onSelect={() => void handleChoose(idea.id)}
                onWhy={() => setWhyId(idea.id)}
              />
            ))}
          </div>

          <SelectionBar idea={op.selected} />
        </>
      )}

      {whyIdea && (
        <WhyReasoningModal
          open
          onClose={() => setWhyId(null)}
          title={`Kenapa “${whyIdea.title}”?`}
          badge={<ConfidenceBadge confidence={whyIdea.confidence} />}
          reasons={whyIdea.why}
          caveat={`Asumsi yang perlu diuji: ${whyIdea.check}${
            whyIdea.hasVerifiedSources
              ? ''
              : ' Peluang ini berlabel ESTIMASI karena belum memiliki tautan sumber riset eksternal.'
          }`}
          action={
            <Button
              type="button"
              variant="primary"
              loading={op.selectingId === whyIdea.id}
              disabled={op.selectedId === whyIdea.id || op.selectingId !== null}
              onClick={async () => {
                await handleChoose(whyIdea.id);
                setWhyId(null);
              }}
            >
              {op.selectedId === whyIdea.id
                ? 'Sudah dipilih ✓'
                : 'Pilih Ide Ini →'}
            </Button>
          }
        />
      )}

      {toast && (
        <Toast
          key={toast.id}
          tone={toast.tone}
          message={toast.message}
          onClose={closeToast}
        />
      )}
    </DashboardLayout>
  );
}