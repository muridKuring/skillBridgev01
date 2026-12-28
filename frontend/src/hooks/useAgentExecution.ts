import { useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { ApprovalStateContext } from '../context/ApprovalStateContext';
import { 
  formatActivityLogStatus, 
  formatToolName,
} from '../constants/labels';
import { useAuth } from '../context/useAuth';
import {
  agentService,
  buildStepsFromBackend,
  buildTasksFromSummary,
  extractRevisedAsset,
  getErrorMessage,
  summarizeWorkflowResult,
} from '../services/agentService';
import {
  skillService,
  summarizeProfileBlockReason,
  type LoadedSkillWorkspace,
} from '../services/skillService';
import type {
  ActivityLogRecord,
  AgentSession,
  AgentWorkflowSummary,
  ChatMessage,
  RerunWorkflowKind,
  WorkflowConfirmation,
  WorkflowRunResult,
  WorkflowKind,
} from '../types/agent';
import type { BusinessAssetDTO } from '../types';
import { useLeaveGuard } from './useLeaveGuard';

export type RunAssetRevisionResult =
  | { ok: true; message: string; asset: BusinessAssetDTO | null }
  | { ok: false; message: string };

let messageCounter = 0;
const nextMessageId = () => `msg-${Date.now()}-${messageCounter++}`;

const WORKFLOW_START_LABEL: Record<WorkflowKind, string> = {
  skill_opportunity: 'Menjalankan Analisis Skill & Riset Peluang ke server…',
  business_plan: 'Menyusun Rencana Bisnis & Paket Harga ke server…',
  asset_generation:
    'Membuat Draf Aset Bisnis ke server (menunggu persetujuan sebelum eksekusi)…',
  asset_revision:
    'Merevisi aset bisnis dengan AI ke server (menyimpan draf versi baru)…',
};

const WORKFLOW_GUARD_LABEL: Record<WorkflowKind, string> = {
  skill_opportunity: 'Analisis Skill & Riset Peluang',
  business_plan: 'Penyusunan Rencana Bisnis',
  asset_generation: 'Pembuatan Draf Aset Bisnis',
  asset_revision: 'Revisi Aset Bisnis dengan AI',
};

const WORKFLOW_KEYWORD_REGEX =
  /(aset|portofolio|portfolio|proposal|pitch|draf|draft|rencana|plan|harga|paket|tarif|checklist|strategi|analisis|riset|peluang|skill|ulang|retry|cari ide)/;

interface ContextState {
  userId: string;
  data: LoadedSkillWorkspace | null;
  error: boolean;
}

interface TelemetryState {
  userId: string;
  summary: AgentWorkflowSummary | null;
  logs: ActivityLogRecord[];
  loaded: boolean;
  error: string | null;
}

/** Seluruh data halaman Ruang Kerja AI: konteks skill, 3 alur kerja nyata, dan log aktivitas server. */
export function useAgentExecution() {
  const approvalCtx = useContext(ApprovalStateContext);

  const { user } = useAuth();
  const userId = user?.id ?? 'guest';

  const isMountedRef = useRef(true);
  const activeUserIdRef = useRef(userId);

  useEffect(() => {
    isMountedRef.current = true;
    activeUserIdRef.current = userId;
    return () => {
      isMountedRef.current = false;
    };
  }, [userId]);

  const [contextAttempt, setContextAttempt] = useState(0);
  const [logsAttempt, setLogsAttempt] = useState(0);
  const [activeWorkflow, setActiveWorkflow] = useState<WorkflowKind | null>(null);
  const [retryingStepId, setRetryingStepId] = useState<string | null>(null);
  const [pendingWorkflow, setPendingWorkflow] =
    useState<WorkflowConfirmation | null>(null);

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

  const [chatState, setChatState] = useState<{
    userId: string;
    messages: ChatMessage[];
  }>(() => ({
    userId,
    messages: agentService.readChat(userId),
  }));

  const [overrideState, setOverrideState] = useState<{
    userId: string;
    map: Record<string, boolean>;
  }>({
    userId,
    map: {},
  });

  const context = contextState.userId === userId ? contextState.data : null;
  const contextError = contextState.userId === userId ? contextState.error : false;

  const profileBlockReason = useMemo(
    () =>
      context
        ? summarizeProfileBlockReason(context.profileRecord, context.draft)
        : 'Memuat data Profil Skill…',
    [context],
  );
  const profileReady = Boolean(context) && profileBlockReason === null;

  const summary = telemetryState.userId === userId ? telemetryState.summary : null;
  const logs = useMemo(
    () => (telemetryState.userId === userId ? telemetryState.logs : []),
    [telemetryState, userId],
  );
  const logsLoaded = telemetryState.userId === userId ? telemetryState.loaded : false;
  const logsError = telemetryState.userId === userId ? telemetryState.error : null;

  const messages = useMemo(
    () =>
      chatState.userId === userId ? chatState.messages : agentService.readChat(userId),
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
      .load()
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
  }, [userId, contextAttempt]);

  // Muat status nyata (saved-projects) & log aktivitas server sekali per akun/refresh
  useEffect(() => {
    let alive = true;
    Promise.all([
      agentService.fetchSnapshot(),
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
  }, [userId, logsAttempt]);

  const appendMessages = useCallback(
    (incoming: ChatMessage[]) => {
      if (!isMountedRef.current || activeUserIdRef.current !== userId) return;
      setChatState((prev) => {
        const base =
          prev.userId === userId ? prev.messages : agentService.readChat(userId);
        const next = [...base, ...incoming];
        agentService.saveChat(userId, next);
        return { userId, messages: next };
      });
    },
    [userId],
  );

  const refreshTelemetry = useCallback(async () => {
    try {
      const [nextSummary, nextLogs] = await Promise.all([
        agentService.fetchSnapshot(),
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
  }, [userId]);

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

  const steps = useMemo(
    () => buildStepsFromBackend(summary, logs, profileReady),
    [summary, logs, profileReady],
  );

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

  const executeWorkflow = useCallback(
    async (
      kind: RerunWorkflowKind,
      note?: string,
      retryId?: string,
    ): Promise<WorkflowRunResult> => {
      if (activeWorkflow !== null) {
        return { ok: false, message: 'Proses AI lain sedang berjalan.' };
      }

      if (kind === 'skill_opportunity' && !profileReady) {
        const message =
          profileBlockReason ??
          'Profil Skill belum lengkap. Lengkapi & simpan Profil Skill terlebih dahulu sebelum menjalankan Analisis & Riset Peluang.';
        appendMessages([
          {
            id: nextMessageId(),
            role: 'agent',
            text: message,
          },
        ]);
        return { ok: false, message };
      }

      if (kind === 'business_plan') {
        if (!summary?.latestAnalysisId) {
          const message =
            'Belum ada hasil analisis skill. Jalankan langkah "1. Analisis & Riset" terlebih dahulu sebelum menyusun Rencana Bisnis.';
          appendMessages([
            {
              id: nextMessageId(),
              role: 'agent',
              text: message,
            },
          ]);
          return { ok: false, message };
        }
        if (!summary.selectedOpportunityId) {
          const message =
            'Belum ada peluang yang dipilih. Buka halaman Peluang dan pilih 1 peluang terlebih dahulu sebelum menyusun Rencana Bisnis.';
          appendMessages([
            {
              id: nextMessageId(),
              role: 'agent',
              text: message,
            },
          ]);
          return { ok: false, message };
        }
      }

      if (kind === 'asset_generation' && !summary?.latestBusinessPlanId) {
        const message = summary?.hasAnyBusinessPlan
          ? 'Peluang yang sedang dipilih belum memiliki rencana bisnis aktif. Jalankan dulu langkah "2. Rencana Bisnis" untuk peluang tersebut.'
          : 'Rencana bisnis aktif belum tersedia. Jalankan dulu langkah "2. Rencana Bisnis" sebelum membuat Draf Aset.';
        appendMessages([
          {
            id: nextMessageId(),
            role: 'agent',
            text: message,
          },
        ]);
        return { ok: false, message };
      }

      setActiveWorkflow(kind);
      setRetryingStepId(retryId ?? null);
      appendMessages([
        { id: nextMessageId(), role: 'agent', text: WORKFLOW_START_LABEL[kind] },
      ]);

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

        if (!isMountedRef.current || activeUserIdRef.current !== userId) {
          return { ok: false, message: 'Halaman sudah ditinggalkan.' };
        }

        const message = summarizeWorkflowResult(kind, result);
        appendMessages([
          {
            id: nextMessageId(),
            role: 'agent',
            text: message,
          },
        ]);

        // Segarkan konteks skill + snapshot DB + log aktivitas setelah alur kerja selesai
        const updatedContext = await skillService.load().catch(() => null);
        if (!isMountedRef.current || activeUserIdRef.current !== userId) {
          return { ok: false, message: 'Halaman sudah ditinggalkan.' };
        }
        if (updatedContext) {
          setContextState({ userId, data: updatedContext, error: false });
        }
        await refreshTelemetry();
        return { ok: true, message };
      } catch (err) {
        const message = getErrorMessage(err);
        if (!isMountedRef.current || activeUserIdRef.current !== userId) {
          return { ok: false, message };
        }
        appendMessages([
          {
            id: nextMessageId(),
            role: 'agent',
            text: `Eksekusi gagal: ${message}`,
          },
        ]);
        await refreshTelemetry();
        return { ok: false, message };
      } finally {
        if (isMountedRef.current && activeUserIdRef.current === userId) {
          setActiveWorkflow(null);
          setRetryingStepId(null);
        }
      }
    },
    [
      activeWorkflow,
      appendMessages,
      profileBlockReason,
      profileReady,
      refreshTelemetry,
      summary,
      userId,
    ],
  );

  const requestWorkflow = useCallback(
    (
      kind: RerunWorkflowKind,
      note?: string,
      retryId?: string,
      rerun = false,
    ) => {
      if (activeWorkflow !== null || pendingWorkflow !== null) return;
      setPendingWorkflow({ kind, note, retryId, rerun });
    },
    [activeWorkflow, pendingWorkflow],
  );

  const confirmWorkflow = useCallback(
    async (note?: string): Promise<WorkflowRunResult> => {
      const pending = pendingWorkflow;
      if (!pending) {
        return { ok: false, message: 'Tidak ada alur kerja yang menunggu konfirmasi.' };
      }
      setPendingWorkflow(null);
      return executeWorkflow(
        pending.kind,
        note?.trim() || pending.note,
        pending.retryId,
      );
    },
    [executeWorkflow, pendingWorkflow],
  );

  const cancelWorkflow = useCallback(() => {
    if (pendingWorkflow?.note) {
      appendMessages([
        {
          id: nextMessageId(),
          role: 'agent',
          text: 'Oke, tidak jadi dijalankan. Belum ada perubahan yang dibuat.',
        },
      ]);
    }
    setPendingWorkflow(null);
  }, [appendMessages, pendingWorkflow]);

  const runAssetRevision = useCallback(
    async ({
      assetId,
      revisionNotes,
    }: {
      assetId: string;
      revisionNotes: string;
    }): Promise<RunAssetRevisionResult> => {
      if (activeWorkflow !== null) {
        return {
          ok: false,
          message:
            'Masih ada proses AI lain yang sedang berjalan. Tunggu hingga selesai sebelum merevisi aset.',
        };
      }

      const trimmedNotes = revisionNotes.trim();
      if (trimmedNotes.length < 5 || trimmedNotes.length > 1000) {
        return {
          ok: false,
          message: 'Catatan revisi wajib antara 5 hingga 1000 karakter.',
        };
      }

      setActiveWorkflow('asset_revision');
      setRetryingStepId(null);
      appendMessages([
        {
          id: nextMessageId(),
          role: 'agent',
          text: WORKFLOW_START_LABEL.asset_revision,
        },
      ]);

      try {
        const result = await agentService.runAssetRevision({
          assetId,
          revisionNotes: trimmedNotes,
        });

        const revisedAsset = extractRevisedAsset(result);
        const summaryText = summarizeWorkflowResult('asset_revision', result);

        if (isMountedRef.current && activeUserIdRef.current === userId) {
          appendMessages([
            { id: nextMessageId(), role: 'agent', text: summaryText },
          ]);

          const updatedContext = await skillService.load().catch(() => null);
          if (
            isMountedRef.current &&
            activeUserIdRef.current === userId &&
            updatedContext
          ) {
            setContextState({ userId, data: updatedContext, error: false });
          }
          await refreshTelemetry();
          approvalCtx?.reload();
        }

        return { ok: true, message: summaryText, asset: revisedAsset };
      } catch (err) {
        const msg = getErrorMessage(err);
        if (isMountedRef.current && activeUserIdRef.current === userId) {
          appendMessages([
            {
              id: nextMessageId(),
              role: 'agent',
              text: `Revisi aset gagal: ${msg}`,
            },
          ]);
          await refreshTelemetry();
        }
        return { ok: false, message: msg };
      } finally {
        if (isMountedRef.current && activeUserIdRef.current === userId) {
          setActiveWorkflow(null);
          setRetryingStepId(null);
        }
      }
    },
    [activeWorkflow, appendMessages, refreshTelemetry, approvalCtx, userId],
  );

  const send = useCallback(
    (rawText: string) => {
      const text = rawText.trim();
      if (!text || activeWorkflow !== null) return;

      appendMessages([{ id: nextMessageId(), role: 'user', text }]);
      const lower = text.toLowerCase();
      const isStatusQuery =
        /(approval|setuju|menunggu|persetujuan|\blog\b|riwayat|status)/.test(lower) ||
        (/^cek\b/.test(lower) && !WORKFLOW_KEYWORD_REGEX.test(lower));

      if (isStatusQuery) {
        void refreshTelemetry().then((refreshed) => {
          if (!refreshed) {
            appendMessages([
              {
                id: nextMessageId(),
                role: 'agent',
                text: 'Gagal memuat status terbaru dari server. Coba tekan Segarkan log.',
              },
            ]);
            return;
          }
          const s = refreshed.summary;
          const totalLogs = refreshed.logs.length;
          const latest = refreshed.logs[0];
          const latestInfo = latest
            ? ` Log terakhir: ${formatToolName(latest.tool_name)} (${formatActivityLogStatus(latest.status)}).`
            : '';
          const completedExternal = [
            s.exportAction.state === 'succeeded' ? 'ekspor berkas' : null,
            s.publishAction.state === 'succeeded' ? 'publikasi portofolio' : null,
            s.emailAction.state === 'succeeded' ? 'kirim email' : null,
          ].filter(Boolean);
          const externalInfo =
            completedExternal.length > 0
              ? ` Aksi eksternal selesai: ${completedExternal.join(', ')}.`
              : '';
          const readyInfo =
            s.readyToExecuteCount > 0
              ? ` ${s.readyToExecuteCount} pengajuan sudah disetujui dan siap dieksekusi.`
              : '';
          appendMessages([
            {
              id: nextMessageId(),
              role: 'agent',
              text: `Status saat ini: ${s.opportunitiesCount} peluang (${s.selectedOpportunityTitle ? `terpilih: ${s.selectedOpportunityTitle}` : 'belum ada yang dipilih'}), ${s.latestBusinessPlanTitle ? `rencana aktif "${s.latestBusinessPlanTitle}"` : 'belum ada rencana bisnis'}, ${s.assetsCount} draf aset, ${s.pendingApprovalsCount} pengajuan menunggu keputusan di halaman Persetujuan,${readyInfo} dan ${totalLogs} entri log tercatat.${externalInfo}${latestInfo}`,
            },
          ]);
        });
        return;
      }

      if (/(aset|portofolio|portfolio|proposal|pitch|draf|draft)/.test(lower)) {
        requestWorkflow(
          'asset_generation',
          text,
          undefined,
          Boolean(summary?.assetsForActivePlanCount),
        );
        return;
      }

      if (/(rencana|plan|harga|paket|tarif|checklist|strategi)/.test(lower)) {
        requestWorkflow(
          'business_plan',
          text,
          undefined,
          Boolean(summary?.latestBusinessPlanId),
        );
        return;
      }

      if (/(analisis|riset|peluang|skill|ulang|retry|cari ide)/.test(lower)) {
        requestWorkflow(
          'skill_opportunity',
          text,
          undefined,
          Boolean(summary?.latestAnalysisId),
        );
        return;
      }

      appendMessages([
        {
          id: nextMessageId(),
          role: 'agent',
          text: 'Aku menjalankan 3 alur kerja nyata yang terhubung ke server: "Analisis skill & riset peluang", "Susun rencana bisnis & harga", dan "Buat draf aset bisnis". Pilih salah satu tombol alur kerja di atas atau tulis perintah sesuai tahapnya.',
        },
      ]);
    },
    [activeWorkflow, appendMessages, refreshTelemetry, requestWorkflow, summary],
  );

  const retryStep = useCallback(
    (stepId: string) => {
      if (activeWorkflow !== null) return;
      const target = steps.find((item) => item.id === stepId);
      if (!target || target.status !== 'failed') return;

      if (stepId === 's1' || stepId === 's2' || stepId === 's3') {
        requestWorkflow('skill_opportunity', undefined, stepId, true);
        return;
      }

      if (stepId === 's4') {
        requestWorkflow('business_plan', undefined, stepId, true);
        return;
      }

      if (stepId === 's5') {
        requestWorkflow('asset_generation', undefined, stepId, true);
        return;
      }

      appendMessages([
        {
          id: nextMessageId(),
          role: 'agent',
          text: 'Langkah ekspor berkas, publikasi portofolio, dan pengiriman email dilindungi halaman Persetujuan. Silakan tinjau atau jalankan ulang dari sana.',
        },
      ]);
    },
    [activeWorkflow, appendMessages, requestWorkflow, steps],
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
      ? `${waiting.label}: ${waiting.title.toLowerCase()}`
      : failed
        ? `${failed.label}: ${failed.title.toLowerCase()}`
        : doneSteps === steps.length
          ? 'Semua langkah selesai'
          : 'Menunggu instruksi';

  useLeaveGuard(activeWorkflow !== null, {
    id: 'ai-workflow',
    title: 'Proses AI masih berjalan',
    description: activeWorkflow
      ? `${WORKFLOW_GUARD_LABEL[activeWorkflow]} sedang diproses oleh server dan dapat memakan waktu beberapa menit.`
      : 'Proses AI sedang berjalan di server.',
    warning:
      'Berpindah halaman sekarang akan menghentikan tampilan progres lokal. Kamu bisa memeriksa hasilnya nanti di Log Aktivitas.',
  });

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
    profileReady,
    profileBlockReason,
    doneTasks,
    doneSteps,
    currentTask,
    pendingApprovalsCount: summary?.pendingApprovalsCount ?? 0,
    send,
    requestWorkflow,
    pendingWorkflow,
    confirmWorkflow,
    cancelWorkflow,
    runAssetRevision,
    retryStep,
    toggleTask,
    reset,
  };
}