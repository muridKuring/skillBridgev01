import {
  APPROVAL_DECISION_LABELS,
  EXECUTION_STATUS_LABELS,
  formatLabel,
} from '../../constants/labels';
import { getApprovalHeading } from '../../services/approvalService';
import {
  isLegacyPublishedPortfolioUrl,
  resolvePublicPortfolioUrl,
} from '../../services/executionService';
import type { ApprovalItem } from '../../types/approval';
import { formatStamp } from '../../utils/formatDate';
import Badge from '../ui/Badge';
import Button from '../ui/Button';
import Card from '../ui/Card';

interface ExecutionResultListProps {
  items: ApprovalItem[];
  downloadingAssetId: string | null;
  locked: boolean;
  onDownload: (
    assetId: string,
    title: string,
    format: 'pdf' | 'html',
  ) => void;
  index?: number;
}

function getOutcomeBadge(item: ApprovalItem): {
  label: string;
  tone: 'yellow' | 'red' | 'blue';
} {
  const { request, execution } = item;
  if (execution) {
    if (execution.execution_status === 'success') {
      return {
        label: formatLabel(EXECUTION_STATUS_LABELS, 'success'),
        tone: 'yellow',
      };
    }
    if (execution.execution_status === 'failed') {
      return {
        label: formatLabel(EXECUTION_STATUS_LABELS, 'failed'),
        tone: 'red',
      };
    }
    return {
      label: formatLabel(EXECUTION_STATUS_LABELS, 'pending'),
      tone: 'blue',
    };
  }

  if (
    request.decision === 'approved' &&
    request.action_type === 'finalize_version'
  ) {
    return { label: 'Difinalisasi', tone: 'yellow' };
  }
  if (request.decision === 'revision_requested') {
    return {
      label: formatLabel(APPROVAL_DECISION_LABELS, 'revision_requested'),
      tone: 'blue',
    };
  }
  if (request.decision === 'rejected') {
    return {
      label: formatLabel(APPROVAL_DECISION_LABELS, 'rejected'),
      tone: 'red',
    };
  }

  return {
    label: formatLabel(APPROVAL_DECISION_LABELS, request.decision),
    tone: 'blue',
  };
}

export default function ExecutionResultList({
  items,
  downloadingAssetId,
  locked,
  onDownload,
  index = 4,
}: ExecutionResultListProps) {
  return (
    <Card title="Riwayat & Selesai" index={index}>
      {items.length === 0 ? (
        <p className="text-sm text-slate-600">
          Belum ada keputusan atau eksekusi yang selesai.
        </p>
      ) : (
        <ul className="space-y-3" aria-live="polite">
          {items.map((item) => {
            const { request, execution } = item;
            const snapshot = request.payload_snapshot;
            const isAsset = snapshot.entity_type === 'business_asset';
            const badge = getOutcomeBadge(item);
            const timestamp =
              execution?.executed_at ?? request.decided_at ?? request.created_at;

            const isExportSuccess =
              execution?.action_type === 'export_file' &&
              execution.execution_status === 'success' &&
              Boolean(execution.business_asset_id);
            const exportFormat: 'pdf' | 'html' =
              isAsset && snapshot.asset_type === 'proposal_pdf' ? 'pdf' : 'html';

            const isPublishSuccess =
              execution?.action_type === 'publish_portfolio' &&
              execution.execution_status === 'success';
            const isLegacyPublicUrl =
              isPublishSuccess &&
              isLegacyPublishedPortfolioUrl(execution.published_url);
            const publicUrl =
              isPublishSuccess && !isLegacyPublicUrl
                ? resolvePublicPortfolioUrl(
                    execution.published_url,
                    execution.business_asset_id ?? request.target_entity_id,
                  )
                : null;

            const isEmailSuccess =
              execution?.action_type === 'send_email' &&
              execution.execution_status === 'success';

            const assetTitle = isAsset ? snapshot.title : 'Rencana Bisnis';

            return (
              <li
                key={request.id}
                className="flex flex-col gap-3 rounded-lg border-2 border-slate-900 bg-[#FAF6EE] px-4 py-3 sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="min-w-0 space-y-1">
                  <p className="text-sm font-extrabold text-slate-950">
                    {getApprovalHeading(request)}
                  </p>
                  <p className="break-words text-xs text-slate-600">
                    <span className="font-mono">{request.action_type}</span> ·{' '}
                    Tingkat {request.approval_level} · {formatStamp(timestamp)}
                  </p>

                  {isEmailSuccess && execution.recipient_email && (
                    <p className="break-all text-xs text-slate-700">
                      Terkirim ke: <strong>{execution.recipient_email}</strong>
                      {execution.is_demo_mode && ' · Mode Demo (dialihkan)'}
                    </p>
                  )}

                  {isLegacyPublicUrl && (
                    <p className="text-xs text-slate-600">
                      Tautan arsip lama tidak tersedia (dipublikasikan sebelum
                      viewer publik baru aktif).
                    </p>
                  )}

                  {request.revision_notes && (
                    <p className="break-words text-xs text-slate-700">
                      Catatan: “{request.revision_notes}”
                    </p>
                  )}

                  {execution?.error_message && (
                    <p className="break-words text-xs font-semibold text-red-700">
                      Gagal: {execution.error_message}
                    </p>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-2 sm:justify-end">
                  {isExportSuccess && execution.business_asset_id && (
                    <Button
                      loading={downloadingAssetId === execution.business_asset_id}
                      disabled={
                        locked &&
                        downloadingAssetId !== execution.business_asset_id
                      }
                      onClick={() =>
                        onDownload(
                          execution.business_asset_id as string,
                          assetTitle,
                          exportFormat,
                        )
                      }
                      className="text-xs"
                    >
                      Unduh {exportFormat.toUpperCase()}
                    </Button>
                  )}

                  {publicUrl && (
                    <a
                      href={publicUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center justify-center rounded-xl border-2 border-slate-900 bg-[#0A84FF] px-3 py-2 text-xs font-extrabold text-white shadow-[2px_2px_0px_#0f172a] transition-transform hover:-translate-y-0.5 active:translate-y-0"
                    >
                      Buka Portofolio Publik ↗
                    </a>
                  )}

                  <Badge tone={badge.tone} className="whitespace-nowrap px-3 py-1">
                    {badge.label}
                  </Badge>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </Card>
  );
}