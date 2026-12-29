import { Link } from 'react-router-dom';
import { formatActivityLogStatus } from '../../constants/labels';
import { paths } from '../../routes/paths';
import type { ActivityLogRecord } from '../../types/agent';
import { formatStamp } from '../../utils/formatDate';
import { Icon, type IconName } from '../ui/Icons';
import { CARD, riseStyle } from '../ui/Styles';
import { formatActivityError } from '../../utils/formatActivityError';

type ActivityTone = 'running' | 'retry' | 'success' | 'failed' | 'neutral';

interface ActivityLogProps {
  activities: ActivityLogRecord[];
  loading?: boolean;
  error?: string | null;
  onRetry?: () => void;
}

function getActivityTone(rawStatus: string | null | undefined): ActivityTone {
  const s = (rawStatus ?? '').trim().toLowerCase();
  if (/(failed|error|rejected)/.test(s)) return 'failed';
  if (/(retry|retrying)/.test(s)) return 'retry';
  if (/(running|in_progress|started|processing)/.test(s)) return 'running';
  if (/(success|succeeded|completed|done|approved|executed)/.test(s)) {
    return 'success';
  }
  return 'neutral';
}

function getToolIcon(toolName: string): IconName {
  const t = toolName.toLowerCase();
  if (t.includes('skill_profile') || t.includes('get_user_skills')) {
    return 'bars';
  }
  if (t.includes('search') || t.includes('opportunit')) {
    return 'search';
  }
  if (
    t.includes('export') ||
    t.includes('publish') ||
    t.includes('email') ||
    t.includes('pitch')
  ) {
    return 'shield';
  }
  if (t.includes('plan') || t.includes('pricing') || t.includes('checklist')) {
    return 'briefcase';
  }
  return 'sparkle';
}

function extractSummaryText(value: unknown): string | null {
  if (typeof value === 'string') {
    const trimmed = value.trim();
    return trimmed || null;
  }
  if (value && typeof value === 'object' && !Array.isArray(value)) {
    const rec = value as Record<string, unknown>;
    for (const key of ['summary', 'message', 'title', 'note']) {
      const candidate = rec[key];
      if (typeof candidate === 'string' && candidate.trim()) {
        return candidate.trim();
      }
    }
    if (Array.isArray(rec.skills)) {
      return `${rec.skills.length} keahlian dimuat dari profil.`;
    }
    if (Array.isArray(rec.opportunities)) {
      return `${rec.opportunities.length} peluang layanan diproses.`;
    }
  }
  return null;
}

function getActivityDescription(log: ActivityLogRecord): string {
  const tone = getActivityTone(log.status);
  const cleanError = formatActivityError(log.error_detail);
  if (tone === 'failed' && cleanError) {
    return cleanError;
  }
  const fromOutput = extractSummaryText(log.output_summary);
  if (fromOutput) return fromOutput;
  if (cleanError) return cleanError;
  if (tone === 'retry') return 'Agen sedang mencoba ulang langkah ini.';
  if (tone === 'running') return 'Langkah sedang dijalankan oleh server.';
  return 'Aktivitas agen tercatat.';
}

const ICON_BG: Record<ActivityTone, string> = {
  running: 'bg-[#0A84FF] animate-pulse',
  retry: 'bg-[#FFF7CC]',
  success: 'bg-[#FFD600]',
  failed: 'bg-red-100',
  neutral: 'bg-[#FAF6EE]',
};

const BADGE_BG: Record<ActivityTone, string> = {
  running: 'bg-[#0A84FF] text-slate-950',
  retry: 'bg-[#FFF7CC] text-slate-950',
  success: 'bg-emerald-100 text-emerald-950',
  failed: 'bg-red-100 text-red-950',
  neutral: 'bg-white text-slate-950',
};

export default function ActivityLog({
  activities,
  loading = false,
  error = null,
  onRetry,
}: ActivityLogProps) {
  const live = activities.some((a) => {
    const tone = getActivityTone(a.status);
    return tone === 'running' || tone === 'retry';
  });

  return (
    <section
      className={`${CARD} sb-rise p-5 flex flex-col`}
      style={riseStyle(5)}
    >
      <div className="flex items-center justify-between pb-3 border-b-2 border-slate-900">
        <h2 className="text-lg font-extrabold text-slate-950">Aktivitas Agen</h2>
        {!loading && !error && live && (
          <span className="flex items-center gap-1.5 text-[11px] font-bold text-slate-900">
            <span className="relative flex w-2.5 h-2.5">
              <span className="absolute inline-flex w-full h-full rounded-full bg-[#0A84FF] opacity-75 animate-ping" />
              <span className="relative inline-flex w-2.5 h-2.5 rounded-full border border-slate-900 bg-[#0A84FF]" />
            </span>
            Aktif
          </span>
        )}
      </div>

      {loading ? (
        <ul className="mt-2 space-y-3" aria-busy="true">
          {Array.from({ length: 3 }).map((_, idx) => (
            <li key={idx} className="flex items-center gap-3 py-1">
              <div className="h-9 w-9 shrink-0 animate-pulse rounded-lg bg-slate-200" />
              <div className="flex-1 space-y-1.5">
                <div className="h-3.5 w-32 animate-pulse rounded bg-slate-200" />
                <div className="h-3 w-48 animate-pulse rounded bg-slate-100" />
              </div>
              <div className="h-5 w-16 animate-pulse rounded-full bg-slate-200" />
            </li>
          ))}
        </ul>
      ) : error ? (
        <div
          role="alert"
          className="mt-4 space-y-3 rounded-xl border-2 border-slate-900 bg-red-50 p-4 text-xs text-red-900"
        >
          <p className="font-extrabold">Log aktivitas belum bisa dimuat</p>
          <p>{error}</p>
          {onRetry && (
            <button
              type="button"
              onClick={onRetry}
              className="rounded-lg border-2 border-slate-900 bg-white px-3 py-1.5 text-xs font-extrabold text-slate-950 hover:bg-[#FFF7CC] cursor-pointer"
            >
              Coba lagi
            </button>
          )}
        </div>
      ) : activities.length === 0 ? (
        <div className="mt-4 rounded-xl border-2 border-dashed border-slate-300 bg-[#FAF6EE] p-5 text-center">
          <p className="text-sm font-extrabold text-slate-950">
            Belum ada aktivitas agen
          </p>
          <p className="mt-1 text-xs text-slate-600">
            Jalankan analisis skill pertamamu di Ruang Kerja AI untuk melihat
            log otomatis di sini.
          </p>
        </div>
      ) : (
        <ul className="mt-1 divide-y divide-slate-200">
          {activities.map((a) => {
            const tone = getActivityTone(a.status);
            const label = formatActivityLogStatus(a.status);
            const desc = getActivityDescription(a);
            const retryCount = a.retry_count ?? 0;
            const stamp = a.created_at ? formatStamp(a.created_at) : null;
            return (
              <li
                key={a.id}
                className="flex items-center gap-3 py-3 -mx-2 px-2 rounded-lg hover:bg-[#FAF6EE] transition-colors"
              >
                <span
                  className={`w-9 h-9 shrink-0 rounded-lg border-2 border-slate-900 flex items-center justify-center text-slate-950 ${ICON_BG[tone]}`}
                >
                  <Icon name={getToolIcon(a.tool_name)} className="w-[18px] h-[18px]" />
                </span>
                <div className="flex-1 min-w-0">
                  <p className="font-mono text-sm font-bold text-slate-950 truncate">
                    {a.tool_name}
                  </p>
                  <p className="text-xs text-slate-600 line-clamp-1">
                    {desc}
                    {retryCount > 0 ? ` · Percobaan ${retryCount}/3` : ''}
                    {stamp ? ` · ${stamp}` : ''}
                  </p>
                </div>
                <span
                  className={`shrink-0 rounded-full border-2 border-slate-900 px-3 py-0.5 text-[11px] font-bold ${BADGE_BG[tone]}`}
                >
                  {label}
                </span>
              </li>
            );
          })}
        </ul>
      )}

      <Link
        to={paths.aiWorkspace}
        className="mt-auto pt-4 text-xs font-extrabold text-slate-900 hover:underline underline-offset-4"
      >
        Buka Ruang Kerja AI →
      </Link>
    </section>
  );
}