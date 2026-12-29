import { useEffect, useRef } from 'react';
import { Link } from 'react-router-dom';
import { QUICK_PROMPTS } from '../../data/agentData';
import { paths } from '../../routes/paths';
import type {
  ActivityLogRecord,
  ChatMessage,
  ExecutionStep,
  RerunWorkflowKind,
  WorkflowConfirmation,
  WorkflowKind,
} from '../../types/agent';
import { cn } from '../../utils/cn';
import { Icon } from '../ui/Icons';
import { CARD, riseStyle } from '../ui/Styles';
import ChatBubble from './ChatBubble';
import ChatInput from './ChatInput';
import ExecutionProgress from './ExecutionProgress';
import WorkflowRerunModal from './WorkflowRerunModal';

interface ChatPanelProps {
  messages: ChatMessage[];
  typing: boolean;
  steps: ExecutionStep[];
  onSend: (text: string) => void;
  onRetry: (id: string) => void;
  retryingStepId?: string | null;
  logs?: ActivityLogRecord[];
  loadingLogs?: boolean;
  logsError?: string | null;
  onRefreshLogs?: () => void;
  activeWorkflow?: WorkflowKind | null;
  onRunWorkflow?: (
    kind: RerunWorkflowKind,
    note?: string,
    retryId?: string,
    rerun?: boolean,
  ) => void;
  pendingWorkflow?: WorkflowConfirmation | null;
  onConfirmWorkflow?: (note?: string) => void;
  onCancelWorkflow?: () => void;
  loadingWorkflowState?: boolean;
  profileReady?: boolean;
  profileBlockReason?: string | null;
  hasAnalysis?: boolean;
  hasSelectedOpportunity?: boolean;
  hasActivePlan?: boolean;
  hasAnyBusinessPlan?: boolean;
  assetsForActivePlanCount?: number;
  totalAssetsCount?: number;
}

interface WorkflowCardMeta {
  kind: RerunWorkflowKind;
  idleLabel: string;
  rerunLabel: string;
  runningLabel: string;
  canRun: boolean;
  completed: boolean;
  isNext: boolean;
  reason: string;
  linkTo?: string;
  linkLabel?: string;
}

export default function ChatPanel({
  messages,
  typing,
  steps,
  onSend,
  onRetry,
  retryingStepId = null,
  logs = [],
  loadingLogs = false,
  logsError = null,
  onRefreshLogs,
  activeWorkflow = null,
  onRunWorkflow,
  pendingWorkflow = null,
  onConfirmWorkflow,
  onCancelWorkflow,
  loadingWorkflowState = false,
  profileReady = false,
  profileBlockReason = null,
  hasAnalysis = false,
  hasSelectedOpportunity = false,
  hasActivePlan = false,
  hasAnyBusinessPlan = false,
  assetsForActivePlanCount = 0,
  totalAssetsCount = 0,
}: ChatPanelProps) {
  const listRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = listRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [messages.length, typing]);

  const step1Done = hasAnalysis;
  const step2CanRun = step1Done && hasSelectedOpportunity;
  const step2Done = hasActivePlan;
  const step3CanRun = hasActivePlan;
  const step3Done = assetsForActivePlanCount > 0;

  const workflows: WorkflowCardMeta[] = [
    {
      kind: 'skill_opportunity',
      idleLabel: '1. Analisis & Riset',
      rerunLabel: '1. Jalankan Ulang Analisis',
      runningLabel: 'Menganalisis…',
      canRun: !loadingWorkflowState && profileReady,
      completed: step1Done,
      isNext: profileReady && !step1Done,
      reason: loadingWorkflowState
        ? 'Memeriksa status…'
        : !profileReady
          ? (profileBlockReason ?? 'Lengkapi & simpan Profil Skill dulu.')
          : step1Done
            ? 'Selesai. Klik untuk analisis ulang.'
            : 'Siap dijalankan dari Profil Skill-mu.',
      linkTo: !profileReady
        ? paths.skillProfile
        : step1Done
          ? paths.opportunities
          : undefined,
      linkLabel: !profileReady
        ? 'Lengkapi Profil Skill →'
        : step1Done
          ? 'Lihat Peluang →'
          : undefined,
    },
    {
      kind: 'business_plan',
      idleLabel: '2. Rencana Bisnis',
      rerunLabel: '2. Susun Ulang Rencana',
      runningLabel: 'Menyusun Rencana…',
      canRun: !loadingWorkflowState && step2CanRun,
      completed: step2Done,
      isNext: step2CanRun && !step2Done,
      reason: loadingWorkflowState
        ? 'Memeriksa status…'
        : !step1Done
          ? 'Selesaikan langkah 1 dulu.'
          : !hasSelectedOpportunity
            ? 'Pilih 1 peluang dulu di halaman Peluang.'
            : step2Done
              ? 'Selesai. Klik untuk menyusun ulang.'
              : 'Siap dijalankan untuk peluang terpilih.',
      linkTo:
        step1Done && !hasSelectedOpportunity
          ? paths.opportunities
          : step2Done
            ? paths.businessPlan
            : undefined,
      linkLabel:
        step1Done && !hasSelectedOpportunity
          ? 'Buka Peluang →'
          : step2Done
            ? 'Lihat Rencana Bisnis →'
            : undefined,
    },
    {
      kind: 'asset_generation',
      idleLabel: '3. Buat Draf Aset',
      rerunLabel: '3. Buat Ulang Draf Aset',
      runningLabel: 'Membuat Aset…',
      canRun: !loadingWorkflowState && step3CanRun,
      completed: step3Done,
      isNext: step3CanRun && !step3Done,
      reason: loadingWorkflowState
        ? 'Memeriksa status…'
        : !step3CanRun
          ? hasAnyBusinessPlan
            ? 'Buat rencana bisnis untuk peluang terpilih dulu.'
            : 'Jalankan langkah 2 (Rencana Bisnis) dulu.'
          : step3Done
            ? 'Draf siap. Klik untuk membuat ulang.'
            : totalAssetsCount > 0
              ? 'Aset lama beda rencana. Siap buat baru.'
              : 'Siap membuat 3 draf aset bisnis.',
      linkTo: step3Done ? paths.assetPreview : undefined,
      linkLabel: step3Done ? 'Pratinjau Aset →' : undefined,
    },
  ];

  const handleWorkflowClick = (item: WorkflowCardMeta) => {
    if (!onRunWorkflow || typing || !item.canRun) return;
    onRunWorkflow(item.kind, undefined, undefined, item.completed);
  };

  return (
    <section
      className={cn(CARD, 'sb-rise flex flex-col gap-4 p-4 sm:p-5')}
      style={riseStyle(1)}
      aria-label="Percakapan dengan agen"
    >
      {onRunWorkflow && (
        <div className="space-y-3 rounded-xl border-2 border-slate-900 bg-[#FAF6EE] p-3 shadow-[2px_2px_0px_#0f172a] sm:p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-sm font-extrabold tracking-tight text-slate-950">
              Alur Kerja Agen
            </h3>
            <span className="rounded-full border-2 border-slate-900 bg-white px-2.5 py-1 text-[11px] font-bold text-slate-700">
              Status diperbarui otomatis
            </span>
          </div>

          <div className="grid gap-2.5 sm:grid-cols-3">
            {workflows.map((item) => {
              const isRunning = activeWorkflow === item.kind;
              const disabled = typing || !item.canRun;
              const reasonId = `wf-reason-${item.kind}`;
              const label = isRunning
                ? item.runningLabel
                : item.completed
                  ? item.rerunLabel
                  : item.idleLabel;

              const buttonTone = isRunning
                ? 'bg-[#0A84FF] text-slate-950'
                : !item.canRun
                  ? 'bg-[#FAF6EE] text-slate-500 shadow-none'
                  : item.completed
                    ? 'bg-[#FFD600] text-slate-950'
                    : item.isNext
                      ? 'bg-[#FFF7CC] text-slate-950'
                      : 'bg-white text-slate-950';

              return (
                <div
                  key={item.kind}
                  className="flex flex-col rounded-lg border-2 border-slate-900 bg-white p-2.5 shadow-[2px_2px_0px_#0f172a]"
                >
                  <button
                    type="button"
                    disabled={disabled}
                    aria-describedby={reasonId}
                    onClick={() => handleWorkflowClick(item)}
                    className={cn(
                      'inline-flex w-full items-center justify-center gap-1.5 rounded-lg border-2 border-slate-900 px-2.5 py-2.5 text-xs font-extrabold shadow-[2px_2px_0px_#0f172a] transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0A84FF] focus-visible:ring-offset-2',
                      disabled
                        ? 'cursor-not-allowed disabled:shadow-none'
                        : 'cursor-pointer hover:-translate-y-0.5 hover:shadow-[3px_3px_0px_#0f172a] active:translate-y-0 active:shadow-none',
                      buttonTone,
                    )}
                  >
                    {isRunning ? (
                      <span
                        aria-hidden="true"
                        className="inline-block h-3.5 w-3.5 animate-spin rounded-full border-2 border-white/40 border-t-white"
                      />
                    ) : !item.canRun ? (
                      <Icon name="lock" className="h-3.5 w-3.5 shrink-0" />
                    ) : item.completed ? (
                      <Icon name="check" className="h-3.5 w-3.5 shrink-0" />
                    ) : (
                      <Icon name="sparkle" className="h-3.5 w-3.5 shrink-0" />
                    )}
                    <span className="truncate">{label}</span>
                  </button>

                  <p
                    id={reasonId}
                    className="mt-2 text-xs leading-relaxed text-slate-700"
                  >
                    {item.reason}
                  </p>

                  {item.linkTo && item.linkLabel && (
                    <Link
                      to={item.linkTo}
                      className="mt-1.5 inline-flex text-xs font-bold text-[#0A5EC2] underline underline-offset-2 hover:text-slate-950"
                    >
                      {item.linkLabel}
                    </Link>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}

      <div
        ref={listRef}
        role="log"
        aria-live="polite"
        aria-label="Riwayat percakapan"
        className="flex min-h-40 max-h-72 flex-col gap-3 overflow-y-auto rounded-xl border-2 border-slate-900 bg-[#FAF6EE] p-3 shadow-[2px_2px_0px_#0f172a] sm:min-h-48 sm:max-h-80 sm:p-4"
      >
        {messages.map((m) => (
          <ChatBubble key={m.id} role={m.role} text={m.text} />
        ))}
        {typing && <ChatBubble role="agent" typing />}
      </div>

      <ExecutionProgress
        steps={steps}
        onRetry={onRetry}
        retryingStepId={retryingStepId}
        busy={typing}
        logs={logs}
        loadingLogs={loadingLogs}
        logsError={logsError}
        onRefreshLogs={onRefreshLogs}
      />
      <ChatInput disabled={typing} prompts={QUICK_PROMPTS} onSend={onSend} />

      {pendingWorkflow && onConfirmWorkflow && onCancelWorkflow && (
        <WorkflowRerunModal
          key={`${pendingWorkflow.kind}:${pendingWorkflow.rerun}`}
          kind={pendingWorkflow.kind}
          rerun={pendingWorkflow.rerun}
          initialNote={pendingWorkflow.note}
          busy={activeWorkflow !== null}
          onClose={onCancelWorkflow}
          onConfirm={(note) => {
            onConfirmWorkflow(note);
          }}
        />
      )}
    </section>
  );
}