import { useEffect, useState, useSyncExternalStore } from 'react';
import { useAuth } from '../context/useAuth';
import { agentService } from '../services/agentService';
import { skillService } from '../services/skillService';
import type { SkillAnalysis, SkillProfile } from '../types/skill';

/** Seluruh data halaman AI Workspace: sesi agen + profil skill sebagai konteks. */
export function useAgentExecution() {
  const { user } = useAuth();
  const userId = user?.id ?? 'guest';
  const isDemo = !!user?.isDemo;

  const session = useSyncExternalStore(agentService.subscribe, () => agentService.getSession(userId, isDemo));

  const [context, setContext] = useState<{ profile: SkillProfile; analysis: SkillAnalysis | null } | null>(null);
  useEffect(() => {
    let alive = true;
    skillService.load(userId, isDemo).then((r) => {
      if (alive) setContext(r);
    });
    return () => {
      alive = false;
    };
  }, [userId, isDemo]);

  const { steps, tasks } = session;
  const running = steps.find((s) => s.status === 'running');
  const waiting = steps.find((s) => s.status === 'waiting');
  const doneSteps = steps.filter((s) => s.status === 'completed').length;

  const currentTask = running
    ? running.title
    : waiting
      ? `Menunggu approval: ${waiting.title.toLowerCase()}`
      : doneSteps === steps.length
        ? 'Semua langkah selesai'
        : 'Menunggu instruksi';

  return {
    session,
    context,
    working: !!running || session.typing,
    doneTasks: tasks.filter((t) => t.done).length,
    doneSteps,
    currentTask,
    send: (text: string) => agentService.send(userId, text),
    retryStep: (id: string) => agentService.retryStep(userId, id),
    toggleTask: (id: string) => agentService.toggleTask(userId, id),
    reset: () => agentService.reset(userId, isDemo),
  };
}