import { useCallback, useState } from 'react';
import ApprovalCard from '../../components/approval/ApprovalCard';
import ExecutionResultList from '../../components/approval/ExecutionResultList';
import DashboardLayout from '../../components/layout/DashboardLayout';
import ApprovalModal from '../../components/ui/ApprovalModal';
import Button from '../../components/ui/Button';
import EmptyState from '../../components/ui/EmptyState';
import { Icon } from '../../components/ui/Icons';
import { CARD } from '../../components/ui/Styles';
import Toast from '../../components/ui/Toast';
import { useApprovals } from '../../hooks/useApprovals';
import type { Approval, ApprovalDecision } from '../../types/approval';
import type { ActionResult } from '../../types/skill';

interface ToastState {
  id: number;
  tone: 'success' | 'error';
  message: string;
}
interface ConfirmState {
  approval: Approval;
  decision: ApprovalDecision;
  note: string;
}

function Skeleton() {
  return (
    <div className="space-y-4" aria-busy="true">
      <div className="grid gap-4 md:grid-cols-2">
        {[0, 1].map((i) => (
          <div key={i} className="h-72 animate-pulse rounded-2xl border-2 border-slate-900 bg-white" />
        ))}
      </div>
      <div className="h-96 animate-pulse rounded-2xl border-2 border-slate-900 bg-white" />
    </div>
  );
}

export default function ApprovalCenterPage() {
  const ap = useApprovals();
  const [confirm, setConfirm] = useState<ConfirmState | null>(null);
  const [toast, setToast] = useState<ToastState | null>(null);

  const notify = useCallback(
    (r: ActionResult) => setToast({ id: Date.now(), tone: r.ok ? 'success' : 'error', message: r.message }),
    [],
  );
  const closeToast = useCallback(() => setToast(null), []);

  const run = async (approval: Approval, decision: ApprovalDecision, note: string) => {
    notify(await ap.decide(approval, decision, note));
    setConfirm(null);
  };

  // Kirim email dan tolak butuh konfirmasi. Setuju Tingkat 2 dan Revisi langsung dijalankan.
  const handleDecide = (approval: Approval, decision: ApprovalDecision, note: string) => {
    if (decision === 'reject' || (decision === 'approve' && approval.tier === 3)) {
      setConfirm({ approval, decision, note });
      return;
    }
    void run(approval, decision, note);
  };

  const pending = ap.pendingCount;
  const tier2 = ap.approvals.filter((a) => a.tier === 2);
  const tier3 = ap.approvals.filter((a) => a.tier === 3);
  const busyFor = (id: string) => (ap.busy?.id === id ? ap.busy.decision : null);

  const renderCard = (a: Approval, index: number) => {
    const asset = ap.assets?.[a.kind];
    if (!asset) return null;
    return (
      <ApprovalCard
        key={a.id}
        approval={a}
        asset={asset}
        quota={ap.quota}
        index={index}
        busyDecision={busyFor(a.id)}
        locked={ap.busy !== null}
        onDecide={(decision, note) => handleDecide(a, decision, note)}
      />
    );
  };

  const isSend = confirm?.decision === 'approve';
  const icon = <Icon name="shield" className="h-6 w-6 text-slate-950" />;

  return (
    <DashboardLayout
      title="Approval Center"
      subtitle={`${ap.loading ? 'Memuat' : `${pending} menunggu`} · Tingkat 1 otomatis, Tingkat 2 & 3 perlu persetujuan.`}
    >
      {ap.loading ? (
        <Skeleton />
      ) : ap.error ? (
        <div className={CARD}>
          <EmptyState
            icon={icon}
            title="Approval Center belum bisa dimuat"
            description="Koneksi bermasalah. Coba muat ulang sebentar lagi."
            action={
              <Button variant="primary" onClick={ap.reload}>
                Coba lagi
              </Button>
            }
          />
        </div>
      ) : (
        <>
          {ap.approvals.length === 0 ? (
            <div className={CARD}>
              <EmptyState
                icon={icon}
                title="Tidak ada yang menunggu persetujuan"
                description="Aset yang kamu ajukan dari Asset Preview akan muncul di sini untuk ditinjau."
                action={
                  <Button variant="primary" to="/asset-preview">
                    Buka Asset Preview →
                  </Button>
                }
              />
            </div>
          ) : (
            <>
              {tier2.length > 0 && (
                <div className="grid gap-4 md:grid-cols-2">
                  {tier2.map((a, i) => (
                    <div key={a.id} className={tier2.length === 1 ? 'md:col-span-2' : undefined}>
                      {renderCard(a, i)}
                    </div>
                  ))}
                </div>
              )}
              {tier3.map((a, i) => renderCard(a, tier2.length + i))}
            </>
          )}

          <ExecutionResultList results={ap.results} index={ap.approvals.length} />
        </>
      )}

      <ApprovalModal
        open={!!confirm}
        tone="danger"
        busy={ap.busy !== null}
        title={isSend ? 'Kirim email sekarang?' : `Tolak ${confirm?.approval.short ?? 'permintaan'}?`}
        description={
          isSend
            ? `Email ke ${ap.assets?.pitch.to ?? 'penerima'} akan dikirim dan tidak bisa ditarik.`
            : 'Permintaan ini tidak akan dijalankan. Kamu bisa mengajukannya lagi dari Asset Preview.'
        }
        warning={isSend ? 'Pastikan penerima, subjek, dan isi pesan sudah benar.' : undefined}
        confirmLabel={isSend ? 'Ya, kirim email' : 'Ya, tolak'}
        onConfirm={() => confirm && void run(confirm.approval, confirm.decision, confirm.note)}
        onClose={() => setConfirm(null)}
      />

      {toast && <Toast key={toast.id} tone={toast.tone} message={toast.message} onClose={closeToast} />}
    </DashboardLayout>
  );
}