import { useCallback, useEffect, useState } from 'react';
import DashboardLayout from '../../components/layout/DashboardLayout';
import ActionResultPanel from '../../components/saved-projects/ActionResultPanel';
import AgentActivityPanel from '../../components/saved-projects/AgentActivityPanel';
import ProjectCard from '../../components/saved-projects/ProjectCard';
import VersionHistory from '../../components/saved-projects/VersionHistory';
import { CONFIDENCE_LEVEL_LABELS, formatLabel } from '../../constants/labels';
import { useToast } from '../../context/ToastContext.tsx';
import { useAuth } from '../../context/useAuth';
import { paths } from '../../routes/paths';
import { agentService, getErrorMessage } from '../../services/agentService';
import { dashboardService } from '../../services/dashboardService';
import type { ActivityLogRecord } from '../../types/agent';
import type {
  DashboardSummaryResponse,
  SavedProjectsResponse,
} from '../../types/dashboard';
import { assetService } from '../../services/assetService';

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

export default function SavedProjectPage() {
  const { user } = useAuth();
  const showToast = useToast();
  const userId = user?.id ?? '';
  const firstName = user?.fullName?.split(' ')[0] ?? 'Pengguna';

  const [summaryState, setSummaryState] =
    useState<SliceState<DashboardSummaryResponse>>(initialSlice);
  const [projectsState, setProjectsState] =
    useState<SliceState<SavedProjectsResponse>>(initialSlice);
  const [logsState, setLogsState] =
    useState<SliceState<ActivityLogRecord[]>>(initialSlice);
  const [projectsAttempt, setProjectsAttempt] = useState(0);
  const [logsAttempt, setLogsAttempt] = useState(0);

  // Muat ketiga sumber secara paralel agar kegagalan 1 endpoint tidak mematikan panel lain.
  useEffect(() => {
    if (!userId) return;
    let alive = true;

    const loadAll = async () => {
      const [summaryRes, projectsRes, logsRes] = await Promise.allSettled([
        dashboardService.fetchSummary(),
        dashboardService.fetchSavedProjects({
          includeAllVersions: true,
          limit: 50,
        }),
        agentService.fetchActivityLogs({ limit: 20 }),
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

      if (projectsRes.status === 'fulfilled') {
        setProjectsState({
          uid: userId,
          status: 'success',
          data: projectsRes.value,
          error: null,
        });
      } else {
        setProjectsState({
          uid: userId,
          status: 'error',
          data: null,
          error: getErrorMessage(projectsRes.reason),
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
    };

    void loadAll();
    return () => {
      alive = false;
    };
  }, [userId]);

  useEffect(() => {
    if (!userId || projectsAttempt === 0) return;
    let alive = true;
    dashboardService
      .fetchSavedProjects({ includeAllVersions: true, limit: 50 })
      .then((data) => {
        if (alive) {
          setProjectsState({ uid: userId, status: 'success', data, error: null });
          showToast('Riwayat proyek berhasil diperbarui.', 'success');
        }
      })
      .catch((err) => {
        if (alive) {
          const message = getErrorMessage(err);
          setProjectsState({
            uid: userId,
            status: 'error',
            data: null,
            error: message,
          });
          showToast(`Riwayat proyek gagal dimuat: ${message}`, 'error');
        }
      });
    return () => {
      alive = false;
    };
  }, [userId, projectsAttempt, showToast]);

  useEffect(() => {
    if (!userId || logsAttempt === 0) return;
    let alive = true;
    agentService
      .fetchActivityLogs({ limit: 20 })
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

  const retryProjects = useCallback(() => {
    setProjectsState({ uid: userId, status: 'loading', data: null, error: null });
    setProjectsAttempt((c) => c + 1);
  }, [userId]);

  const retryLogs = useCallback(() => {
    setLogsState({ uid: userId, status: 'loading', data: null, error: null });
    setLogsAttempt((c) => c + 1);
  }, [userId]);

  const handleDownloadAsset = useCallback(async (assetId: string) => {
    try {
      const result = await assetService.getDownloadUrl(assetId);
      const resolvedFilename =
        result.filename ||
        `${result.format === 'html' ? 'portofolio' : 'proposal'}-v${result.version_number || 1}.${result.format}`;
      return {
        url: result.signed_url,
        filename: resolvedFilename,
        format: result.format,
      };
    } catch (err) {
      throw new Error(getErrorMessage(err), { cause: err });
    }
  }, []);

  const summary =
    summaryState.uid === userId && summaryState.status === 'success'
      ? summaryState.data
      : null;

  const projectsLoading =
    projectsState.uid !== userId || projectsState.status === 'loading';
  const projectsError =
    projectsState.uid === userId ? projectsState.error : null;
  const saved =
    projectsState.uid === userId && projectsState.status === 'success'
      ? projectsState.data
      : null;

  const logsLoading =
    logsState.uid !== userId || logsState.status === 'loading';
  const logsError = logsState.uid === userId ? logsState.error : null;
  const logs =
    logsState.uid === userId && logsState.status === 'success'
      ? (logsState.data ?? [])
      : [];

  const businessPlans = saved?.business_plans ?? [];
  const businessAssets = saved?.business_assets ?? [];
  const approvalHistory = saved?.approval_history ?? [];
  const externalActions = saved?.external_actions ?? [];

  const latestAnalysis =
    summary?.latest.skill_analysis ?? saved?.skill_analyses[0] ?? null;
  const selectedOpportunity =
    summary?.latest.selected_opportunity ??
    saved?.opportunities.find((opp) => opp.is_selected) ??
    null;
  const currentPlan =
    summary?.latest.current_business_plan ??
    businessPlans.find((plan) => plan.is_current_version) ??
    null;

  const skillBadge = summary
    ? `${summary.counts.skills} skill`
    : summaryState.status === 'loading'
      ? '…'
      : '—';
  const skillDesc = latestAnalysis?.confidence_level
    ? `Analisis terbaru: Keyakinan ${formatLabel(
        CONFIDENCE_LEVEL_LABELS,
        latestAnalysis.confidence_level,
      )}`
    : latestAnalysis
      ? 'Analisis skill sudah tersimpan'
      : 'Belum ada analisis skill tersimpan';

  const planBadge = currentPlan
    ? `v${currentPlan.version_number}`
    : saved
      ? `${saved.opportunities.length} peluang`
      : projectsLoading
        ? '…'
        : '—';
  const planDesc = currentPlan
    ? `Rencana aktif: ${currentPlan.target_client}`
    : selectedOpportunity
      ? `Peluang terpilih: ${selectedOpportunity.title}`
      : 'Belum ada rencana bisnis tersimpan';

  const currentAssetsCount = summary
    ? summary.counts.business_assets_current
    : saved
      ? businessAssets.filter((item) => item.is_current_version).length
      : null;
  const totalAssetVersions = summary
    ? summary.counts.business_assets_total_versions
    : saved
      ? businessAssets.length
      : null;
  const assetBadge =
    currentAssetsCount !== null
      ? `${currentAssetsCount} aktif`
      : projectsLoading
        ? '…'
        : '—';
  const assetDesc =
    totalAssetVersions !== null
      ? `Portofolio, proposal & pitch (${totalAssetVersions} versi)`
      : 'Portofolio, proposal PDF & email penawaran';

  return (
    <DashboardLayout
      title="Proyek Tersimpan"
      subtitle={`Ringkasan progres dan riwayat artefak untuk ${firstName}.`}
    >
      <div className="space-y-4">
        <div className="grid gap-4 md:grid-cols-3">
          <ProjectCard
            title="Analisis Skill"
            badge={skillBadge}
            tone="yellow"
            description={skillDesc}
            to={paths.skillProfile}
          />
          <ProjectCard
            title="Peluang & Rencana"
            badge={planBadge}
            tone="blue"
            description={planDesc}
            to={paths.businessPlan}
          />
          <ProjectCard
            title="Aset Bisnis"
            badge={assetBadge}
            tone="white"
            description={assetDesc}
            to={paths.assetPreview}
          />
        </div>

        <div className="grid items-start gap-4 xl:grid-cols-[minmax(0,1.25fr)_minmax(0,1fr)]">
          <VersionHistory
            businessPlans={businessPlans}
            businessAssets={businessAssets}
            approvalHistory={approvalHistory}
            loading={projectsLoading}
            error={projectsError}
            onRetry={retryProjects}
          />
          <ActionResultPanel
            actions={externalActions}
            loading={projectsLoading}
            error={projectsError}
            onRetry={retryProjects}
            onDownloadAsset={handleDownloadAsset}
          />
        </div>

        <AgentActivityPanel
          logs={logs}
          loading={logsLoading}
          error={logsError}
          onRefresh={retryLogs}
        />
      </div>
    </DashboardLayout>
  );
}