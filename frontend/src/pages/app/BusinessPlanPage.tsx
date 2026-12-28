import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import PlanEditModal from '../../components/business-plan/PlanEditModal';
import PlanStatusBanner from '../../components/business-plan/PlanStatusBanner';
import PlanVersionModal from '../../components/business-plan/PlanVersionModal';
import PriceSimulator from '../../components/business-plan/PriceSimulator';
import PricingCard from '../../components/business-plan/PricingCard';
import ServiceChecklist from '../../components/business-plan/ServiceChecklist';
import DashboardLayout from '../../components/layout/DashboardLayout';
import ConfidenceBadge from '../../components/skill-profile/ConfidenceBadge';
import ApprovalModal from '../../components/ui/ApprovalModal';
import Badge, { type BadgeTone } from '../../components/ui/Badge';
import Button from '../../components/ui/Button';
import EmptyState from '../../components/ui/EmptyState';
import { Icon } from '../../components/ui/Icons';
import Modal from '../../components/ui/Modal';
import { CARD } from '../../components/ui/Styles';
import Toast from '../../components/ui/Toast';
import WhyReasoningModal from '../../components/ui/WhyReasoningModal';
import {
  CONFIDENCE_LEVEL_LABELS,
  WORKFLOW_ITEM_STATUS_LABELS,
  formatLabel,
} from '../../constants/labels';
import { usePricingSimulator } from '../../hooks/usePricingSimulator';
import { paths } from '../../routes/paths';
import { cn } from '../../utils/cn';
import type {
  UpdatePlanPayload,
  WorkflowItemStatus,
} from '../../types/businessPlan';
import type { ActionResult } from '../../types/skill';

interface ToastState {
  id: number;
  tone: 'success' | 'error' | 'info';
  message: string;
}

function statusBadgeTone(status: WorkflowItemStatus): BadgeTone {
  if (status === 'approved' || status === 'finalized' || status === 'published') {
    return 'yellow';
  }
  if (status === 'pending_approval') return 'blue';
  if (status === 'rejected' || status === 'revision_requested') return 'red';
  return 'neutral';
}

function Skeleton() {
  return (
    <div className="space-y-4" aria-busy="true">
      <div className="h-14 animate-pulse rounded-2xl border-2 border-slate-900 bg-white" />
      <div className="grid gap-4 sm:grid-cols-3">
        {[0, 1, 2].map((i) => (
          <div
            key={i}
            className="h-44 animate-pulse rounded-2xl border-2 border-slate-900 bg-white"
          />
        ))}
      </div>
      <div className="grid gap-4 lg:grid-cols-2">
        {[0, 1].map((i) => (
          <div
            key={i}
            className="h-80 animate-pulse rounded-2xl border-2 border-slate-900 bg-white"
          />
        ))}
      </div>
    </div>
  );
}

const PLAN_STEPS = [
  'Lengkapi Profil Skill',
  'Analisis kemampuan',
  'Pilih peluang',
  'Susun rencana bisnis',
];

export default function BusinessPlanPage() {
  const sim = usePricingSimulator();
  const reloadPendingRef = useRef(false);
  const versionsToastPendingRef = useRef(false);
  const [toast, setToast] = useState<ToastState | null>(null);
  const [confirmRevert, setConfirmRevert] = useState(false);
  const [confirmRevision, setConfirmRevision] = useState(false);
  const [editOpen, setEditOpen] = useState(false);
  const [versionsOpen, setVersionsOpen] = useState(false);
  const [whyOpen, setWhyOpen] = useState(false);

  const notify = useCallback(
    (tone: ToastState['tone'], message: string) =>
      setToast({ id: Date.now(), tone, message }),
    [],
  );
  const closeToast = useCallback(() => setToast(null), []);

  useEffect(() => {
    if (!reloadPendingRef.current || sim.loading) return;
    reloadPendingRef.current = false;
    notify(
      sim.errorMessage ? 'error' : 'success',
      sim.errorMessage
        ? `Rencana bisnis gagal dimuat ulang: ${sim.errorMessage}`
        : 'Rencana bisnis berhasil dimuat ulang.',
    );
  }, [notify, sim.errorMessage, sim.loading]);

  useEffect(() => {
    if (!versionsToastPendingRef.current || sim.versionsLoading) return;
    versionsToastPendingRef.current = false;
    notify(
      sim.versionsError ? 'error' : 'success',
      sim.versionsError
        ? `Riwayat versi gagal dimuat: ${sim.versionsError}`
        : 'Riwayat versi berhasil dimuat.',
    );
  }, [notify, sim.versionsError, sim.versionsLoading]);

  // Peringatan jika user menutup tab saat simulasi klien belum disimpan
  useEffect(() => {
    if (!sim.dirty) return;
    const onBeforeUnload = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener('beforeunload', onBeforeUnload);
    return () => window.removeEventListener('beforeunload', onBeforeUnload);
  }, [sim.dirty]);

  const { plan, selectedPackage } = sim;

  const whyReasons = useMemo(() => {
    if (!plan) return [];
    const list: string[] = [];
    if (plan.rationale.trim()) {
      list.push(plan.rationale.trim());
    }
    for (const item of plan.assumptions_and_estimates) {
      const trimmed = item.trim();
      if (trimmed) {
        list.push(`Asumsi & estimasi: ${trimmed}`);
      }
    }
    if (list.length === 0) {
      list.push('Belum ada rincian alasan tersimpan pada versi rencana ini.');
    }
    return Array.from(new Set(list));
  }, [plan]);

  const nextVersionNumber = useMemo(() => {
    if (!plan) return 2;
    const highest =
      sim.versions?.reduce(
        (max, ver) => Math.max(max, ver.version_number),
        plan.version_number,
      ) ?? plan.version_number;
    return highest + 1;
  }, [plan, sim.versions]);

  const handleSaveSimulation = async () => {
    if (!sim.dirty) {
      notify('info', 'Belum ada perubahan simulasi untuk disimpan.');
      return;
    }
    const r: ActionResult = await sim.saveSimulation();
    notify(r.ok ? 'success' : 'error', r.message);
  };

  const handleSaveDetails = async (
    payload: UpdatePlanPayload,
  ): Promise<ActionResult> => {
    const r = await sim.saveDetails(payload);
    notify(r.ok ? 'success' : 'error', r.message);
    if (r.ok) setEditOpen(false);
    return r;
  };

  const handleToggleChecklist = async (itemId: string) => {
    const r = await sim.toggleChecklistItem(itemId);
    notify(r.ok ? 'success' : 'error', r.message);
  };

  const handleApplyRecommended = async () => {
    const r = await sim.applyRecommendedPricing();
    notify(r.ok ? 'success' : 'error', r.message);
  };

  const handleOpenVersions = () => {
    setVersionsOpen(true);
    versionsToastPendingRef.current = true;
    void sim.loadVersions();
  };

  const handleRetryVersions = () => {
    versionsToastPendingRef.current = true;
    void sim.loadVersions();
  };

  const handleConfirmRevision = async () => {
    const r = await sim.createRevision();
    notify(r.ok ? 'success' : 'error', r.message);
    if (r.ok) {
      setConfirmRevision(false);
      setVersionsOpen(false);
    }
  };

  const statusLabel = plan
    ? formatLabel(WORKFLOW_ITEM_STATUS_LABELS, plan.status)
    : '';
  const activePlanStep =
    sim.status === 'no-analysis' ? 0 : sim.status === 'no-idea' ? 2 : 3;
  const subtitle = plan
    ? `${sim.opportunityTitle} · v${plan.version_number} (${statusLabel}${
        sim.dirty ? ' · belum disimpan' : ''
      })`
    : 'Susun paket, checklist, dan simulasi harga.';

  const emptyIcon = <Icon name="briefcase" className="h-6 w-6 text-slate-950" />;

  return (
    <DashboardLayout
      title="Rencana Bisnis"
      subtitle={subtitle}
      pendingApprovals={sim.pendingApprovals}
    >
      {sim.loading ? (
        <Skeleton />
      ) : sim.errorMessage ? (
        <div className={CARD}>
          <EmptyState
            icon={emptyIcon}
            title="Rencana bisnis belum bisa dimuat"
            description={sim.errorMessage}
            action={
              <Button
                variant="primary"
                onClick={() => {
                  reloadPendingRef.current = true;
                  sim.reload();
                }}
              >
                Coba lagi
              </Button>
            }
          />
        </div>
      ) : sim.status === 'no-analysis' ||
        sim.status === 'no-idea' ||
        sim.status === 'no-plan' ? (
        <div className={CARD}>
          <div className="grid gap-5 p-5 sm:p-6 lg:grid-cols-[minmax(0,1fr)_minmax(280px,0.85fr)] lg:items-center">
            <EmptyState
              icon={emptyIcon}
              title="Belum ada rencana bisnis"
              description={
                sim.status === 'no-analysis'
                  ? 'Rencana disusun dari ide layanan. Lengkapi dan analisis Profil Skill terlebih dahulu.'
                  : sim.status === 'no-idea'
                    ? 'Pilih satu ide layanan di halaman Peluang, lalu susun rencananya lewat Ruang Kerja AI.'
                    : `Peluang "${
                        sim.selectedOpportunityTitle || 'pilihanmu'
                      }" sudah dipilih, tetapi rencana bisnisnya belum dibuat. Jalankan penyusunan rencana di Ruang Kerja AI.`
              }
              action={
                <Button
                  variant="primary"
                  to={
                    sim.status === 'no-analysis'
                      ? paths.skillProfile
                      : sim.status === 'no-idea'
                        ? paths.opportunities
                        : paths.aiWorkspace
                  }
                >
                  {sim.status === 'no-analysis'
                    ? 'Buka Profil Skill →'
                    : sim.status === 'no-idea'
                      ? 'Buka Peluang →'
                      : 'Buka Ruang Kerja AI →'}
                </Button>
              }
            />

            <section
              aria-labelledby="plan-steps-heading"
              className="rounded-xl border-2 border-slate-900 bg-[#FAF6EE] p-4 shadow-[3px_3px_0px_#0f172a]"
            >
              <div className="mb-3 flex items-center justify-between gap-2">
                <h2
                  id="plan-steps-heading"
                  className="text-sm font-extrabold text-slate-950"
                >
                  Alur menyusun rencana
                </h2>
                <span className="font-mono text-[10px] font-bold text-slate-700">
                  LANGKAH {activePlanStep + 1}/4
                </span>
              </div>
              <ol className="grid grid-cols-2 gap-2">
                {PLAN_STEPS.map((step, index) => {
                  const isComplete = index < activePlanStep;
                  const isCurrent = index === activePlanStep;
                  return (
                    <li
                      key={step}
                      aria-current={isCurrent ? 'step' : undefined}
                      className={cn(
                        'flex min-h-14 items-center gap-2 rounded-lg border-2 border-slate-900 px-2.5 py-2 text-xs font-bold leading-snug',
                        isCurrent
                          ? 'bg-[#FFD600] text-slate-950 shadow-[2px_2px_0px_#0f172a]'
                          : isComplete
                            ? 'bg-[#0A84FF] text-white'
                            : 'bg-white text-slate-700',
                      )}
                    >
                      <span className="font-mono text-[10px]">
                        {isComplete ? '✓' : String(index + 1).padStart(2, '0')}
                      </span>
                      {step}
                    </li>
                  );
                })}
              </ol>
            </section>
          </div>
        </div>
      ) : (
        plan && (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border-2 border-slate-900 bg-white px-5 py-3 shadow-[4px_4px_0px_#0f172a]">
              <div className="flex flex-wrap items-center gap-2">
                <Badge tone="neutral">v{plan.version_number}</Badge>
                <Badge tone={statusBadgeTone(plan.status)}>{statusLabel}</Badge>
                <ConfidenceBadge
                  confidence={CONFIDENCE_LEVEL_LABELS[plan.confidence_level]}
                />
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <Button
                  size="sm"
                  variant="secondary"
                  onClick={() => setWhyOpen(true)}
                >
                  Kenapa?
                </Button>
                <Button
                  size="sm"
                  variant="secondary"
                  onClick={handleOpenVersions}
                >
                  Riwayat Versi
                </Button>
                {!sim.isLocked && (
                  <Button
                    size="sm"
                    variant="secondary"
                    onClick={() => setConfirmRevision(true)}
                  >
                    Versi Baru
                  </Button>
                )}
              </div>
            </div>

            <PlanStatusBanner
              status={plan.status}
              versionNumber={plan.version_number}
              nextVersionNumber={nextVersionNumber}
              opportunityTitle={sim.opportunityTitle}
              selectedOpportunityTitle={sim.selectedOpportunityTitle}
              hasOtherOpportunityPlan={sim.hasOtherOpportunityPlan}
              isLocked={sim.isLocked}
              creatingRevision={sim.creatingRevision}
              onRequestRevision={() => setConfirmRevision(true)}
            />

            {plan.service_packages.length > 0 ? (
              <>
                <div className="flex flex-wrap items-end justify-between gap-2">
                  <div>
                    <h2 className="text-base font-extrabold text-slate-950">
                      Paket layanan
                    </h2>
                    <p className="mt-0.5 text-xs text-slate-600">
                      Pilih paket untuk menghitung proyeksi harga dan kapasitas.
                    </p>
                  </div>
                  {selectedPackage && (
                    <Badge tone="yellow">
                      Simulasi: {selectedPackage.tier_name}
                    </Badge>
                  )}
                </div>
                <div
                  role="radiogroup"
                  aria-label="Pilih paket layanan"
                  className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3"
                >
                  {plan.service_packages.map((pkg, i) => (
                    <PricingCard
                      key={pkg.id}
                      pkg={pkg}
                      index={i}
                      selected={selectedPackage?.id === pkg.id}
                      onSelect={() => {
                        if (selectedPackage?.id === pkg.id) return;
                        sim.selectPackage(pkg.id);
                        notify(
                          'info',
                          `Paket ${pkg.tier_name} dipilih untuk simulasi harga.`,
                        );
                      }}
                    />
                  ))}
                </div>
                <p className="text-xs text-slate-600">
                  Pilih salah satu paket untuk memakainya di Simulasi Harga. Paket
                  berlabel <strong className="text-slate-900">ESTIMASI</strong> masih
                  bersifat perkiraan awal dan perlu diuji ke calon klien.
                </p>
              </>
            ) : (
              <div className="rounded-2xl border-2 border-dashed border-slate-400 bg-white px-5 py-6 text-center text-sm text-slate-700">
                Belum ada paket layanan pada rencana ini.{' '}
                {!sim.isLocked && (
                  <button
                    type="button"
                    onClick={() => setEditOpen(true)}
                    className="cursor-pointer font-bold text-[#0A84FF] underline"
                  >
                    Tambahkan lewat Edit Detail
                  </button>
                )}
              </div>
            )}

            <div className="grid items-start gap-4 lg:grid-cols-2">
              <ServiceChecklist
                plan={plan}
                isLocked={sim.isLocked}
                dirty={sim.dirty}
                saving={sim.saving}
                savingChecklistIds={sim.savingChecklistIds}
                onToggle={(id) => void handleToggleChecklist(id)}
                onSave={() => void handleSaveSimulation()}
                onRevert={() => setConfirmRevert(true)}
                onOpenEdit={() => setEditOpen(true)}
              />

              {selectedPackage ? (
                <PriceSimulator
                  selectedPackage={selectedPackage}
                  packages={plan.service_packages}
                  hours={sim.hoursPerWeek}
                  clients={sim.clientsPerMonth}
                  income={sim.income}
                  incomeTarget={sim.incomeTarget}
                  hoursPerClient={sim.hoursPerClient}
                  disabled={sim.isLocked}
                  saving={sim.saving}
                  simulation={sim.simulation}
                  simulationStatus={sim.simulationStatus}
                  simulationError={sim.simulationError}
                  onHours={sim.setHours}
                  onClients={sim.setClients}
                  onApplyRecommended={() => void handleApplyRecommended()}
                />
              ) : (
                <div className="rounded-2xl border-2 border-slate-900 bg-white p-6 text-sm text-slate-700 shadow-[4px_4px_0px_#0f172a]">
                  Tambahkan minimal satu paket layanan untuk mengaktifkan simulasi
                  harga dan kapasitas.
                </div>
              )}
            </div>
          </div>
        )
      )}

      {editOpen && plan && (
        <PlanEditModal
          open={editOpen}
          onClose={() => setEditOpen(false)}
          plan={plan}
          simulation={sim.simulation}
          saving={sim.saving}
          onSubmit={handleSaveDetails}
        />
      )}

      {versionsOpen && plan && (
        <PlanVersionModal
          open={versionsOpen}
          onClose={() => setVersionsOpen(false)}
          currentPlanId={plan.id}
          nextVersionNumber={nextVersionNumber}
          versions={sim.versions}
          loading={sim.versionsLoading}
          error={sim.versionsError}
          creatingRevision={sim.creatingRevision}
          onRetryLoad={handleRetryVersions}
          onRequestRevision={() => setConfirmRevision(true)}
        />
      )}

      {plan && (
        <WhyReasoningModal
          open={whyOpen}
          onClose={() => setWhyOpen(false)}
          title="Kenapa rencana ini disarankan?"
          badge={
            <ConfidenceBadge
              confidence={CONFIDENCE_LEVEL_LABELS[plan.confidence_level]}
            />
          }
          reasons={whyReasons}
          caveat="Semua estimasi harga dan kapasitas jam merupakan hipotesis awal untuk diuji bersama calon klien, bukan jaminan pendapatan."
        />
      )}

      <ApprovalModal
        open={confirmRevert}
        tone="danger"
        title="Batalkan perubahan simulasi?"
        description="Perubahan jumlah klien/bulan yang belum disimpan akan dikembalikan ke angka tersimpan pada server."
        confirmLabel="Batalkan Perubahan"
        onConfirm={() => {
          sim.revertSimulation();
          setConfirmRevert(false);
          notify('success', 'Perubahan simulasi berhasil dibatalkan.');
        }}
        onClose={() => setConfirmRevert(false)}
      />

      <Modal
        open={confirmRevision && Boolean(plan)}
        onClose={() => setConfirmRevision(false)}
        title="Buat versi revisi baru?"
        footer={
          <>
            <Button
              variant="secondary"
              onClick={() => setConfirmRevision(false)}
              disabled={sim.creatingRevision}
            >
              Batal
            </Button>
            <Button
              variant="primary"
              loading={sim.creatingRevision}
              onClick={() => void handleConfirmRevision()}
            >
              Buat v{nextVersionNumber}
            </Button>
          </>
        }
      >
        <p className="text-sm text-slate-800">
          Rencana <strong className="text-slate-950">v{plan?.version_number}</strong>{' '}
          akan tetap tersimpan utuh di riwayat versi sebagai catatan audit. Sistem akan
          menyalin isinya menjadi{' '}
          <strong className="text-slate-950">v{nextVersionNumber}</strong> berstatus{' '}
          <strong>Draf</strong> yang bebas kamu ubah.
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