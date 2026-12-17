import { useCallback, useEffect, useState } from 'react';
import DashboardLayout from '../../components/layout/DashboardLayout';
import ApprovalModal from '../../components/ui/ApprovalModal';
import PriceSimulator from '../../components/business-plan/PriceSimulator';
import PricingCard from '../../components/business-plan/PricingCard';
import ServiceChecklist from '../../components/business-plan/ServiceChecklist';
import Button from '../../components/ui/Button';
import EmptyState from '../../components/ui/EmptyState';
import { Icon } from '../../components/ui/Icons';
import { CARD } from '../../components/ui/Styles';
import Toast from '../../components/ui/Toast';
import { PENDING_APPROVALS } from '../../data/dashboardData';
import { usePricingSimulator } from '../../hooks/usePricingSimulator';
import type { ActionResult } from '../../types/skill';

interface ToastState {
  id: number;
  tone: 'success' | 'error' | 'info';
  message: string;
}

function Skeleton() {
  return (
    <div className="space-y-4" aria-busy="true">
      <div className="grid gap-4 sm:grid-cols-3">
        {[0, 1, 2].map((i) => (
          <div key={i} className="h-40 animate-pulse rounded-2xl border-2 border-slate-900 bg-white" />
        ))}
      </div>
      <div className="grid gap-4 lg:grid-cols-2">
        {[0, 1].map((i) => (
          <div key={i} className="h-80 animate-pulse rounded-2xl border-2 border-slate-900 bg-white" />
        ))}
      </div>
    </div>
  );
}

export default function BusinessPlanPage() {
  const sim = usePricingSimulator();
  const [toast, setToast] = useState<ToastState | null>(null);
  const [confirmRevert, setConfirmRevert] = useState(false);

  const notify = useCallback(
    (tone: ToastState['tone'], message: string) => setToast({ id: Date.now(), tone, message }),
    [],
  );
  const closeToast = useCallback(() => setToast(null), []);

  // Peringatan jika menutup tab saat ada perubahan yang belum disimpan
  useEffect(() => {
    if (!sim.dirty) return;
    const onBeforeUnload = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener('beforeunload', onBeforeUnload);
    return () => window.removeEventListener('beforeunload', onBeforeUnload);
  }, [sim.dirty]);

  const handleSave = async () => {
    if (!sim.dirty) {
      notify('info', 'Belum ada perubahan untuk disimpan.');
      return;
    }
    const r: ActionResult = await sim.save();
    notify(r.ok ? 'success' : 'error', r.message);
  };

  const { plan, draft, tier } = sim;
  const subtitle = plan
    ? `${plan.title} · v${plan.version} (${sim.dirty ? 'Draf · belum disimpan' : 'Draf'})`
    : 'Susun paket, checklist, dan simulasi harga.';

  const emptyIcon = <Icon name="briefcase" className="h-6 w-6 text-slate-950" />;

  return (
    <DashboardLayout title="Rencana Bisnis" subtitle={subtitle} pendingApprovals={PENDING_APPROVALS}>
      {sim.loading ? (
        <Skeleton />
      ) : sim.error ? (
        <div className={CARD}>
          <EmptyState
            icon={emptyIcon}
            title="Rencana bisnis belum bisa dimuat"
            description="Koneksi bermasalah. Coba muat ulang sebentar lagi."
            action={
              <Button variant="primary" onClick={sim.reload}>
                Coba lagi
              </Button>
            }
          />
        </div>
      ) : sim.status === 'no-analysis' || sim.status === 'no-idea' ? (
        <div className={CARD}>
          <EmptyState
            icon={emptyIcon}
            title="Belum ada rencana bisnis"
            description={
              sim.status === 'no-analysis'
                ? 'Rencana disusun dari ide layanan. Lengkapi dan analisis Profil Skill terlebih dahulu.'
                : 'Pilih satu ide layanan di halaman Peluang, lalu rencananya muncul di sini.'
            }
            action={
              <Button variant="primary" to={sim.status === 'no-analysis' ? '/skill-profile' : '/opportunities'}>
                {sim.status === 'no-analysis' ? 'Buka Profil Skill →' : 'Buka Peluang →'}
              </Button>
            }
          />
        </div>
      ) : (
        plan &&
        draft &&
        tier && (
          <>
            <div role="radiogroup" aria-label="Pilih paket harga" className="grid gap-4 sm:grid-cols-3">
              {plan.tiers.map((t, i) => (
                <PricingCard
                  key={t.id}
                  tier={t}
                  index={i}
                  selected={draft.selectedTier === t.id}
                  onSelect={() => sim.selectTier(t.id)}
                />
              ))}
            </div>
            <p className="text-xs text-slate-600">
              Semua harga berlabel <strong className="text-slate-900">ESTIMASI</strong>. Pilih paket untuk memakainya di
              Simulasi Harga.
            </p>

            <div className="grid items-start gap-4 lg:grid-cols-2">
              <ServiceChecklist
                target={plan.target}
                scope={plan.scope}
                checklist={draft.checklist}
                toolStatus={sim.toolStatus}
                dirty={sim.dirty}
                saving={sim.saving}
                onToggle={sim.toggleItem}
                onSave={handleSave}
                onRevert={() => setConfirmRevert(true)}
              />
              <PriceSimulator
                tier={tier}
                hours={draft.hoursPerWeek}
                clients={draft.clientsPerMonth}
                income={sim.income}
                incomeTarget={sim.incomeTarget}
                hoursPerClient={sim.hoursPerClient}
                onHours={sim.setHours}
                onClients={sim.setClients}
              />
            </div>
          </>
        )
      )}

      <ApprovalModal
        open={confirmRevert}
        tone="danger"
        title="Kembalikan perubahan?"
        description="Perubahan checklist dan simulasi yang belum disimpan akan diganti dengan versi tersimpan."
        confirmLabel="Kembalikan"
        onConfirm={() => {
          sim.revert();
          setConfirmRevert(false);
        }}
        onClose={() => setConfirmRevert(false)}
      />

      {toast && <Toast key={toast.id} tone={toast.tone} message={toast.message} onClose={closeToast} />}
    </DashboardLayout>
  );
}