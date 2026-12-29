import { useCallback, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import DashboardLayout from '../../components/layout/DashboardLayout';
import OpportunityCard from '../../components/opportunities/OpportunityCard';
import SelectionBar from '../../components/opportunities/SelectionBar';
import ConfidenceBadge from '../../components/skill-profile/ConfidenceBadge';
import Button from '../../components/ui/Button';
import EmptyState from '../../components/ui/EmptyState';
import { Icon } from '../../components/ui/Icons';
import Modal from '../../components/ui/Modal';
import { CARD } from '../../components/ui/Styles';
import Toast from '../../components/ui/Toast';
import WhyReasoningModal from '../../components/ui/WhyReasoningModal';
import { useOpportunities } from '../../hooks/useOpportunities';
import { paths } from '../../routes/paths';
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
  const [confirmChoiceId, setConfirmChoiceId] = useState<string | null>(null);
  const [toast, setToast] = useState<ToastState | null>(null);
  const reloadPendingRef = useRef(false);

  const whyIdea = op.ideas.find((i) => i.id === whyId) ?? null;
  const pendingChoice =
    op.ideas.find((idea) => idea.id === confirmChoiceId) ?? null;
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
  const handleRetry = () => {
    reloadPendingRef.current = true;
    op.reload();
  };

  const handleChoose = async (id: string) => {
    const result = await op.choose(id);
    notify(result);
    return result;
  };

  const requestChoose = async (id: string, closeReasoning = false) => {
    if (op.selectedId && op.selectedId !== id) {
      if (closeReasoning) setWhyId(null);
      setConfirmChoiceId(id);
      return;
    }
    const result = await handleChoose(id);
    if (closeReasoning && result.ok) setWhyId(null);
  };

  const handleConfirmChoice = async () => {
    if (!confirmChoiceId) return;
    const result = await handleChoose(confirmChoiceId);
    if (result.ok) setConfirmChoiceId(null);
  };

  useEffect(() => {
    if (!reloadPendingRef.current || op.loading) return;
    reloadPendingRef.current = false;
    notify({
      ok: !op.error,
      message: op.error
        ? op.errorMessage ?? 'Riset peluang gagal dimuat ulang.'
        : 'Riset peluang berhasil dimuat ulang.',
    });
  }, [notify, op.error, op.errorMessage, op.loading]);

  return (
    <DashboardLayout
      title="Peluang & Riset Pasar"
      subtitle="Tinjau kecocokan skill, target klien, dan sumber riset sebelum memilih fokus Rencana Bisnis."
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
              <Button type="button" variant="primary" onClick={handleRetry}>
                Coba lagi
              </Button>
            }
          />
        </div>
      ) : !op.hasAnalysis ? (
        <div className={CARD}>
          <EmptyState
            icon={<Icon name="search" className="h-6 w-6 text-slate-950" />}
            title="Riset peluang belum tersedia"
            description="Mulai analisis skill di Ruang Kerja AI. Setelah selesai, hasil riset dan rekomendasi layanan akan muncul di sini."
            action={
              <div className="flex flex-wrap items-center justify-center gap-3">
                <Button variant="primary" to={paths.aiWorkspace}>
                  Buka Ruang Kerja AI →
                </Button>
                <Link
                  to={paths.skillProfile}
                  className="rounded-lg px-3 py-2 text-sm font-bold text-slate-700 underline decoration-slate-300 underline-offset-4 hover:text-slate-950"
                >
                  Periksa Profil Skill
                </Link>
              </div>
            }
          />
        </div>
      ) : op.ideas.length === 0 ? (
        <div className={CARD}>
          <EmptyState
            icon={<Icon name="search" className="h-6 w-6 text-slate-950" />}
            title="Belum ada ide peluang tersimpan"
            description="Analisis skill sudah tersedia, tetapi belum menghasilkan peluang. Jalankan ulang analisis dari Ruang Kerja AI untuk mencoba riset kembali."
            action={
              <Button variant="primary" to={paths.aiWorkspace}>
                Buka Ruang Kerja AI →
              </Button>
            }
          />
        </div>
      ) : (
        <>
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2 rounded-xl border-2 border-slate-900 bg-white px-4 py-3 shadow-[3px_3px_0px_#0f172a]">
            <div>
              <p className="text-sm font-bold text-slate-950">
                {op.ideas.length} peluang untuk dipertimbangkan
              </p>
              <p className="mt-0.5 text-xs text-slate-600">
                Bandingkan kecocokan skill, kebutuhan klien, dan sumber sebelum memilih.
              </p>
            </div>
            <span className="shrink-0 rounded-full bg-[#FAF6EE] px-3 py-1 text-xs font-bold text-slate-700">
              {op.selected ? '1 dipilih' : 'Belum ada pilihan'}
            </span>
          </div>

          <details className="mb-4 rounded-xl border-2 border-slate-900 bg-[#FAF6EE] px-4 py-3 shadow-[3px_3px_0px_#0f172a]">
            <summary className="cursor-pointer text-xs font-bold text-slate-700 marker:text-slate-400">
              Cara membaca hasil riset
            </summary>
            <p className="mt-2 max-w-3xl text-xs leading-relaxed text-slate-600">
              Keyakinan menunjukkan kekuatan data yang mendukung ide. Label ESTIMASI
              berarti belum ada tautan sumber eksternal; harga layanan akan dihitung
              pada tahap Rencana Bisnis.
            </p>
          </details>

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
                onSelect={() => void requestChoose(idea.id)}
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
              onClick={() => void requestChoose(whyIdea.id, true)}
            >
              {op.selectedId === whyIdea.id
                ? 'Sudah dipilih ✓'
                : 'Pilih Ide Ini →'}
            </Button>
          }
        />
      )}

      <Modal
        open={pendingChoice !== null}
        tone="yellow"
        title="Ganti fokus peluang?"
        onClose={() => setConfirmChoiceId(null)}
        footer={
          <>
            <Button
              variant="secondary"
              onClick={() => setConfirmChoiceId(null)}
            >
              Batal
            </Button>
            <Button
              variant="primary"
              loading={op.selectingId === confirmChoiceId}
              onClick={() => void handleConfirmChoice()}
            >
              Ganti Pilihan
            </Button>
          </>
        }
      >
        <p className="text-sm leading-relaxed text-slate-800">
          <strong className="text-slate-950">{pendingChoice?.title}</strong>{' '}
          akan menjadi fokus Rencana Bisnis. Rencana dan aset dari peluang
          sebelumnya tetap tersimpan.
        </p>
      </Modal>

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