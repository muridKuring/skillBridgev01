import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { formatActivityLogStatus } from '../../constants/labels';
import { paths } from '../../routes/paths';
import type { ActivityLogRecord } from '../../types/agent';
import { formatStamp } from '../../utils/formatDate';
import { Icon, type IconName } from '../ui/Icons';
import { CARD, riseStyle } from '../ui/Styles';
import { formatActivityError } from '../../utils/formatActivityError';

type ActivityFilter = 'all' | 'success' | 'active' | 'failed';
type ActivityTone = 'running' | 'retry' | 'success' | 'failed' | 'neutral';

interface AgentActivityPanelProps {
    logs: ActivityLogRecord[];
    loading?: boolean;
    error?: string | null;
    onRefresh?: () => void;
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

function getDescription(log: ActivityLogRecord): string {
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
    running: 'bg-[#0A84FF] text-white',
    retry: 'bg-[#FFF7CC] text-slate-950',
    success: 'bg-emerald-100 text-emerald-950',
    failed: 'bg-red-100 text-red-950',
    neutral: 'bg-white text-slate-950',
};

export default function AgentActivityPanel({
    logs,
    loading = false,
    error = null,
    onRefresh,
}: AgentActivityPanelProps) {
    const [filter, setFilter] = useState<ActivityFilter>('all');

    const filteredLogs = useMemo(() => {
        if (filter === 'all') return logs;
        return logs.filter((log) => {
            const tone = getActivityTone(log.status);
            if (filter === 'active') return tone === 'running' || tone === 'retry';
            return tone === filter;
        });
    }, [filter, logs]);

    const filterOptions: { key: ActivityFilter; label: string }[] = [
        { key: 'all', label: 'Semua' },
        { key: 'success', label: 'Berhasil' },
        { key: 'active', label: 'Berjalan / Ulang' },
        { key: 'failed', label: 'Gagal' },
    ];

    return (
        <section
            className={`${CARD} sb-rise p-5`}
            style={riseStyle(6)}
            aria-label="Log Aktivitas Agen"
        >
            <div className="flex flex-wrap items-center justify-between gap-3 border-b-2 border-slate-900 pb-3">
                <div>
                    <h2 className="text-lg font-extrabold text-slate-950">
                        Log Aktivitas Agen
                    </h2>
                    <p className="text-xs text-slate-600">
                        Menampilkan hingga 20 eksekusi tool AI &amp; aksi eksternal terbaru.
                    </p>
                </div>
                <div className="flex items-center gap-2">
                    {onRefresh && (
                        <button
                            type="button"
                            disabled={loading}
                            onClick={onRefresh}
                            className="rounded-lg border-2 border-slate-900 bg-white px-3 py-1.5 text-xs font-extrabold text-slate-950 hover:bg-[#FAF6EE] disabled:opacity-60 cursor-pointer"
                        >
                            {loading ? 'Memuat…' : 'Muat Ulang'}
                        </button>
                    )}
                    <Link
                        to={paths.aiWorkspace}
                        className="text-xs font-extrabold text-slate-900 underline-offset-4 hover:underline"
                    >
                        Ruang Kerja AI →
                    </Link>
                </div>
            </div>

            {!loading && !error && logs.length > 0 && (
                <div className="mt-3 flex flex-wrap gap-1.5">
                    {filterOptions.map((opt) => {
                        const active = filter === opt.key;
                        return (
                            <button
                                key={opt.key}
                                type="button"
                                onClick={() => setFilter(opt.key)}
                                className={`rounded-full border-2 border-slate-900 px-3 py-0.5 text-[11px] font-bold transition-colors cursor-pointer ${
                                    active
                                        ? 'bg-slate-900 text-white'
                                        : 'bg-white text-slate-800 hover:bg-[#FAF6EE]'
                                }`}
                            >
                                {opt.label}
                            </button>
                        );
                    })}
                </div>
            )}

            <div className="mt-4">
                {loading ? (
                    <div className="space-y-3" aria-busy="true">
                        {Array.from({ length: 4 }).map((_, idx) => (
                            <div key={idx} className="flex items-center gap-3 py-1">
                                <div className="h-9 w-9 shrink-0 animate-pulse rounded-lg bg-slate-200" />
                                <div className="flex-1 space-y-1.5">
                                    <div className="h-3.5 w-40 animate-pulse rounded bg-slate-200" />
                                    <div className="h-3 w-64 animate-pulse rounded bg-slate-100" />
                                </div>
                                <div className="h-5 w-20 animate-pulse rounded-full bg-slate-200" />
                            </div>
                        ))}
                    </div>
                ) : error ? (
                    <div
                        role="alert"
                        className="flex flex-wrap items-center justify-between gap-3 rounded-xl border-2 border-slate-900 bg-red-50 p-4 text-xs text-red-900"
                    >
                        <div>
                            <p className="font-extrabold">Log aktivitas belum bisa dimuat</p>
                            <p className="mt-0.5">{error}</p>
                        </div>
                        {onRefresh && (
                            <button
                                type="button"
                                onClick={onRefresh}
                                className="shrink-0 rounded-lg border-2 border-slate-900 bg-white px-3 py-1.5 text-xs font-extrabold text-slate-950 hover:bg-[#FFF7CC] cursor-pointer"
                            >
                                Coba lagi
                            </button>
                        )}
                    </div>
                ) : logs.length === 0 ? (
                    <div className="rounded-xl border-2 border-dashed border-slate-300 bg-[#FAF6EE] p-5 text-center">
                        <p className="text-sm font-extrabold text-slate-950">
                            Belum ada aktivitas agen tercatat
                        </p>
                        <p className="mt-1 text-xs text-slate-600">
                            Jalankan alur kerja AI di Ruang Kerja AI untuk mulai melihat jejak
                            eksekusi di sini.
                        </p>
                    </div>
                ) : filteredLogs.length === 0 ? (
                    <div className="rounded-xl border-2 border-dashed border-slate-300 bg-[#FAF6EE] p-4 text-center text-xs font-semibold text-slate-600">
                        Tidak ada log dengan status ini.
                    </div>
                ) : (
                    <ul className="max-h-[420px] divide-y divide-slate-200 overflow-y-auto pr-1">
                        {filteredLogs.map((log) => {
                            const tone = getActivityTone(log.status);
                            const label = formatActivityLogStatus(log.status);
                            const desc = getDescription(log);
                            const retryCount = log.retry_count ?? 0;
                            const stamp = log.created_at ? formatStamp(log.created_at) : null;
                            return (
                                <li
                                    key={log.id}
                                    className="flex items-start gap-3 rounded-lg px-2 py-3 transition-colors hover:bg-[#FAF6EE]"
                                >
                                    <span
                                        className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border-2 border-slate-900 text-slate-950 ${ICON_BG[tone]}`}
                                    >
                                        <Icon name={getToolIcon(log.tool_name)} className="h-[18px] w-[18px]" />
                                    </span>
                                    <div className="min-w-0 flex-1">
                                        <p className="truncate font-mono text-sm font-bold text-slate-950">
                                            {log.tool_name}
                                        </p>
                                        <p className="mt-0.5 text-xs text-slate-700">{desc}</p>
                                        <p className="mt-0.5 text-[11px] font-semibold text-slate-500">
                                            {retryCount > 0 ? `Percobaan ${retryCount}/3` : ''}
                                            {retryCount > 0 && stamp ? ' · ' : ''}
                                            {stamp ?? ''}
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
            </div>
        </section>
    );
}