import { useCallback, useEffect, useRef, useState } from 'react';
import { useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import AgentHeader from '../../components/ai-workspace/AgentHeader';
import AssetRevisionPanel from '../../components/ai-workspace/AssetRevisionPanel';
import ChatPanel from '../../components/ai-workspace/ChatPanel';
import ContextCard from '../../components/ai-workspace/ContextCard';
import OutputCard from '../../components/ai-workspace/OutputCard';
import TaskList from '../../components/ai-workspace/TaskList';
import DashboardLayout from '../../components/layout/DashboardLayout';
import ApprovalModal from '../../components/ui/ApprovalModal';
import Button from '../../components/ui/Button';
import EmptyState from '../../components/ui/EmptyState';
import { Icon } from '../../components/ui/Icons';
import Toast from '../../components/ui/Toast';
import { CARD } from '../../components/ui/Styles';
import { PROFICIENCY_LEVEL_LABELS } from '../../constants/labels';
import { useAuth } from '../../context/useAuth';
import { useAgentExecution } from '../../hooks/useAgentExecution';
import { paths } from '../../routes/paths';
import type { StepStatus, WorkflowRunResult } from '../../types/agent';
import type { AiWorkspaceRevisionState } from '../../types/approval';
import type { SkillProfileDraft } from '../../types/skill';

interface WorkspaceToast {
  id: number;
  tone: 'success' | 'error' | 'info';
  message: string;
}

function parseRevisionNavState(
  rawState: unknown,
  expectedAssetId: string,
): AiWorkspaceRevisionState | null {
  if (typeof rawState !== 'object' || rawState === null) return null;
  const rec = rawState as Partial<AiWorkspaceRevisionState>;
  if (rec.mode !== 'asset-revision' || rec.assetId !== expectedAssetId) {
    return null;
  }
  return {
    mode: 'asset-revision',
    assetId: rec.assetId,
    revisionNotes:
      typeof rec.revisionNotes === 'string' ? rec.revisionNotes : '',
    source:
      rec.source === 'approval_center' ? 'approval_center' : 'asset_preview',
    approvalRequestId:
      typeof rec.approvalRequestId === 'string'
        ? rec.approvalRequestId
        : undefined,
    assetTitle: typeof rec.assetTitle === 'string' ? rec.assetTitle : undefined,
    assetType: rec.assetType,
  };
}

function getHighestSkillLevelLabel(draft: SkillProfileDraft): string {
  if (draft.skills.some((s) => s.proficiency_level === 'advanced')) {
    return PROFICIENCY_LEVEL_LABELS.advanced;
  }
  if (draft.skills.some((s) => s.proficiency_level === 'intermediate')) {
    return PROFICIENCY_LEVEL_LABELS.intermediate;
  }
  if (draft.skills.some((s) => s.proficiency_level === 'beginner')) {
    return PROFICIENCY_LEVEL_LABELS.beginner;
  }
  return 'Belum diisi';
}

function PageSkeleton() {
  return (
    <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_340px]" aria-busy="true">
      <div className="space-y-4">
        <div className="h-24 animate-pulse rounded-2xl border-2 border-slate-900 bg-white" />
        <div className="h-[560px] animate-pulse rounded-2xl border-2 border-slate-900 bg-white" />
      </div>
      <div className="h-80 animate-pulse rounded-2xl border-2 border-slate-900 bg-white" />
    </div>
  );
}

const WORKFLOW_BUSY_LABEL = {
  skill_opportunity: 'Analisis Skill & Riset Peluang',
  business_plan: 'Penyusunan Rencana Bisnis',
  asset_generation: 'Pembuatan Draf Aset Bisnis',
  asset_revision: 'Revisi Aset Bisnis dengan AI',
} as const;

export default function AiWorkspacePage() {
  const { user } = useAuth();
  const ai = useAgentExecution();
  const [resetOpen, setResetOpen] = useState(false);
  const [toastQueue, setToastQueue] = useState<WorkspaceToast[]>([]);
  const toastIdRef = useRef(0);
  const logsRefreshPendingRef = useRef(false);
  const contextReloadPendingRef = useRef(false);
  const stepStatusesRef = useRef<{
    userId: string;
    statuses: Record<string, StepStatus>;
  } | null>(null);
  const [searchParams] = useSearchParams();
  const location = useLocation();
  const navigate = useNavigate();

  const { session, context, summary } = ai;
  const { confirmWorkflow, refreshLogs, runAssetRevision, toggleTask } = ai;

  const isRevisionMode = searchParams.get('mode') === 'asset-revision';
  const revisionAssetId = isRevisionMode
    ? (searchParams.get('assetId')?.trim() ?? '')
    : '';
  const revisionNavState = revisionAssetId
    ? parseRevisionNavState(location.state, revisionAssetId)
    : null;

  const handleCloseRevisionPanel = () => {
    if (ai.working) return;
    navigate(paths.aiWorkspace, { replace: true });
  };

  const enqueueToast = useCallback(
    (tone: WorkspaceToast['tone'], message: string) => {
      toastIdRef.current += 1;
      const id = toastIdRef.current;
      setToastQueue((current) => [
        ...current,
        { id, tone, message },
      ]);
    },
    [],
  );

  const notifyWorkflowResult = useCallback(
    (result: WorkflowRunResult) => {
      enqueueToast(
        result.ok ? 'success' : 'error',
        result.ok
          ? 'Proses AI berhasil diselesaikan.'
          : 'Proses AI gagal. Buka percakapan untuk melihat detailnya.',
      );
    },
    [enqueueToast],
  );

  const handleConfirmWorkflow = useCallback(
    async (note?: string) => {
      const result = await confirmWorkflow(note);
      notifyWorkflowResult(result);
    },
    [confirmWorkflow, notifyWorkflowResult],
  );

  const handleRunRevision = useCallback(
    async (params: { assetId: string; revisionNotes: string }) => {
      const result = await runAssetRevision(params);
      notifyWorkflowResult(result);
      return result;
    },
    [runAssetRevision, notifyWorkflowResult],
  );

  const closeToast = useCallback(
    () => setToastQueue((current) => current.slice(1)),
    [],
  );

  const handleRefreshLogs = useCallback(() => {
    if (ai.loadingLogs) return;
    logsRefreshPendingRef.current = true;
    refreshLogs();
  }, [ai.loadingLogs, refreshLogs]);

  const handleReloadContext = () => {
    contextReloadPendingRef.current = true;
    ai.reloadContext();
  };

  useEffect(() => {
    if (!contextReloadPendingRef.current) return;
    if (ai.contextError) {
      contextReloadPendingRef.current = false;
      enqueueToast('error', `Konteks agen gagal dimuat: ${ai.contextError}`);
      return;
    }
    if (!context) return;
    contextReloadPendingRef.current = false;
    enqueueToast('success', 'Konteks agen berhasil dimuat ulang.');
  }, [ai.contextError, context, enqueueToast]);

  useEffect(() => {
    if (!logsRefreshPendingRef.current || ai.loadingLogs) return;
    logsRefreshPendingRef.current = false;
    enqueueToast(
      ai.logsError ? 'error' : 'success',
      ai.logsError
        ? 'Log aktivitas gagal disegarkan. Coba lagi.'
        : 'Log aktivitas berhasil disegarkan.',
    );
  }, [
    ai.loadingLogs,
    ai.logsError,
    enqueueToast,
  ]);

  useEffect(() => {
    if (ai.loadingLogs) return;

    const currentStatuses = Object.fromEntries(
      session.steps.map((step) => [step.id, step.status]),
    ) as Record<string, StepStatus>;
    const userId = user?.id ?? 'guest';
    const previous = stepStatusesRef.current;

    if (!previous || previous.userId !== userId) {
      stepStatusesRef.current = { userId, statuses: currentStatuses };
      return;
    }

    const changed = session.steps.reduce(
      (groups, step) => {
        const before = previous.statuses[step.id];
        if (before !== step.status) {
          // Profil bisa berstatus selesai hanya karena berhasil dimuat.
          if (step.status === 'completed' && step.id !== 's1') {
            groups.completed.push(step.title);
          }
          if (step.status === 'failed') groups.failed.push(step.title);
          if (step.status === 'running') groups.running.push(step.title);
          if (step.status === 'waiting') groups.waiting.push(step.title);
        }
        return groups;
      },
      {
        completed: [] as string[],
        failed: [] as string[],
        running: [] as string[],
        waiting: [] as string[],
      },
    );

    stepStatusesRef.current = { userId, statuses: currentStatuses };

    const summarize = (titles: string[]) =>
      titles.length > 3
        ? `${titles.slice(0, 3).join(', ')} +${titles.length - 3} lainnya`
        : titles.join(', ');

    if (changed.completed.length > 0) {
      enqueueToast(
        'success',
        changed.completed.length === 1
          ? `Langkah selesai: ${changed.completed[0]}.`
          : `${changed.completed.length} langkah selesai: ${summarize(changed.completed)}.`,
      );
    }
    if (changed.running.length > 0) {
      enqueueToast('info', `Sedang berjalan: ${summarize(changed.running)}.`);
    }
    if (changed.waiting.length > 0) {
      enqueueToast(
        'info',
        `Menunggu persetujuan: ${summarize(changed.waiting)}.`,
      );
    }
    if (changed.failed.length > 0) {
      enqueueToast(
        'error',
        changed.failed.length === 1
          ? `Langkah gagal: ${changed.failed[0]}.`
          : `${changed.failed.length} langkah gagal: ${summarize(changed.failed)}.`,
      );
    }
  }, [ai.loadingLogs, enqueueToast, session.steps, user?.id]);

  const handleToggleTask = useCallback(
    (id: string) => {
      const task = session.tasks.find((item) => item.id === id);
      if (!task) return;
      toggleTask(id);
      enqueueToast(
        task.done ? 'info' : 'success',
        task.done
          ? `"${task.label}" ditandai belum selesai.`
          : `"${task.label}" ditandai selesai.`,
      );
    },
    [enqueueToast, session.tasks, toggleTask],
  );

  const name = user?.fullName ?? 'Pengguna';
  const draft = context?.draft;
  const analysis = context?.analysis;
  const skillNames = draft
    ? draft.skills.map((s) => s.skill_name.trim()).filter(Boolean)
    : [];
  const meta = draft
    ? `${user?.educationStatus ?? 'Pelajar'} · ${getHighestSkillLevelLabel(draft)} · ${draft.weekly_available_hours} jam/minggu`
    : '';

  return (
    <DashboardLayout
      title="Ruang Kerja AI"
      subtitle="Agen AI-mu, rekan produktivitasmu."
    >
      {!context ? (
        ai.contextError ? (
          <div className={CARD}>
            <EmptyState
              icon={<Icon name="sparkle" className="h-6 w-6 text-slate-950" />}
              title="Konteks agen belum bisa dimuat"
              description="Riwayat chat dan data server tetap tersimpan. Periksa koneksi, lalu coba lagi."
              action={
                <Button variant="primary" onClick={handleReloadContext}>
                  Coba lagi
                </Button>
              }
            />
          </div>
        ) : (
          <PageSkeleton />
        )
      ) : (
        <div className="grid items-start gap-4 xl:grid-cols-[minmax(0,1fr)_340px]">
          <div className="flex min-w-0 flex-col gap-4">
            <AgentHeader working={ai.working} onReset={() => setResetOpen(true)} />
            {revisionAssetId && (
              <AssetRevisionPanel
                key={`${revisionAssetId}:${location.key}`}
                assetId={revisionAssetId}
                initialNavState={revisionNavState}
                busy={ai.working}
                runningRevision={ai.activeWorkflow === 'asset_revision'}
                onRunRevision={handleRunRevision}
                onClose={handleCloseRevisionPanel}
              />
            )}
            {ai.activeWorkflow && (
              <div
                role="status"
                className="rounded-xl border-2 border-slate-900 bg-[#FFF7CC] px-4 py-3 text-xs font-medium text-slate-800 shadow-[3px_3px_0px_#0f172a]"
              >
                <p className="font-bold text-slate-950">
                  {WORKFLOW_BUSY_LABEL[ai.activeWorkflow]} sedang berjalan…
                </p>
                <p className="mt-0.5 leading-relaxed text-slate-600">
                  Proses AI dapat memakan waktu beberapa menit. Jangan menutup tab,
                  memuat ulang halaman, atau berpindah menu sebelum selesai.
                </p>
              </div>
            )}
            <ChatPanel
              messages={session.messages}
              typing={session.typing}
              steps={session.steps}
              onSend={ai.send}
              onRetry={ai.retryStep}
              retryingStepId={ai.retryingStepId}
              logs={ai.logs}
              loadingLogs={ai.loadingLogs}
              logsError={ai.logsError}
              onRefreshLogs={handleRefreshLogs}
              activeWorkflow={ai.activeWorkflow}
              onRunWorkflow={ai.requestWorkflow}
              pendingWorkflow={ai.pendingWorkflow}
              onConfirmWorkflow={(note) => void handleConfirmWorkflow(note)}
              onCancelWorkflow={ai.cancelWorkflow}
              loadingWorkflowState={ai.loadingLogs && !summary}
              profileReady={ai.profileReady}
              profileBlockReason={ai.profileBlockReason}
              hasAnalysis={Boolean(summary?.latestAnalysisId)}
              hasSelectedOpportunity={Boolean(summary?.selectedOpportunityId)}
              hasActivePlan={Boolean(summary?.latestBusinessPlanId)}
              hasAnyBusinessPlan={Boolean(summary?.hasAnyBusinessPlan)}
              assetsForActivePlanCount={summary?.assetsForActivePlanCount ?? 0}
              totalAssetsCount={summary?.assetsCount ?? 0}
            />
          </div>

          <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-1">
            <ContextCard
              name={name}
              meta={meta}
              skills={skillNames}
              done={ai.doneTasks}
              total={session.tasks.length}
              currentTask={ai.currentTask}
              activeOpportunity={summary?.selectedOpportunityTitle ?? null}
              activePlan={summary?.latestBusinessPlanTitle ?? null}
            />
            <TaskList tasks={session.tasks} onToggle={handleToggleTask} />
            <div className="md:col-span-2 xl:col-span-1">
              <OutputCard
                report={
                  analysis
                    ? { title: 'Laporan Analisis Skill', summary: `${analysis.strength} ${analysis.overlap}` }
                    : null
                }
              />
            </div>
          </div>
        </div>
      )}
      <ApprovalModal
        open={resetOpen}
        tone="danger"
        title="Bersihkan riwayat chat lokal?"
        description="Hanya percakapan lokal di browser yang direset dan status terbaru akan dimuat ulang dari server. Data analisis, peluang, rencana, aset, dan log di database tetap aman."
        confirmLabel="Bersihkan chat"
        onConfirm={() => {
          ai.reset();
          setResetOpen(false);
          enqueueToast('success', 'Percakapan berhasil dimulai ulang.');
        }}
        onClose={() => setResetOpen(false)}
      />
      {toastQueue[0] && (
        <Toast
          key={toastQueue[0].id}
          tone={toastQueue[0].tone}
          message={toastQueue[0].message}
          onClose={closeToast}
        />
      )}
    </DashboardLayout>
  );
}