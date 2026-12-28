import { useCallback, useEffect, useState } from 'react';
import ActivityLog from '../../components/dashboard/ActivityLog';
import HeroBanner from '../../components/dashboard/HeroBanner';
import OpportunityList from '../../components/dashboard/OpportunityList';
import StatsGrid from '../../components/dashboard/StatsGrid';
import WorkflowProgress from '../../components/dashboard/WorkflowProgress';
import DashboardLayout from '../../components/layout/DashboardLayout';
import { useToast } from '../../context/ToastContext.tsx';
import { useAuth } from '../../context/useAuth';
import { usePendingApprovals } from '../../hooks/useApprovals';
import { getGreeting } from '../../lib/Greeting';
import { paths } from '../../routes/paths';
import { agentService, getErrorMessage } from '../../services/agentService';
import { dashboardService } from '../../services/dashboardService';
import type { ActivityLogRecord } from '../../types/agent';
import type {
  DashboardOpportunity,
  DashboardSummaryResponse,
  Stat,
} from '../../types/dashboard';

interface SliceState<T> {
  uid: string;
  status: 'loading' | 'success' | 'error';
  data: T | null;
  error: string | null;
}

const initialSlice = <T,>(): SliceState<T> => ({
  uid: '',
  status: 'loading',
  data: null,
  error: null,
});

export default function DashboardPage() {
  const { user } = useAuth();
  const showToast = useToast();
  const userId = user?.id ?? '';
  const firstName = user?.fullName?.split(' ')[0] ?? 'Pengguna';
  const pending = usePendingApprovals();

  const [summaryState, setSummaryState] =
    useState<SliceState<DashboardSummaryResponse>>(initialSlice);
  const [logsState, setLogsState] =
    useState<SliceState<ActivityLogRecord[]>>(initialSlice);
  const [oppsState, setOppsState] =
    useState<SliceState<DashboardOpportunity[]>>(initialSlice);
  const [summaryAttempt, setSummaryAttempt] = useState(0);
  const [logsAttempt, setLogsAttempt] = useState(0);
  const [oppsAttempt, setOppsAttempt] = useState(0);

  // Muat ketiga sumber secara paralel (Opsi D1); kegagalan satu endpoint tidak mematikan yang lain.
  useEffect(() => {
    if (!userId) return;
    let alive = true;

    const loadAll = async () => {
      const [summaryRes, logsRes, projectsRes] = await Promise.allSettled([
        dashboardService.fetchSummary(),
        agentService.fetchActivityLogs({ limit: 5 }),
        dashboardService.fetchSavedProjects({
          includeAllVersions: false,
          limit: 5,
        }),
      ]);

      if (!alive) return;

      if (summaryRes.status === 'fulfilled') {
        setSummaryState({
          uid: userId,
          status: 'success',
          data: summaryRes.value,
          error: null,
        });
      } else {
        setSummaryState({
          uid: userId,
          status: 'error',
          data: null,
          error: getErrorMessage(summaryRes.reason),
        });
      }

      if (logsRes.status === 'fulfilled') {
        setLogsState({
          uid: userId,
          status: 'success',
          data: logsRes.value,
          error: null,
        });
      } else {
        setLogsState({
          uid: userId,
          status: 'error',
          data: null,
          error: getErrorMessage(logsRes.reason),
        });
      }

      if (projectsRes.status === 'fulfilled') {
        setOppsState({
          uid: userId,
          status: 'success',
          data: projectsRes.value.opportunities,
          error: null,
        });
      } else {
        setOppsState({
          uid: userId,
          status: 'error',
          data: null,
          error: getErrorMessage(projectsRes.reason),
        });
      }
    };

    void loadAll();
    return () => {
      alive = false;
    };
  }, [userId]);

  // Refetch per bagian saat tombol "Coba lagi" ditekan (tanpa mengedipkan kartu lain).
  useEffect(() => {
    if (!userId || summaryAttempt === 0) return;
    let alive = true;
    dashboardService
      .fetchSummary()
      .then((data) => {
        if (alive) {
          setSummaryState({ uid: userId, status: 'success', data, error: null });
          showToast('Ringkasan berhasil diperbarui.', 'success');
        }
      })
      .catch((err) => {
        if (alive) {
          const message = getErrorMessage(err);
          setSummaryState({
            uid: userId,
            status: 'error',
            data: null,
            error: message,
          });
          showToast(`Ringkasan gagal dimuat: ${message}`, 'error');
        }
      });
    return () => {
      alive = false;
    };
  }, [userId, summaryAttempt, showToast]);

  useEffect(() => {
    if (!userId || logsAttempt === 0) return;
    let alive = true;
    agentService
      .fetchActivityLogs({ limit: 5 })
      .then((data) => {
        if (alive) {
          setLogsState({ uid: userId, status: 'success', data, error: null });
          showToast('Log aktivitas berhasil disegarkan.', 'success');
        }
      })
      .catch((err) => {
        if (alive) {
          const message = getErrorMessage(err);
          setLogsState({
            uid: userId,
            status: 'error',
            data: null,
            error: message,
          });
          showToast(`Log aktivitas gagal disegarkan: ${message}`, 'error');
        }
      });
    return () => {
      alive = false;
    };
  }, [userId, logsAttempt, showToast]);

  useEffect(() => {
    if (!userId || oppsAttempt === 0) return;
    let alive = true;
    dashboardService
      .fetchSavedProjects({ includeAllVersions: false, limit: 5 })
      .then((data) => {
        if (alive) {
          setOppsState({
            uid: userId,
            status: 'success',
            data: data.opportunities,
            error: null,
          });
          showToast('Daftar peluang berhasil diperbarui.', 'success');
        }
      })
      .catch((err) => {
        if (alive) {
          const message = getErrorMessage(err);
          setOppsState({
            uid: userId,
            status: 'error',
            data: null,
            error: message,
          });
          showToast(`Daftar peluang gagal dimuat: ${message}`, 'error');
        }
      });
    return () => {
      alive = false;
    };
  }, [userId, oppsAttempt, showToast]);

  const retrySummary = useCallback(() => {
    setSummaryState({ uid: userId, status: 'loading', data: null, error: null });
    setSummaryAttempt((c) => c + 1);
  }, [userId]);

  const retryLogs = useCallback(() => {
    setLogsState({ uid: userId, status: 'loading', data: null, error: null });
    setLogsAttempt((c) => c + 1);
  }, [userId]);

  const retryOpps = useCallback(() => {
    setOppsState({ uid: userId, status: 'loading', data: null, error: null });
    setOppsAttempt((c) => c + 1);
  }, [userId]);

  const summaryLoading =
    summaryState.uid !== userId || summaryState.status === 'loading';
  const summaryError =
    summaryState.uid === userId ? summaryState.error : null;
  const summary =
    summaryState.uid === userId && summaryState.status === 'success'
      ? summaryState.data
      : null;

  const logsLoading =
    logsState.uid !== userId || logsState.status === 'loading';
  const logsError = logsState.uid === userId ? logsState.error : null;
  const logs =
    logsState.uid === userId && logsState.status === 'success'
      ? (logsState.data ?? [])
      : [];

  const oppsLoading =
    oppsState.uid !== userId || oppsState.status === 'loading';
  const oppsError = oppsState.uid === userId ? oppsState.error : null;
  const opportunities =
    oppsState.uid === userId && oppsState.status === 'success'
      ? (oppsState.data ?? [])
      : [];

  const stats: Stat[] = [
    {
      value: summary ? summary.counts.skills : null,
      label: 'Skill Aktif',
      icon: 'cap',
      color: 'bg-[#FFD600]',
      to: paths.skillProfile,
    },
    {
      value: summary ? summary.counts.opportunities : null,
      label: 'Peluang Ditemukan',
      icon: 'trophy',
      color: 'bg-[#0A84FF]',
      to: paths.opportunities,
    },
    {
      value: pending,
      label: 'Perlu Tindakan',
      icon: 'shield',
      color: 'bg-[#FF2D20]',
      to: paths.approvalCenter,
    },
  ];

  const hasSkills = summary ? summary.workflow_progress.has_skills : true;

  return (
    <DashboardLayout
      title={`Selamat ${getGreeting()}, ${firstName}!`}
      subtitle="Ubah keterampilan digital menjadi peluang ekonomi."
    >
      <HeroBanner />
      <StatsGrid stats={stats} />
      <div className="grid gap-4 lg:grid-cols-2">
        <WorkflowProgress
          progress={summary?.workflow_progress ?? null}
          pendingCount={pending}
          loading={summaryLoading}
          error={summaryError}
          onRetry={retrySummary}
        />
        <ActivityLog
          activities={logs}
          loading={logsLoading}
          error={logsError}
          onRetry={retryLogs}
        />
      </div>
      <OpportunityList
        items={opportunities}
        totalCount={summary?.counts.opportunities}
        loading={oppsLoading}
        error={oppsError}
        onRetry={retryOpps}
        emptyCtaTo={hasSkills ? paths.aiWorkspace : paths.skillProfile}
        emptyCtaLabel={
          hasSkills ? 'Mulai Analisis Skill' : 'Lengkapi Profil Skill'
        }
      />
    </DashboardLayout>
  );
}