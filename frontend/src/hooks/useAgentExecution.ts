import { useCallback, useEffect, useMemo, useState } from 'react';
import { useAuth } from '../context/useAuth';
import {
  agentService,
  buildStepsFromBackend,
  buildTasksFromSummary,
  getErrorMessage,
  summarizeWorkflowResult,
} from '../services/agentService';
import { skillService } from '../services/skillService';
import type {
  ActivityLogRecord,
  AgentSession,
  AgentWorkflowSummary,
  ChatMessage,
  WorkflowKind,
} from '../types/agent';
import type { SkillAnalysis, SkillProfile } from '../types/skill';

let messageCounter = 0;
const nextMessageId = () => `msg-${Date.now()}-${messageCounter++}`;

const WORKFLOW_START_LABEL: Record<WorkflowKind, string> = {
  skill_opportunity: 'Menjalankan Analisis Skill & Riset Peluang ke backend…',
  business_plan: 'Menyusun Rencana Bisnis & Paket Harga ke backend…',
  asset_generation: 'Membuat Draf Aset Bisnis ke backend (berhenti di gerbang approval)…',
};

interface ContextState {
  userId: string;
  data: { profile: SkillProfile; analysis: SkillAnalysis | null } | null;
  error: boolean;
}

interface TelemetryState {
  userId: string;
  summary: AgentWorkflowSummary | null;
  logs: ActivityLogRecord[];
  loaded: boolean;
  error: string | null;
}

/** Seluruh data halaman AI Workspace: konteks skill, 3 workflow nyata, dan log aktivitas backend. */
export function useAgentExecution() {
  const { user } = useAuth();
  const userId = user?.id ?? 'guest';
  const isDemo = !!user?.isDemo;

  const [contextAttempt, setContextAttempt] = useState(0);
  const [logsAttempt, setLogsAttempt] = useState(0);
  const [activeWorkflow, setActiveWorkflow] = useState<WorkflowKind | null>(null);
  const [retryingStepId, setRetryingStepId] = useState<string | null>(null);

  const [contextState, setContextState] = useState<ContextState>({
    userId,
    data: null,
    error: false,
  });

  const [telemetryState, setTelemetryState] = useState<TelemetryState>({
    userId,
    summary: null,
    logs: [],
    loaded: false,
    error: null,
  });

  const [chatState, setChatState] = useState<{ userId: string; messages: ChatMessage[] }>(() => ({
    userId,
    messages: agentService.readChat(userId),
  }));

  const [overrideState, setOverrideState] = useState<{ userId: string; map: Record<string, boolean> }>({
    userId,
    map: {},
  });

  const context = contextState.userId === userId ? contextState.data : null;
  const contextError = contextState.userId === userId ? contextState.error : false;
  const hasSkills = (context?.profile.skills.length ?? 0) > 0;

  const summary = telemetryState.userId === userId ? telemetryState.summary : null;
  const logs = useMemo(
    () => (telemetryState.userId === userId ? telemetryState.logs : []),
    [telemetryState, userId],
  );
  const logsLoaded = telemetryState.userId === userId ? telemetryState.loaded : false;
  const logsError = telemetryState.userId === userId ? telemetryState.error : null;

  const messages = useMemo(
    () => (chatState.userId === userId ? chatState.messages : agentService.readChat(userId)),
    [chatState, userId],
  );

  const taskOverrides = useMemo(
    () => (overrideState.userId === userId ? overrideState.map : {}),
    [overrideState, userId],
  );

  // Muat profil skill + analisis terbaru
  useEffect(() => {
    let alive = true;
    skillService
      .load(userId, isDemo)
      .then((data) => {
        if (alive) {
          setContextState({ userId, data, error: false });
        }
      })
      .catch(() => {
        if (alive) {
          setContextState({ userId, data: null, error: true });
        }
      });
    return () => {
      alive = false;
    };
  }, [userId, isDemo, contextAttempt]);

  // Muat status workflow nyata (saved-projects) & log aktivitas backend
  useEffect(() => {
    let alive = true;
    Promise.all([
      agentService.fetchSnapshot(hasSkills),
      agentService.fetchActivityLogs({ limit: 30 }),
    ])
      .then(([nextSummary, nextLogs]) => {
        if (alive) {
          setTelemetryState({
            userId,
            summary: nextSummary,
            logs: nextLogs,
            loaded: true,
            error: null,
          });
        }
      })
      .catch((err) => {
        if (alive) {
          setTelemetryState((prev) => ({
            userId,
            summary: prev.userId === userId ? prev.summary : null,
            logs: prev.userId === userId ? prev.logs : [],
            loaded: true,
            error: getErrorMessage(err),
          }));
        }
      });
    return () => {
      alive = false;
    };
  }, [userId, hasSkills, logsAttempt]);

  const appendMessages = useCallback(
    (incoming: ChatMessage[]) => {
      setChatState((prev) => {
        const base = prev.userId === userId ? prev.messages : agentService.readChat(userId);
        const next = [...base, ...incoming];
        agentService.saveChat(userId, next);
        return { userId, messages: next };
      });
    },
    [userId],
  );

  const refreshTelemetry = useCallback(
    async (skillsReady = hasSkills) => {
      try {
        const [nextSummary, nextLogs] = await Promise.all([
          agentService.fetchSnapshot(skillsReady),
          agentService.fetchActivityLogs({ limit: 30 }),
        ]);
        setTelemetryState({
          userId,
          summary: nextSummary,
          logs: nextLogs,
          loaded: true,
          error: null,
        });
        return { summary: nextSummary, logs: nextLogs };
      } catch (err) {
        setTelemetryState((prev) => ({
          userId,
          summary: prev.userId === userId ? prev.summary : null,
          logs: prev.userId === userId ? prev.logs : [],
          loaded: true,
          error: getErrorMessage(err),
        }));
        return null;
      }
    },
    [userId, hasSkills],
  );

  const reloadContext = useCallback(() => {
    setContextState({ userId, data: null, error: false });
    setContextAttempt((current) => current + 1);
  }, [userId]);

  const refreshLogs = useCallback(() => {
    setTelemetryState((prev) => ({
      userId,
      summary: prev.userId === userId ? prev.summary : null,
      logs: prev.userId === userId ? prev.logs : [],
      loaded: false,
      error: null,
    }));
    setLogsAttempt((current) => current + 1);
  }, [userId]);

  const steps = useMemo(() => buildStepsFromBackend(summary, logs), [summary, logs]);

  const tasks = useMemo(() => {
    const base = buildTasksFromSummary(summary);
    return base.map((task) =>
      Object.prototype.hasOwnProperty.call(taskOverrides, task.id)
        ? { ...task, done: taskOverrides[task.id] }
        : task,
    );
  }, [summary, taskOverrides]);

  const session: AgentSession = useMemo(
    () => ({
      messages,
      steps,
      tasks,
      typing: activeWorkflow !== null,
      activeWorkflow,
      logsLoaded,
    }),
    [messages, steps, tasks, activeWorkflow, logsLoaded],
  );

  const runWorkflow = useCallback(
    async (kind: WorkflowKind, note?: string, retryId?: string) => {
      if (activeWorkflow !== null) return;

      if (kind === 'skill_opportunity' && !hasSkills) {
        appendMessages([
          {
            id: nextMessageId(),
            role: 'agent',
            text: 'Profil skill kamu masih kosong. Isi dulu minimal satu skill di halaman Profil Skill sebelum menjalankan Analisis & Riset Peluang.',
          },
        ]);
        return;
      }

      if (kind === 'business_plan' && !summary?.selectedOpportunityId) {
        appendMessages([
          {
            id: nextMessageId(),
            role: 'agent',
            text: 'Belum ada peluang yang dipilih. Buka halaman Peluang & Riset Pasar dan pilih 1 peluang terlebih dahulu sebelum menyusun Rencana Bisnis.',
          },
        ]);
        return;
      }

      if (kind === 'asset_generation' && !summary?.latestBusinessPlanId) {
        appendMessages([
          {
            id: nextMessageId(),
            role: 'agent',
            text: 'Rencana bisnis aktif belum tersedia. Jalankan dulu langkah "2. Rencana Bisnis" sebelum membuat Draf Aset.',
          },
        ]);
        return;
      }

      setActiveWorkflow(kind);
      setRetryingStepId(retryId ?? null);
      appendMessages([{ id: nextMessageId(), role: 'agent', text: WORKFLOW_START_LABEL[kind] }]);

      try {
        let result: unknown;
        if (kind === 'skill_opportunity') {
          result = await agentService.runSkillOpportunity(note);
        } else if (kind === 'business_plan') {
          result = await agentService.runBusinessPlan({
            opportunityId: summary?.selectedOpportunityId ?? undefined,
            customNotes: note,
          });
        } else {
          result = await agentService.runAssetGeneration({
            businessPlanId: summary?.latestBusinessPlanId ?? undefined,
            customNotes: note,
          });
        }

        appendMessages([
          { id: nextMessageId(), role: 'agent', text: summarizeWorkflowResult(kind, result) },
        ]);

        // Segarkan konteks skill + snapshot DB + log aktivitas setelah workflow selesai
        const updatedContext = await skillService.load(userId, isDemo).catch(() => null);
        if (updatedContext) {
          setContextState({ userId, data: updatedContext, error: false });
        }
        await refreshTelemetry((updatedContext?.profile.skills.length ?? 0) > 0 || hasSkills);
      } catch (err) {
        appendMessages([
          {
            id: nextMessageId(),
            role: 'agent',
            text: `Eksekusi gagal: ${getErrorMessage(err)}`,
          },
        ]);
        // Tetap segarkan log agar catatan error_detail dari backend tampil
        await refreshTelemetry(hasSkills);
      } finally {
        setActiveWorkflow(null);
        setRetryingStepId(null);
      }
    },
    [activeWorkflow, appendMessages, hasSkills, isDemo, refreshTelemetry, summary, userId],
  );

  const send = useCallback(
    (rawText: string) => {
      const text = rawText.trim();
      if (!text || activeWorkflow !== null) return;

      appendMessages([{ id: nextMessageId(), role: 'user', text }]);
      const lower = text.toLowerCase();

      if (/(approval|setuju|menunggu|persetujuan|log|riwayat|status|cek)/.test(lower)) {
        void refreshTelemetry(hasSkills).then((refreshed) => {
          if (!refreshed) {
            appendMessages([
              {
                id: nextMessageId(),
                role: 'agent',
                text: 'Gagal memuat status terbaru dari server. Coba tekan Segarkan di panel log.',
              },
            ]);
            return;
          }
          const s = refreshed.summary;
          const totalLogs = refreshed.logs.length;
          const latest = refreshed.logs[0];
          const latestInfo = latest
            ? ` Log terakhir: ${latest.tool_name} (${latest.status}).`
            : '';
          appendMessages([
            {
              id: nextMessageId(),
              role: 'agent',
              text: `Status saat ini: ${s.opportunitiesCount} peluang (${s.selectedOpportunityTitle ? `terpilih: ${s.selectedOpportunityTitle}` : 'belum ada yang dipilih'}), ${s.latestBusinessPlanId ? 'rencana bisnis aktif tersedia' : 'belum ada rencana bisnis'}, ${s.assetsCount} draf aset, ${s.pendingApprovalsCount} persetujuan menunggu di Pusat Persetujuan, dan ${totalLogs} entri log tercatat.${latestInfo}`,
            },
          ]);
        });
        return;
      }

      if (/(aset|portofolio|portfolio|proposal|pitch|draf|draft)/.test(lower)) {
        void runWorkflow('asset_generation', text);
        return;
      }

      if (/(rencana|plan|harga|paket|tarif|checklist|strategi)/.test(lower)) {
        void runWorkflow('business_plan', text);
        return;
      }

      if (/(analisis|riset|peluang|skill|ulang|retry|cari ide)/.test(lower)) {
        void runWorkflow('skill_opportunity', text);
        return;
      }

      appendMessages([
        {
          id: nextMessageId(),
          role: 'agent',
          text: 'Aku menjalankan 3 alur kerja nyata yang terhubung ke backend: "Analisis skill & riset peluang", "Susun rencana bisnis & harga", dan "Buat draf aset bisnis". Pilih salah satu tombol alur kerja di bawah atau tulis perintah sesuai tahapnya.',
        },
      ]);
    },
    [activeWorkflow, appendMessages, hasSkills, refreshTelemetry, runWorkflow],
  );

  const retryStep = useCallback(
    (stepId: string) => {
      if (activeWorkflow !== null) return;
      const target = steps.find((item) => item.id === stepId);
      if (!target || target.status !== 'failed') return;

      if (stepId === 's1' || stepId === 's2' || stepId === 's3') {
        void runWorkflow('skill_opportunity', undefined, stepId);
        return;
      }

      if (stepId === 's4') {
        const lowerTool = target.tool.toLowerCase();
        if (
          lowerTool.includes('business_plan') ||
          lowerTool.includes('service_package') ||
          !summary?.latestBusinessPlanId
        ) {
          void runWorkflow('business_plan', undefined, stepId);
        } else {
          void runWorkflow('asset_generation', undefined, stepId);
        }
        return;
      }

      appendMessages([
        {
          id: nextMessageId(),
          role: 'agent',
          text: 'Langkah publikasi dan pengiriman email dilindungi Gerbang Persetujuan. Silakan tinjau ulang melalui halaman Pusat Persetujuan.',
        },
      ]);
    },
    [activeWorkflow, appendMessages, runWorkflow, steps, summary?.latestBusinessPlanId],
  );

  const toggleTask = useCallback(
    (taskId: string) => {
      const current = tasks.find((t) => t.id === taskId);
      if (!current) return;
      setOverrideState((prev) => ({
        userId,
        map: {
          ...(prev.userId === userId ? prev.map : {}),
          [taskId]: !current.done,
        },
      }));
    },
    [tasks, userId],
  );

  const reset = useCallback(() => {
    agentService.clearChat(userId);
    setChatState({ userId, messages: agentService.readChat(userId) });
    setOverrideState({ userId, map: {} });
    setLogsAttempt((current) => current + 1);
  }, [userId]);

  const doneSteps = steps.filter((s) => s.status === 'completed').length;
  const doneTasks = tasks.filter((t) => t.done).length;
  const waiting = steps.find((s) => s.status === 'waiting');
  const failed = steps.find((s) => s.status === 'failed');

  const currentTask = activeWorkflow
    ? WORKFLOW_START_LABEL[activeWorkflow].replace('…', '')
    : waiting
      ? `Menunggu approval: ${waiting.title.toLowerCase()}`
      : failed
        ? `Perlu coba lagi: ${failed.title.toLowerCase()}`
        : doneSteps === steps.length
          ? 'Semua langkah selesai'
          : 'Menunggu instruksi';

  return {
    session,
    context,
    contextError,
    reloadContext,
    summary,
    logs,
    loadingLogs: !logsLoaded,
    logsError,
    refreshLogs,
    activeWorkflow,
    retryingStepId,
    working: activeWorkflow !== null,
    doneTasks,
    doneSteps,
    currentTask,
    pendingApprovalsCount: summary?.pendingApprovalsCount ?? 0,
    send,
    runWorkflow,
    retryStep,
    toggleTask,
    reset,
  };
}