import { useState } from 'react';
import AgentHeader from '../../components/ai-workspace/AgentHeader';
import ChatPanel from '../../components/ai-workspace/ChatPanel';
import ContextCard from '../../components/ai-workspace/ContextCard';
import OutputCard from '../../components/ai-workspace/OutputCard';
import TaskList from '../../components/ai-workspace/TaskList';
import DashboardLayout from '../../components/layout/DashboardLayout';
import ApprovalModal from '../../components/ui/ApprovalModal';
import Button from '../../components/ui/Button';
import EmptyState from '../../components/ui/EmptyState';
import { Icon } from '../../components/ui/Icons';
import { CARD } from '../../components/ui/Styles';
import { useAuth } from '../../context/useAuth';
import { useAgentExecution } from '../../hooks/useAgentExecution';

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
} as const;

export default function AiWorkspacePage() {
  const { user } = useAuth();
  const ai = useAgentExecution();
  const [resetOpen, setResetOpen] = useState(false);
  const { session, context, summary } = ai;

  const name = user?.fullName ?? 'Pengguna';
  const profile = context?.profile;
  const analysis = context?.analysis;
  const meta = profile
    ? `${user?.educationStatus ?? 'Pelajar'} · ${profile.level} · ${profile.hoursPerWeek} jam/minggu`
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
                <Button variant="primary" onClick={ai.reloadContext}>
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
            {ai.activeWorkflow && (
              <div
                role="status"
                className="rounded-xl border-2 border-slate-900 bg-[#FFF7CC] px-4 py-3 text-xs font-semibold text-slate-950 shadow-[3px_3px_0px_#0f172a]"
              >
                <p className="font-extrabold">
                  {WORKFLOW_BUSY_LABEL[ai.activeWorkflow]} sedang berjalan…
                </p>
                <p className="mt-0.5 text-slate-800">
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
              onRefreshLogs={ai.refreshLogs}
              activeWorkflow={ai.activeWorkflow}
              onRunWorkflow={(kind) => void ai.runWorkflow(kind)}
              hasSkills={(profile?.skills.length ?? 0) > 0}
              hasSelectedOpportunity={Boolean(summary?.selectedOpportunityId)}
              hasActivePlan={Boolean(summary?.latestBusinessPlanId)}
            />
          </div>

          <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-1">
            <ContextCard
              name={name}
              meta={meta}
              skills={profile?.skills ?? []}
              done={ai.doneTasks}
              total={session.tasks.length}
              currentTask={ai.currentTask}
              activeOpportunity={summary?.selectedOpportunityTitle ?? null}
              activePlan={summary?.latestBusinessPlanTitle ?? null}
            />
            <TaskList tasks={session.tasks} onToggle={ai.toggleTask} />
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
        }}
        onClose={() => setResetOpen(false)}
      />
    </DashboardLayout>
  );
}