import { Link } from 'react-router-dom';
import { WORKFLOW_STAGE_LABELS } from '../../constants/labels';
import { paths } from '../../routes/paths';
import type {
  WorkflowProgressDTO,
  WorkflowStageKey,
} from '../../types/dashboard';
import { Icon } from '../ui/Icons';
import { CARD, riseStyle } from '../ui/Styles';

interface WorkflowProgressProps {
  progress: WorkflowProgressDTO | null;
  pendingCount: number;
  loading?: boolean;
  error?: string | null;
  onRetry?: () => void;
}

interface StepView {
  key: Exclude<WorkflowStageKey, 'completed'>;
  shortLabel: string;
  completed: boolean;
}

function getStageCta(
  stage: WorkflowStageKey,
  pendingCount: number,
): { note: string; label: string; to: string } {
  switch (stage) {
    case 'skill_profile':
      return {
        note: 'Lengkapi profil dan tambahkan minimal satu skill untuk memulai.',
        label: 'Lengkapi Profil',
        to: paths.skillProfile,
      };
    case 'skill_analysis':
      return {
        note: 'Jalankan analisis skill dan riset peluang di Ruang Kerja AI.',
        label: 'Analisis Skill',
        to: paths.aiWorkspace,
      };
    case 'opportunity_selection':
      return {
        note: 'Pilih satu peluang layanan yang paling cocok dengan skill-mu.',
        label: 'Pilih Peluang',
        to: paths.opportunities,
      };
    case 'business_planning':
      return {
        note: 'Susun paket layanan dan rencana bisnis untuk peluang terpilih.',
        label: 'Susun Rencana',
        to: paths.businessPlan,
      };
    case 'asset_generation':
      return {
        note: 'Buat draf portofolio, proposal PDF, dan email penawaran.',
        label: 'Buat Draf Aset',
        to: paths.aiWorkspace,
      };
    case 'external_execution':
      return pendingCount > 0
        ? {
            note: `${pendingCount} pengajuan perlu tindakan di Pusat Persetujuan.`,
            label: 'Buka Persetujuan',
            to: paths.approvalCenter,
          }
        : {
            note: 'Ajukan ekspor, publikasi, atau email penawaran lewat Pusat Persetujuan.',
            label: 'Tinjau Aset',
            to: paths.assetPreview,
          };
    case 'completed':
      return pendingCount > 0
        ? {
            note: `Semua tahap selesai. Masih ada ${pendingCount} pengajuan yang perlu tindakan.`,
            label: 'Buka Persetujuan',
            to: paths.approvalCenter,
          }
        : {
            note: 'Seluruh alur Skill-to-Service sudah tuntas. Lihat ringkasannya di Proyek Tersimpan.',
            label: 'Proyek Tersimpan',
            to: paths.savedProjects,
          };
  }
}

export default function WorkflowProgress({
  progress,
  pendingCount,
  loading = false,
  error = null,
  onRetry,
}: WorkflowProgressProps) {
  if (loading) {
    return (
      <section
        className={`${CARD} sb-rise p-5 flex flex-col gap-4`}
        style={riseStyle(4)}
        aria-busy="true"
      >
        <div className="h-6 w-40 animate-pulse rounded bg-slate-200" />
        <div className="h-3 w-full animate-pulse rounded-full bg-slate-200" />
        <div className="grid grid-cols-3 gap-3 sm:grid-cols-6">
          {Array.from({ length: 6 }).map((_, idx) => (
            <div key={idx} className="flex flex-col items-center gap-2">
              <div className="h-9 w-9 animate-pulse rounded-full bg-slate-200" />
              <div className="h-3 w-12 animate-pulse rounded bg-slate-200" />
            </div>
          ))}
        </div>
        <div className="mt-auto h-16 animate-pulse rounded-xl bg-slate-100" />
      </section>
    );
  }

  if (error || !progress) {
    return (
      <section
        className={`${CARD} sb-rise p-5 flex flex-col justify-between gap-4`}
        style={riseStyle(4)}
      >
        <div className="pb-3 border-b-2 border-slate-900">
          <h2 className="text-lg font-extrabold text-slate-950">Progres Alur</h2>
        </div>
        <div
          role="alert"
          className="rounded-xl border-2 border-slate-900 bg-red-50 p-4 text-xs text-red-900"
        >
          <p className="font-extrabold">Progres alur belum bisa dimuat</p>
          <p className="mt-1">{error ?? 'Terjadi kendala saat mengambil ringkasan.'}</p>
        </div>
        {onRetry && (
          <button
            type="button"
            onClick={onRetry}
            className="self-start rounded-lg border-2 border-slate-900 bg-[#FFD600] px-3.5 py-2 text-xs font-extrabold text-slate-950 shadow-[2px_2px_0px_#0f172a] hover:bg-yellow-400 cursor-pointer"
          >
            Coba lagi
          </button>
        )}
      </section>
    );
  }

  const steps: StepView[] = [
    {
      key: 'skill_profile',
      shortLabel: 'Profil',
      completed: progress.has_profile && progress.has_skills,
    },
    {
      key: 'skill_analysis',
      shortLabel: 'Analisis',
      completed: progress.has_skill_analysis,
    },
    {
      key: 'opportunity_selection',
      shortLabel: 'Peluang',
      completed: progress.has_selected_opportunity,
    },
    {
      key: 'business_planning',
      shortLabel: 'Rencana',
      completed: progress.has_business_plan,
    },
    {
      key: 'asset_generation',
      shortLabel: 'Aset',
      completed: progress.has_business_assets,
    },
    {
      key: 'external_execution',
      shortLabel: 'Aksi',
      completed: progress.has_completed_external_action,
    },
  ];

  const percent = Math.max(
    0,
    Math.min(100, Math.round(progress.completion_percentage)),
  );
  const isCompleted = progress.current_stage === 'completed';
  const stageMeta = getStageCta(progress.current_stage, pendingCount);
  const stageHeading = isCompleted
    ? 'Semua tahap selesai!'
    : `Tahap saat ini: ${WORKFLOW_STAGE_LABELS[progress.current_stage]}`;

  return (
    <section
      className={`${CARD} sb-rise p-5 flex flex-col`}
      style={riseStyle(4)}
    >
      <div className="flex items-center justify-between gap-3 pb-3 border-b-2 border-slate-900">
        <h2 className="text-lg font-extrabold text-slate-950">Progres Alur</h2>
        <span className="rounded-full border-2 border-slate-900 bg-[#FFD600] px-2.5 py-0.5 text-[11px] font-bold text-slate-900 tabular-nums">
          {progress.completed_steps} dari {progress.total_steps} tahap
        </span>
      </div>

      <div
        className="mt-4"
        role="progressbar"
        aria-label="Progres alur kerja"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={percent}
      >
        <div className="flex justify-between text-[11px] font-bold text-slate-900 mb-1">
          <span>Progres keseluruhan</span>
          <span className="tabular-nums">{percent}%</span>
        </div>
        <div className="h-3 rounded-full border-2 border-slate-900 bg-white overflow-hidden">
          <div className="sb-grow h-full bg-[#FFD600]" style={{ width: `${percent}%` }} />
        </div>
      </div>

      <ol className="mt-6 grid grid-cols-3 gap-x-2 gap-y-4 sm:grid-cols-6 sm:gap-x-0">
        {steps.map((step, i) => {
          const isCurrent =
            !isCompleted && progress.current_stage === step.key;
          return (
            <li
              key={step.key}
              className="relative flex flex-col items-center gap-1.5"
            >
              {i < steps.length - 1 && (
                <span
                  aria-hidden="true"
                  className={`hidden sm:block absolute top-[17px] left-1/2 w-full h-0.5 ${
                    step.completed ? 'bg-slate-900' : 'bg-slate-300'
                  }`}
                />
              )}
              <span
                aria-current={isCurrent ? 'step' : undefined}
                className={`relative z-10 w-9 h-9 rounded-full border-2 border-slate-900 flex items-center justify-center text-sm font-extrabold text-slate-900 ${
                  step.completed
                    ? 'bg-[#FFD600]'
                    : isCurrent
                      ? 'bg-[#0A84FF]'
                      : 'bg-white'
                }`}
              >
                {isCurrent && (
                  <span className="absolute inset-0 rounded-full bg-[#0A84FF] opacity-40 animate-ping" />
                )}
                <span className="relative">
                  {step.completed ? (
                    <Icon name="check" className="w-4 h-4" />
                  ) : (
                    i + 1
                  )}
                </span>
              </span>
              <span
                className={`text-center text-[11px] font-bold ${
                  isCurrent ? 'text-slate-950' : 'text-slate-700'
                }`}
              >
                {step.shortLabel}
              </span>
            </li>
          );
        })}
      </ol>

      <div className="mt-auto pt-5">
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border-2 border-slate-900 bg-[#FAF6EE] px-4 py-3">
          <div className="min-w-0">
            <p className="text-sm font-extrabold text-slate-950">{stageHeading}</p>
            <p className="text-xs text-slate-600">{stageMeta.note}</p>
          </div>
          <Link
            to={stageMeta.to}
            className="shrink-0 rounded-lg border-2 border-slate-900 bg-[#FFD600] px-3.5 py-2 text-xs font-extrabold text-slate-950 shadow-[2px_2px_0px_#0f172a] hover:bg-yellow-400 hover:-translate-y-0.5 active:translate-y-0 active:shadow-none transition-all"
          >
            {stageMeta.label} →
          </Link>
        </div>
      </div>
    </section>
  );
}