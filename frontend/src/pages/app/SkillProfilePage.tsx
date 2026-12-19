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
import { PENDING_APPROVALS } from '../../data/dashboardData';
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
  const [whyOpen, setWhyOpen] = useState(false);
  const [toast, setToast] = useState<ToastState | null>(null);
  const analysisRef = useRef<HTMLDivElement>(null);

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

  // Peringatan jika menutup tab saat ada perubahan yang belum disimpan atau analisis sedang berjalan
  useEffect(() => {
    if (!sp.dirty && !sp.analyzing) return;
    const onBeforeUnload = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener('beforeunload', onBeforeUnload);
    return () => window.removeEventListener('beforeunload', onBeforeUnload);
  }, [sp.dirty, sp.analyzing]);

  const handleAnalyze = async () => {
    const result = await sp.runAnalysis();
    notify(result);
    if (result.ok && window.matchMedia('(max-width: 1279px)').matches) {
      const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      analysisRef.current?.scrollIntoView({
        behavior: reduced ? 'auto' : 'smooth',
        block: 'start',
      });
    }
  };

  return (
    <DashboardLayout
      title="Profil Skill"
      subtitle="Identitas keahlian yang dibaca AI Agent"
      pendingApprovals={PENDING_APPROVALS}
    >
      {sp.loading ? (
        <PageSkeleton />
      ) : sp.loadError ? (
        <div className={CARD}>
          <EmptyState
            title="Profil belum bisa dimuat"
            description={sp.loadError}
            action={
              <Button type="button" variant="primary" onClick={sp.reload}>
                Coba lagi
              </Button>
            }
          />
        </div>
      ) : (
        <div className="grid items-start gap-4 xl:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
          <SkillProfileForm
            draft={sp.draft}
            goalNote={sp.goalNote}
            errors={sp.errors}
            completeness={sp.completeness}
            dirty={sp.dirty}
            analyzing={sp.analyzing}
            saving={sp.saving}
            onChange={sp.update}
            onGoalNoteChange={sp.setGoalNote}
            onAnalyze={handleAnalyze}
            onSave={async () => notify(await sp.saveProfile())}
          />

          <div ref={analysisRef} className="scroll-mt-28 xl:sticky xl:top-28">
            <SkillAnalysisCard
              analysis={sp.analysis}
              opportunitiesCount={sp.opportunitiesCount}
              analyzing={sp.analyzing}
              progressText={sp.progressText}
              stale={sp.stale}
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