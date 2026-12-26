import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { CONFIDENCE_LEVEL_LABELS, formatLabel } from '../../constants/labels';
import { paths } from '../../routes/paths';
import type { BusinessAssetDTO } from '../../types/asset';
import type {
  SavedApprovalHistoryDTO,
  SavedBusinessPlanDTO,
} from '../../types/dashboard';
import { formatStamp } from '../../utils/formatDate';
import { CARD, riseStyle } from '../ui/Styles';

type HistoryTab = 'plans' | 'assets' | 'approvals';
type AssetTypeFilter = 'all' | 'portfolio_html' | 'proposal_pdf' | 'pitch_draft';

interface VersionHistoryProps {
  businessPlans: SavedBusinessPlanDTO[];
  businessAssets: BusinessAssetDTO[];
  approvalHistory: SavedApprovalHistoryDTO[];
  loading?: boolean;
  error?: string | null;
  onRetry?: () => void;
}

const STATUS_META: Record<string, { label: string; className: string }> = {
  draft: { label: 'Draf', className: 'bg-white text-slate-900' },
  pending_approval: {
    label: 'Menunggu Persetujuan',
    className: 'bg-[#FFF7CC] text-slate-950',
  },
  approved: {
    label: 'Disetujui',
    className: 'bg-emerald-100 text-emerald-950',
  },
  revision_requested: {
    label: 'Perlu Revisi',
    className: 'bg-orange-100 text-orange-950',
  },
  finalized: {
    label: 'Difinalisasi',
    className: 'bg-[#0A84FF]/20 text-slate-950',
  },
  published: {
    label: 'Dipublikasikan',
    className: 'bg-[#FFD600] text-slate-950',
  },
};

const DECISION_META: Record<string, { label: string; className: string }> = {
  pending: { label: 'Menunggu', className: 'bg-[#FFF7CC] text-slate-950' },
  approved: { label: 'Disetujui', className: 'bg-emerald-100 text-emerald-950' },
  rejected: { label: 'Ditolak', className: 'bg-red-100 text-red-950' },
  revision_requested: {
    label: 'Perlu Revisi',
    className: 'bg-orange-100 text-orange-950',
  },
};

const ASSET_TYPE_LABELS: Record<string, string> = {
  portfolio_html: 'Portofolio HTML',
  proposal_pdf: 'Proposal PDF',
  pitch_draft: 'Email Penawaran',
};

const APPROVAL_ACTION_LABELS: Record<string, string> = {
  approve_business_plan: 'Persetujuan Rencana Bisnis',
  export_asset_file: 'Ekspor Berkas Aset',
  publish_portfolio: 'Publikasi Portofolio',
  send_pitch_email: 'Kirim Email Penawaran',
};

const ENTITY_LABELS: Record<string, string> = {
  business_plan: 'Rencana Bisnis',
  business_asset: 'Aset Bisnis',
};

const CONFIDENCE_STYLE: Record<string, string> = {
  high: 'bg-emerald-100 text-emerald-950',
  medium: 'bg-[#FFF7CC] text-slate-950',
  low: 'bg-slate-100 text-slate-900',
};

function getTimestampValue(raw: string | null | undefined): number {
  if (!raw) return 0;
  const parsed = Date.parse(raw);
  return Number.isFinite(parsed) ? parsed : 0;
}

export default function VersionHistory({
  businessPlans,
  businessAssets,
  approvalHistory,
  loading = false,
  error = null,
  onRetry,
}: VersionHistoryProps) {
  const [activeTab, setActiveTab] = useState<HistoryTab>('plans');
  const [assetFilter, setAssetFilter] = useState<AssetTypeFilter>('all');

  const sortedPlans = useMemo(
    () =>
      [...businessPlans].sort((a, b) => {
        if (b.version_number !== a.version_number) {
          return b.version_number - a.version_number;
        }
        return (
          getTimestampValue(b.updated_at || b.created_at) -
          getTimestampValue(a.updated_at || a.created_at)
        );
      }),
    [businessPlans],
  );

  const filteredAssets = useMemo(() => {
    const base =
      assetFilter === 'all'
        ? businessAssets
        : businessAssets.filter((item) => item.asset_type === assetFilter);

    return [...base].sort((a, b) => {
      if (a.is_current_version !== b.is_current_version) {
        return Number(b.is_current_version) - Number(a.is_current_version);
      }
      if (b.version_number !== a.version_number) {
        return b.version_number - a.version_number;
      }
      return (
        getTimestampValue(b.updated_at ?? b.created_at) -
        getTimestampValue(a.updated_at ?? a.created_at)
      );
    });
  }, [assetFilter, businessAssets]);

  const sortedApprovals = useMemo(
    () =>
      [...approvalHistory].sort(
        (a, b) =>
          getTimestampValue(b.decided_at || b.created_at) -
          getTimestampValue(a.decided_at || a.created_at),
      ),
    [approvalHistory],
  );

  const tabs: { key: HistoryTab; label: string; count: number }[] = [
    { key: 'plans', label: 'Rencana', count: businessPlans.length },
    { key: 'assets', label: 'Aset', count: businessAssets.length },
    { key: 'approvals', label: 'Persetujuan', count: approvalHistory.length },
  ];

  return (
    <section
      className={`${CARD} sb-rise flex flex-col p-5`}
      style={riseStyle(4)}
      aria-label="Riwayat Versi & Persetujuan"
    >
      <div className="flex flex-wrap items-start justify-between gap-2 border-b-2 border-slate-900 pb-3">
        <div>
          <h2 className="text-lg font-extrabold text-slate-950">
            Riwayat Versi &amp; Persetujuan
          </h2>
          <p className="text-xs text-slate-600">
            Arsip baca-saja dari server. Buat versi revisi baru dari halaman Rencana
            Bisnis atau Pusat Persetujuan.
          </p>
        </div>
      </div>

      <div
        role="tablist"
        aria-label="Kategori riwayat"
        className="mt-4 flex flex-wrap gap-2"
      >
        {tabs.map((tab) => {
          const selected = activeTab === tab.key;
          return (
            <button
              key={tab.key}
              type="button"
              role="tab"
              aria-selected={selected}
              onClick={() => setActiveTab(tab.key)}
              className={`inline-flex items-center gap-1.5 rounded-lg border-2 border-slate-900 px-3 py-1.5 text-xs font-extrabold transition-all cursor-pointer ${
                selected
                  ? 'bg-[#FFD600] text-slate-950 shadow-[2px_2px_0px_#0f172a]'
                  : 'bg-white text-slate-800 hover:bg-[#FAF6EE]'
              }`}
            >
              <span>{tab.label}</span>
              <span className="rounded-full border border-slate-900 bg-white px-1.5 py-0.2 text-[10px] font-bold tabular-nums text-slate-950">
                {loading ? '…' : tab.count}
              </span>
            </button>
          );
        })}
      </div>

      <div className="mt-4 flex-1">
        {loading ? (
          <div className="space-y-3" aria-busy="true">
            {Array.from({ length: 3 }).map((_, idx) => (
              <div
                key={idx}
                className="h-20 animate-pulse rounded-xl border-2 border-slate-900 bg-slate-100"
              />
            ))}
          </div>
        ) : error ? (
          <div
            role="alert"
            className="space-y-3 rounded-xl border-2 border-slate-900 bg-red-50 p-4 text-xs text-red-900"
          >
            <p className="font-extrabold">Riwayat versi belum bisa dimuat</p>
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
        ) : activeTab === 'plans' ? (
          sortedPlans.length === 0 ? (
            <div className="rounded-xl border-2 border-dashed border-slate-300 bg-[#FAF6EE] p-5 text-center">
              <p className="text-sm font-extrabold text-slate-950">
                Belum ada versi rencana bisnis
              </p>
              <p className="mt-1 text-xs text-slate-600">
                Susun rencana bisnis pertamamu setelah memilih peluang layanan.
              </p>
              <Link
                to={paths.businessPlan}
                className="mt-3 inline-block rounded-lg border-2 border-slate-900 bg-[#FFD600] px-3.5 py-2 text-xs font-extrabold text-slate-950 shadow-[2px_2px_0px_#0f172a] hover:bg-yellow-400"
              >
                Buka Rencana Bisnis →
              </Link>
            </div>
          ) : (
            <ul className="max-h-[420px] space-y-3 overflow-y-auto pr-1">
              {sortedPlans.map((plan) => {
                const statusInfo = STATUS_META[plan.status] ?? {
                  label: plan.status,
                  className: 'bg-white text-slate-900',
                };
                const ts = plan.updated_at || plan.created_at;
                const stamp = ts ? formatStamp(ts) : null;
                return (
                  <li
                    key={plan.id}
                    className="rounded-xl border-2 border-slate-900 bg-[#FAF6EE] p-3.5"
                  >
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="rounded-md border-2 border-slate-900 bg-white px-2 py-0.5 font-mono text-[11px] font-extrabold text-slate-950">
                        v{plan.version_number}
                      </span>
                      {plan.is_current_version && (
                        <span className="rounded-full border-2 border-slate-900 bg-[#0A84FF] px-2 py-0.5 text-[10px] font-extrabold text-white">
                          Aktif
                        </span>
                      )}
                      <span
                        className={`rounded-full border-2 border-slate-900 px-2 py-0.5 text-[10px] font-bold ${statusInfo.className}`}
                      >
                        {statusInfo.label}
                      </span>
                      {plan.confidence_level && (
                        <span
                          className={`rounded-full border-2 border-slate-900 px-2 py-0.5 text-[10px] font-bold ${
                            CONFIDENCE_STYLE[plan.confidence_level] ??
                            'bg-slate-100 text-slate-900'
                          }`}
                        >
                          Keyakinan{' '}
                          {formatLabel(CONFIDENCE_LEVEL_LABELS, plan.confidence_level)}
                        </span>
                      )}
                    </div>
                    <p className="mt-2 text-sm font-extrabold text-slate-950">
                      Target: {plan.target_client || 'Belum ditentukan'}
                    </p>
                    <p className="mt-0.5 line-clamp-2 text-xs text-slate-700">
                      {plan.service_description}
                    </p>
                    <div className="mt-2 flex flex-wrap items-center justify-between gap-2 text-[11px] font-semibold text-slate-600">
                      <span>
                        {plan.service_packages.length} paket ·{' '}
                        {plan.plan_checklist_items.length} item checklist
                        {plan.content_hash
                          ? ` · #${plan.content_hash.slice(0, 8)}`
                          : ''}
                      </span>
                      {stamp && <span>{stamp}</span>}
                    </div>
                  </li>
                );
              })}
            </ul>
          )
        ) : activeTab === 'assets' ? (
          <div className="space-y-3">
            <div className="flex flex-wrap gap-1.5">
              {(
                [
                  { key: 'all', label: 'Semua' },
                  { key: 'portfolio_html', label: 'Portofolio' },
                  { key: 'proposal_pdf', label: 'Proposal PDF' },
                  { key: 'pitch_draft', label: 'Email Pitch' },
                ] as { key: AssetTypeFilter; label: string }[]
              ).map((chip) => {
                const active = assetFilter === chip.key;
                return (
                  <button
                    key={chip.key}
                    type="button"
                    onClick={() => setAssetFilter(chip.key)}
                    className={`rounded-full border-2 border-slate-900 px-2.5 py-0.5 text-[11px] font-bold transition-colors cursor-pointer ${
                      active
                        ? 'bg-slate-900 text-white'
                        : 'bg-white text-slate-800 hover:bg-[#FAF6EE]'
                    }`}
                  >
                    {chip.label}
                  </button>
                );
              })}
            </div>

            {filteredAssets.length === 0 ? (
              <div className="rounded-xl border-2 border-dashed border-slate-300 bg-[#FAF6EE] p-5 text-center">
                <p className="text-sm font-extrabold text-slate-950">
                  Belum ada versi aset untuk kategori ini
                </p>
                <p className="mt-1 text-xs text-slate-600">
                  Buat draf portofolio, proposal PDF, atau email penawaran di Ruang
                  Kerja AI.
                </p>
              </div>
            ) : (
              <ul className="max-h-[380px] space-y-3 overflow-y-auto pr-1">
                {filteredAssets.map((asset) => {
                  const statusInfo = STATUS_META[asset.status] ?? {
                    label: asset.status,
                    className: 'bg-white text-slate-900',
                  };
                  const typeLabel =
                    ASSET_TYPE_LABELS[asset.asset_type] ?? asset.asset_type;
                  const ts = asset.updated_at ?? asset.created_at;
                  const stamp = ts ? formatStamp(ts) : null;
                  return (
                    <li
                      key={asset.id}
                      className="rounded-xl border-2 border-slate-900 bg-[#FAF6EE] p-3.5"
                    >
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="rounded-md border-2 border-slate-900 bg-white px-2 py-0.5 font-mono text-[11px] font-extrabold text-slate-950">
                          v{asset.version_number}
                        </span>
                        <span className="rounded-full border-2 border-slate-900 bg-white px-2 py-0.5 text-[10px] font-bold text-slate-900">
                          {typeLabel}
                        </span>
                        {asset.is_current_version && (
                          <span className="rounded-full border-2 border-slate-900 bg-[#0A84FF] px-2 py-0.5 text-[10px] font-extrabold text-white">
                            Aktif
                          </span>
                        )}
                        <span
                          className={`rounded-full border-2 border-slate-900 px-2 py-0.5 text-[10px] font-bold ${statusInfo.className}`}
                        >
                          {statusInfo.label}
                        </span>
                      </div>
                      <p className="mt-2 text-sm font-extrabold text-slate-950">
                        {asset.title}
                      </p>
                      <div className="mt-2 flex flex-wrap items-center justify-between gap-2 text-[11px] font-semibold text-slate-600">
                        <span>
                          {asset.file_url
                            ? 'Berkas/URL tercatat'
                            : 'Belum ada berkas/URL'}
                        </span>
                        {stamp && <span>{stamp}</span>}
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        ) : sortedApprovals.length === 0 ? (
          <div className="rounded-xl border-2 border-dashed border-slate-300 bg-[#FAF6EE] p-5 text-center">
            <p className="text-sm font-extrabold text-slate-950">
              Belum ada riwayat persetujuan
            </p>
            <p className="mt-1 text-xs text-slate-600">
              Setiap pengajuan dan keputusan manusia akan tercatat otomatis di sini.
            </p>
          </div>
        ) : (
          <ul className="max-h-[420px] space-y-3 overflow-y-auto pr-1">
            {sortedApprovals.map((item) => {
              const decisionInfo = DECISION_META[item.decision] ?? {
                label: item.decision,
                className: 'bg-white text-slate-900',
              };
              const actionTitle =
                APPROVAL_ACTION_LABELS[item.action_type] ?? item.action_type;
              const entityLabel =
                ENTITY_LABELS[item.target_entity_type] ?? item.target_entity_type;
              const ts = item.decided_at || item.created_at;
              const stamp = ts ? formatStamp(ts) : null;
              return (
                <li
                  key={item.id}
                  className="rounded-xl border-2 border-slate-900 bg-[#FAF6EE] p-3.5"
                >
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="rounded-md border-2 border-slate-900 bg-white px-2 py-0.5 text-[10px] font-extrabold text-slate-950">
                      Tingkat {item.approval_level}
                    </span>
                    <span
                      className={`rounded-full border-2 border-slate-900 px-2 py-0.5 text-[10px] font-bold ${decisionInfo.className}`}
                    >
                      {decisionInfo.label}
                    </span>
                    <span className="text-[11px] font-semibold text-slate-600">
                      {entityLabel}
                    </span>
                  </div>
                  <p className="mt-1.5 text-sm font-extrabold text-slate-950">
                    {actionTitle}
                  </p>
                  {item.revision_notes?.trim() && (
                    <blockquote className="mt-2 rounded-lg border-l-4 border-slate-900 bg-white px-3 py-1.5 text-xs text-slate-700">
                      {item.revision_notes.trim()}
                    </blockquote>
                  )}
                  <div className="mt-2 flex flex-wrap items-center justify-between gap-2 text-[11px] font-semibold text-slate-600">
                    <span className="font-mono">
                      {item.action_type}
                      {item.payload_hash ? ` · #${item.payload_hash.slice(0, 8)}` : ''}
                    </span>
                    {stamp && <span>{stamp}</span>}
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </div>

      <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t-2 border-slate-200 pt-3 text-xs font-extrabold">
        <Link
          to={
            activeTab === 'plans'
              ? paths.businessPlan
              : activeTab === 'assets'
                ? paths.assetPreview
                : paths.approvalCenter
          }
          className="text-slate-900 underline-offset-4 hover:underline"
        >
          {activeTab === 'plans'
            ? 'Buka Rencana Bisnis →'
            : activeTab === 'assets'
              ? 'Buka Pratinjau Aset →'
              : 'Buka Pusat Persetujuan →'}
        </Link>
      </div>
    </section>
  );
}