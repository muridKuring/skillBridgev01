import { useEffect, useRef } from 'react';
import { QUICK_PROMPTS } from '../../data/agentData';
import type { ActivityLogRecord, ChatMessage, ExecutionStep, WorkflowKind } from '../../types/agent';
import { cn } from '../../utils/cn';
import Button from '../ui/Button';
import { CARD, riseStyle } from '../ui/Styles';
import ChatBubble from './ChatBubble';
import ChatInput from './ChatInput';
import ExecutionProgress from './ExecutionProgress';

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
  onRunWorkflow?: (kind: WorkflowKind) => void;
  hasSkills?: boolean;
  selectedOpportunityTitle?: string | null;
  activePlanTitle?: string | null;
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
  hasSkills = false,
  selectedOpportunityTitle = null,
  activePlanTitle = null,
}: ChatPanelProps) {
  const listRef = useRef<HTMLDivElement>(null);

  // Gulirkan daftar pesan (bukan halaman) ke pesan terbaru
  useEffect(() => {
    const el = listRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [messages.length, typing]);

  return (
    <section
      className={cn(CARD, 'sb-rise flex flex-col gap-4 p-4 sm:p-5')}
      style={riseStyle(1)}
      aria-label="Percakapan dengan agen"
    >
      {onRunWorkflow && (
        <div className="flex flex-wrap items-center gap-2 rounded-xl border-2 border-slate-900 bg-[#FAF6EE] p-3">
          <span className="mr-1 text-[11px] font-extrabold uppercase tracking-wider text-slate-700">
            Alur Kerja:
          </span>
          <Button
            size="sm"
            variant="primary"
            loading={activeWorkflow === 'skill_opportunity'}
            disabled={typing || !hasSkills}
            onClick={() => onRunWorkflow('skill_opportunity')}
          >
            1. Analisis &amp; Riset
          </Button>
          <Button
            size="sm"
            loading={activeWorkflow === 'business_plan'}
            disabled={typing || !selectedOpportunityTitle}
            onClick={() => onRunWorkflow('business_plan')}
          >
            2. Rencana Bisnis
          </Button>
          <Button
            size="sm"
            loading={activeWorkflow === 'asset_generation'}
            disabled={typing || !activePlanTitle}
            onClick={() => onRunWorkflow('asset_generation')}
          >
            3. Buat Draf Aset
          </Button>
        </div>
      )}

      <div
        ref={listRef}
        role="log"
        aria-live="polite"
        className="flex max-h-72 flex-col gap-3 overflow-y-auto pr-1 sm:max-h-80"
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
    </section>
  );
}