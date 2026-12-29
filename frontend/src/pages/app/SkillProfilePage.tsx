import { useCallback, useEffect, useRef, useState } from 'react';
import ConfidenceBadge from '../../components/skill-profile/ConfidenceBadge';
import SkillAnalysisCard from '../../components/skill-profile/SkillAnalysisCard';
import SkillProfileForm from '../../components/skill-profile/SkillProfileForm';
import DashboardLayout from '../../components/layout/DashboardLayout';
import Button from '../../components/ui/Button';
import EmptyState from '../../components/ui/EmptyState';
import { CARD } from '../../components/ui/Styles';
import Toast from '../../components/ui/Toast';
import WhyReasoningModal from '../../components/ui/WhyReasoningModal';
import { useToast } from '../../context/ToastContext.tsx';
import { useLeaveGuard } from '../../hooks/useLeaveGuard';
import { useSkillProfile } from '../../hooks/useSkillProfile';
import type { ActionResult } from '../../types/skill';

interface ToastState {
  id: number;
  tone: 'success' | 'error';
  message: string;
}

function PageSkeleton() {
  return (
    <div
      className="grid gap-4 xl:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]"
      aria-busy="true"
    >
      {[560, 320].map((h) => (
        <div
          key={h}
          className="animate-pulse rounded-2xl border-2 border-slate-900 bg-white"
          style={{ height: h }}
        />
      ))}
    </div>
  );
}

export default function SkillProfilePage() {
  const sp = useSkillProfile();
  const showToast = useToast();
  const [whyOpen, setWhyOpen] = useState(false);
  const [toast, setToast] = useState<ToastState | null>(null);
  const reloadPendingRef = useRef(false);

  const notify = useCallback(
    (r: ActionResult) =>
      setToast({
        id: Date.now(),
        tone: r.ok ? 'success' : 'error',
        message: r.message,
      }),
    [],
  );
  const closeToast = useCallback(() => setToast(null), []);

  useEffect(() => {
    if (!reloadPendingRef.current || sp.loading) return;
    reloadPendingRef.current = false;
    showToast(
      sp.loadError
        ? `Profil Skill gagal dimuat ulang: ${sp.loadError}`
        : 'Profil Skill berhasil dimuat ulang.',
      sp.loadError ? 'error' : 'success',
    );
  }, [showToast, sp.loadError, sp.loading]);

  useLeaveGuard(sp.dirty, {
    id: 'skill-profile',
    title: 'Perubahan profil belum disimpan',
    description: 'Jika meninggalkan halaman sekarang, perubahan pada Profil Skill akan hilang.',
    warning: 'Simpan perubahan terlebih dahulu, atau pilih “Tetap Tinggalkan” untuk membuangnya.',
  });

  return (
    <DashboardLayout
      title="Profil Skill"
      subtitle="Lengkapi tujuan dan keahlian agar rekomendasi peluang lebih relevan."
    >
      {sp.loading ? (
        <PageSkeleton />
      ) : sp.loadError ? (
        <div className={CARD}>
          <EmptyState
            title="Profil belum bisa dimuat"
            description={sp.loadError}
            action={
              <Button
                type="button"
                variant="primary"
                onClick={() => {
                  reloadPendingRef.current = true;
                  sp.reload();
                }}
              >
                Coba lagi
              </Button>
            }
          />
        </div>
      ) : (
        <div className="grid items-start gap-4 xl:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
          <SkillProfileForm
            draft={sp.draft}
            errors={sp.errors}
            completeness={sp.completeness}
            dirty={sp.dirty}
            saving={sp.saving}
            hasAnalysis={Boolean(sp.analysis)}
            profileReady={sp.profileReady}
            profileBlockReason={sp.profileBlockReason}
            onChange={sp.update}
            onSave={async () => notify(await sp.saveProfile())}
          />

          <div className="scroll-mt-28 xl:sticky xl:top-28">
            <SkillAnalysisCard
              analysis={sp.analysis}
              opportunitiesCount={sp.opportunitiesCount}
              stale={sp.stale}
              profileReady={sp.profileReady}
              onWhy={() => setWhyOpen(true)}
            />
          </div>
        </div>
      )}

      {sp.analysis && (
        <WhyReasoningModal
          open={whyOpen}
          onClose={() => setWhyOpen(false)}
          title="Kenapa hasilnya begini?"
          badge={<ConfidenceBadge confidence={sp.analysis.confidence} />}
          reasons={sp.analysis.reasons}
          caveat="Analisis ini merupakan perkiraan berdasarkan data yang Anda isi, bukan jaminan hasil bisnis."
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