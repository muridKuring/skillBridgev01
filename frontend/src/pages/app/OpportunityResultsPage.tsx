import { useState } from 'react';
import DashboardLayout from '../../components/layout/DashboardLayout';
import OpportunityCard from '../../components/opportunities/OpportunityCard';
import SelectionBar from '../../components/opportunities/SelectionBar';
import ConfidenceBadge from '../../components/skill-profile/ConfidenceBadge';
import Button from '../../components/ui/Button';
import EmptyState from '../../components/ui/EmptyState';
import { Icon } from '../../components/ui/Icons';
import { CARD } from '../../components/ui/Styles';
import WhyReasoningModal from '../../components/ui/WhyReasoningModal';
import { PENDING_APPROVALS } from '../../data/dashboardData';
import { useOpportunities } from '../../hooks/useOpportunities';
import { formatRupiahRange } from '../../utils/formatCurrency';

function Skeleton() {
  return (
    <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3" aria-busy="true">
      {[0, 1, 2].map((i) => (
        <div key={i} className="h-[27rem] animate-pulse rounded-2xl border-2 border-slate-900 bg-white" />
      ))}
    </div>
  );
}

export default function OpportunityResultsPage() {
  const op = useOpportunities();
  const [whyId, setWhyId] = useState<string | null>(null);
  const whyIdea = op.ideas.find((i) => i.id === whyId) ?? null;

  // Tombol kuning: ide yang dipilih, atau rekomendasi utama jika belum ada yang dipilih
  const primaryId = op.selectedId ?? op.ideas.find((i) => i.recommended)?.id ?? null;

  return (
    <DashboardLayout
      title="Peluang & Riset Pasar"
      subtitle="Pilih satu dari tiga ide layanan. Harga tanpa sumber berlabel ESTIMASI."
      pendingApprovals={PENDING_APPROVALS}
    >
      {op.loading ? (
        <Skeleton />
      ) : op.error ? (
        <div className={CARD}>
          <EmptyState
            icon={<Icon name="search" className="h-6 w-6 text-slate-950" />}
            title="Riset pasar belum bisa dimuat"
            description="Koneksi bermasalah. Coba muat ulang sebentar lagi."
            action={
              <Button variant="primary" onClick={op.reload}>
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
            description="Agen meriset peluang dari analisis skill-mu. Lengkapi Skill Profile dan jalankan analisis dulu."
            action={
              <Button variant="primary" to="/skill-profile">
                  Buka Profil Skill →
              </Button>
            }
          />
        </div>
      ) : (
        <>
          <p className="text-xs text-slate-600">
            <strong className="text-slate-900">ESTIMASI</strong> = perkiraan harga tanpa sumber.{' '}
            <strong className="text-slate-900">Keyakinan</strong> = seberapa kuat data yang mendukung ide.
          </p>

          <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
            {op.ideas.map((idea, i) => (
              <OpportunityCard
                key={idea.id}
                idea={idea}
                index={i}
                selected={op.selectedId === idea.id}
                primary={primaryId === idea.id}
                onSelect={() => op.choose(idea.id)}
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
          caveat={`Cek asumsi: ${whyIdea.check} Harga ${formatRupiahRange(whyIdea.priceMin, whyIdea.priceMax)} berlabel ESTIMASI karena belum ada sumbernya.`}
          action={
            <Button
              variant="primary"
              disabled={op.selectedId === whyIdea.id}
              onClick={() => {
                op.choose(whyIdea.id);
                setWhyId(null);
              }}
            >
              {op.selectedId === whyIdea.id ? 'Sudah dipilih ✓' : 'Pilih Ide Ini →'}
            </Button>
          }
        />
      )}
    </DashboardLayout>
  );
}