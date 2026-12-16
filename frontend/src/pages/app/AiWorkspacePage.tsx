import AgentHeader from '../../components/ai-workspace/AgentHeader';
import ChatPanel from '../../components/ai-workspace/ChatPanel';
import ContextCard from '../../components/ai-workspace/ContextCard';
import OutputCard from '../../components/ai-workspace/OutputCard';
import TaskList from '../../components/ai-workspace/TaskList';
import DashboardLayout from '../../components/layout/DashboardLayout';
import { useAuth } from '../../context/useAuth';
import { PENDING_APPROVALS } from '../../data/dashboardData';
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

export default function AiWorkspacePage() {
  const { user } = useAuth();
  const ai = useAgentExecution();
  const { session, context } = ai;

  const name = user?.fullName ?? 'Pengguna';
  const profile = context?.profile;
  const analysis = context?.analysis;
  const meta = profile
    ? `${user?.educationStatus ?? 'Pelajar'} · ${profile.level} · ${profile.hoursPerWeek} jam/minggu`
    : '';

  return (
    <DashboardLayout
      title="AI Workspace"
      subtitle="Agen AI-mu, partner produktivitasmu."
      pendingApprovals={PENDING_APPROVALS}
    >
      {!context ? (
        <PageSkeleton />
      ) : (
        <div className="grid items-start gap-4 xl:grid-cols-[minmax(0,1fr)_340px]">
          <div className="flex min-w-0 flex-col gap-4">
            <AgentHeader working={ai.working} onReset={ai.reset} />
            <ChatPanel
              messages={session.messages}
              typing={session.typing}
              steps={session.steps}
              onSend={ai.send}
              onRetry={ai.retryStep}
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
            />
            <TaskList tasks={session.tasks} onToggle={ai.toggleTask} />
            <div className="md:col-span-2 xl:col-span-1">
              <OutputCard
                report={
                  analysis
                    ? { title: 'Skill Analysis Report', summary: `${analysis.strength} ${analysis.overlap}` }
                    : null
                }
              />
            </div>
          </div>
        </div>
      )}
    </DashboardLayout>
  );
}