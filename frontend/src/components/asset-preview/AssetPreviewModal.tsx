import { useState, type ReactNode } from 'react';
import {
  ASSET_TYPE_LABELS,
  WORKFLOW_ITEM_STATUS_LABELS,
} from '../../constants/labels';
import { assetService } from '../../services/assetService';
import type { Asset, BusinessAssetDTO } from '../../types/asset';
import Button from '../ui/Button';
import Modal from '../ui/Modal';

function escapeHtml(value: string): string {
  return value
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

function wrapHtmlDocument(rawHtml: string, title: string): string {
  const isFullDoc =
    /<!doctype\s+html/i.test(rawHtml) || /<html[\s>]/i.test(rawHtml);
  if (isFullDoc) return rawHtml;

  return `<!doctype html>
<html lang="id">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <title>${escapeHtml(title || 'Portofolio SkillBridge')}</title>
    <style>
      body {
        font-family: system-ui, -apple-system, sans-serif;
        color: #0f172a;
        background: #ffffff;
        margin: 0;
        padding: 24px;
        line-height: 1.6;
      }
    </style>
  </head>
  <body>${rawHtml}</body>
</html>`;
}

function renderInlineBold(text: string): ReactNode[] {
  const parts = text.split(/(\*\*[^*]+\*\*)/g);
  return parts.map((part, idx) => {
    if (part.startsWith('**') && part.endsWith('**') && part.length > 4) {
      return (
        <strong key={idx} className="font-extrabold text-slate-950">
          {part.slice(2, -2)}
        </strong>
      );
    }
    return <span key={idx}>{part}</span>;
  });
}

function MarkdownPreview({ content }: { content: string }) {
  const lines = content.replace(/\r\n/g, '\n').split('\n');
  const blocks: ReactNode[] = [];
  let listItems: string[] = [];

  const flushList = (keySeed: number) => {
    if (listItems.length === 0) return;
    blocks.push(
      <ul key={`ul-${keySeed}`} className="list-disc space-y-1.5 pl-5 text-sm text-slate-800">
        {listItems.map((item, idx) => (
          <li key={idx}>{renderInlineBold(item)}</li>
        ))}
      </ul>,
    );
    listItems = [];
  };

  lines.forEach((rawLine, idx) => {
    const line = rawLine.trim();
    if (!line) {
      flushList(idx);
      return;
    }

    if (line.startsWith('### ')) {
      flushList(idx);
      blocks.push(
        <h4 key={`h3-${idx}`} className="pt-2 text-base font-extrabold text-slate-950">
          {renderInlineBold(line.slice(4))}
        </h4>,
      );
      return;
    }
    if (line.startsWith('## ')) {
      flushList(idx);
      blocks.push(
        <h3 key={`h2-${idx}`} className="pt-3 text-lg font-extrabold text-slate-950">
          {renderInlineBold(line.slice(3))}
        </h3>,
      );
      return;
    }
    if (line.startsWith('# ')) {
      flushList(idx);
      blocks.push(
        <h2 key={`h1-${idx}`} className="pt-1 text-xl font-extrabold tracking-tight text-slate-950">
          {renderInlineBold(line.slice(2))}
        </h2>,
      );
      return;
    }

    if (/^[-*]\s+/.test(line)) {
      listItems.push(line.replace(/^[-*]\s+/, ''));
      return;
    }

    flushList(idx);
    blocks.push(
      <p key={`p-${idx}`} className="text-sm leading-relaxed text-slate-800">
        {renderInlineBold(line)}
      </p>,
    );
  });

  flushList(lines.length);
  return <div className="space-y-2.5">{blocks}</div>;
}

function PortfolioPreviewBody({ asset }: { asset: BusinessAssetDTO }) {
  const [showSource, setShowSource] = useState(false);
  const isPublished = asset.status === 'published';
  const publicUrl = assetService.getPublicPortfolioUrl(asset.id);

  if (isPublished) {
    return (
      <div className="overflow-hidden rounded-xl border-2 border-slate-900 bg-white">
        <div
          className="flex items-center gap-1.5 border-b-2 border-slate-900 bg-slate-100 px-3 py-2"
          aria-hidden="true"
        >
          {['bg-[#FF2D20]', 'bg-[#FFD600]', 'bg-green-400'].map((c) => (
            <span
              key={c}
              className={`h-2.5 w-2.5 rounded-full border border-slate-900 ${c}`}
            />
          ))}
        </div>
        <div className="space-y-4 p-6 text-center">
          <h3 className="text-2xl font-extrabold tracking-tight text-slate-950">
            {asset.title}
          </h3>
          <p className="mx-auto max-w-lg text-sm text-slate-700">
            Portofolio ini sudah dipublikasikan di viewer publik SkillBridge
            dengan proteksi CSP sandbox sehingga aman dibuka langsung di tab
            baru.
          </p>
          <p className="break-all rounded-lg border-2 border-slate-900 bg-[#FAF6EE] px-3 py-2 font-mono text-xs text-slate-900">
            {publicUrl}
          </p>
          <div className="flex flex-wrap justify-center gap-3">
            <a
              href={publicUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center justify-center rounded-xl border-2 border-slate-900 bg-[#0A84FF] px-5 py-2.5 text-sm font-extrabold text-white shadow-[3px_3px_0px_#0f172a] transition-transform hover:-translate-y-0.5 active:translate-y-0"
            >
              Buka Portofolio Publik ↗
            </a>
            <Button onClick={() => setShowSource((v) => !v)}>
              {showSource ? 'Sembunyikan Kode HTML' : 'Lihat Kode HTML'}
            </Button>
          </div>
          {showSource && (
            <pre className="max-h-72 overflow-auto rounded-lg border-2 border-slate-900 bg-slate-950 p-4 text-left font-mono text-xs text-slate-100">
              <code>{asset.content_body}</code>
            </pre>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-xs text-slate-700">
          Pratinjau draf dijalankan dalam sandbox terisolasi (skrip dimatikan).
          Tautan publik tab baru aktif setelah disetujui &amp; dipublikasikan.
        </p>
        <button
          type="button"
          onClick={() => setShowSource((v) => !v)}
          className="cursor-pointer text-xs font-extrabold text-slate-950 underline underline-offset-4 hover:text-[#0A84FF]"
        >
          {showSource ? 'Lihat Pratinjau Visual' : 'Lihat Kode HTML'}
        </button>
      </div>

      {showSource ? (
        <pre className="max-h-[440px] overflow-auto rounded-xl border-2 border-slate-900 bg-slate-950 p-4 font-mono text-xs text-slate-100">
          <code>{asset.content_body}</code>
        </pre>
      ) : (
        <div className="overflow-hidden rounded-xl border-2 border-slate-900 bg-white">
          <div
            className="flex items-center gap-1.5 border-b-2 border-slate-900 bg-slate-100 px-3 py-2"
            aria-hidden="true"
          >
            {['bg-[#FF2D20]', 'bg-[#FFD600]', 'bg-green-400'].map((c) => (
              <span
                key={c}
                className={`h-2.5 w-2.5 rounded-full border border-slate-900 ${c}`}
              />
            ))}
          </div>
          <iframe
            sandbox=""
            referrerPolicy="no-referrer"
            title={`Pratinjau ${asset.title}`}
            srcDoc={wrapHtmlDocument(asset.content_body, asset.title)}
            className="h-[440px] w-full bg-white"
          />
        </div>
      )}
    </div>
  );
}

/** @deprecated Kompatibilitas sementara untuk ApprovalCard.tsx hingga Tahap 6. */
const LEGACY_TITLE = {
  portfolio: 'Pratinjau Portofolio',
  proposal: 'Pratinjau Proposal',
  pitch: 'Pratinjau Email Pitch',
};

const splitProjects = (s: string) =>
  s
    .split(/[·,;]/)
    .map((p) => p.trim())
    .filter(Boolean);

function isBusinessAssetDTO(
  asset: BusinessAssetDTO | Asset,
): asset is BusinessAssetDTO {
  return 'asset_type' in asset;
}

function LegacyPreviewBody({ asset }: { asset: Asset }) {
  switch (asset.kind) {
    case 'portfolio':
      return (
        <div className="overflow-hidden rounded-lg border-2 border-slate-900">
          <div
            className="flex items-center gap-1.5 border-b-2 border-slate-900 bg-slate-100 px-3 py-2"
            aria-hidden="true"
          >
            {['bg-[#FF2D20]', 'bg-[#FFD600]', 'bg-green-400'].map((c) => (
              <span
                key={c}
                className={`h-2.5 w-2.5 rounded-full border border-slate-900 ${c}`}
              />
            ))}
          </div>
          <div className="bg-white p-6 text-center">
            <h3 className="text-3xl font-extrabold tracking-tight text-slate-950">
              {asset.name}
            </h3>
            <p className="mt-1 text-sm text-slate-700">{asset.tagline}</p>
            <ul className="mt-5 grid gap-2 sm:grid-cols-2">
              {splitProjects(asset.projects).map((p) => (
                <li
                  key={p}
                  className="rounded-lg border-2 border-slate-900 bg-[#FAF6EE] px-3 py-4 text-sm font-bold text-slate-950"
                >
                  {p}
                </li>
              ))}
            </ul>
          </div>
        </div>
      );
    case 'proposal':
      return (
        <div className="rounded-lg border-2 border-slate-900 bg-white p-6">
          <p className="font-mono text-[10px] tracking-widest text-slate-600">
            PROPOSAL / DRAF v{asset.version}
          </p>
          <h3 className="mt-1 text-2xl font-extrabold tracking-tight text-slate-950">
            {asset.title}
          </h3>
          <p className="mt-3 text-sm text-slate-800">{asset.summary}</p>
          <hr className="my-4 border-t border-slate-300" />
          <p className="text-xs text-slate-600">
            Semua harga berlabel ESTIMASI sampai ada sumbernya.
          </p>
        </div>
      );
    case 'pitch':
      return (
        <div className="rounded-lg border-2 border-slate-900 bg-white p-5">
          <dl className="space-y-1 text-sm">
            <div className="flex gap-2">
              <dt className="w-16 shrink-0 font-bold text-slate-950">Kepada</dt>
              <dd className="break-all text-slate-800">
                {asset.to || 'Belum diisi'}
              </dd>
            </div>
            <div className="flex gap-2">
              <dt className="w-16 shrink-0 font-bold text-slate-950">Subjek</dt>
              <dd className="text-slate-800">{asset.subject}</dd>
            </div>
          </dl>
          <hr className="my-3 border-t border-slate-300" />
          <p className="whitespace-pre-line text-sm text-slate-900">
            {asset.message}
          </p>
        </div>
      );
  }
}

interface AssetPreviewModalProps {
  asset: BusinessAssetDTO | Asset | null;
  downloading?: boolean;
  onDownload?: (asset: BusinessAssetDTO) => void;
  onClose: () => void;
}

export default function AssetPreviewModal({
  asset,
  downloading = false,
  onDownload,
  onClose,
}: AssetPreviewModalProps) {
  if (!asset) return null;

  if (!isBusinessAssetDTO(asset)) {
    return (
      <Modal
        open
        size="lg"
        title={LEGACY_TITLE[asset.kind]}
        onClose={onClose}
        footer={
          <Button variant="primary" onClick={onClose}>
            Tutup
          </Button>
        }
      >
        <p className="mb-4 rounded-lg border-2 border-slate-900 bg-[#FFF7CC] px-3 py-2 text-xs font-bold text-slate-900">
          DRAF · belum dipublikasikan, diekspor, atau dikirim.
        </p>
        <LegacyPreviewBody asset={asset} />
      </Modal>
    );
  }

  const isPortfolio = asset.asset_type === 'portfolio_html';
  const isProposal = asset.asset_type === 'proposal_pdf';
  const isPublishedPortfolio = isPortfolio && asset.status === 'published';
  const canDownload =
    Boolean(onDownload) &&
    (isPortfolio || isProposal) &&
    (Boolean(asset.file_url) || isPublishedPortfolio);

  return (
    <Modal
      open
      size="lg"
      tone={isPortfolio ? 'blue' : 'yellow'}
      title={`Pratinjau ${ASSET_TYPE_LABELS[asset.asset_type]}`}
      onClose={onClose}
      footer={
        <>
          {canDownload && onDownload && (
            <Button loading={downloading} onClick={() => onDownload(asset)}>
              {isPortfolio ? 'Unduh HTML' : 'Unduh PDF'}
            </Button>
          )}
          <Button variant="primary" onClick={onClose}>
            Tutup
          </Button>
        </>
      }
    >
      <p className="mb-4 rounded-lg border-2 border-slate-900 bg-[#FFF7CC] px-3 py-2 text-xs font-bold text-slate-900">
        {WORKFLOW_ITEM_STATUS_LABELS[asset.status]} · v{asset.version_number}
        {asset.status === 'published'
          ? ' · Aktif di viewer publik'
          : ' · Belum dipublikasikan, diekspor, atau dikirim kecuali sudah dieksekusi di Pusat Persetujuan.'}
      </p>

      {isPortfolio && (
        <PortfolioPreviewBody
          key={`${asset.id}:${asset.version_number}:${asset.status}`}
          asset={asset}
        />
      )}

      {isProposal && (
        <div className="rounded-xl border-2 border-slate-900 bg-white p-6">
          <p className="font-mono text-[10px] tracking-widest text-slate-600">
            PROPOSAL / v{asset.version_number}
          </p>
          <h3 className="mt-1 text-2xl font-extrabold tracking-tight text-slate-950">
            {asset.title}
          </h3>
          <hr className="my-4 border-t border-slate-300" />
          <MarkdownPreview content={asset.content_body} />
          <hr className="my-4 border-t border-slate-300" />
          <p className="text-xs text-slate-600">
            Saat diekspor ke PDF di Pusat Persetujuan, rincian paket layanan
            dari rencana bisnis aktif akan dilampirkan otomatis.
          </p>
        </div>
      )}

      {asset.asset_type === 'pitch_draft' && (
        <div className="rounded-xl border-2 border-slate-900 bg-white p-5">
          <dl className="space-y-1.5 text-sm">
            <div className="flex gap-2">
              <dt className="w-20 shrink-0 font-bold text-slate-950">
                Penerima
              </dt>
              <dd className="italic text-slate-600">
                Ditentukan saat mengajukan kirim email
              </dd>
            </div>
            <div className="flex gap-2">
              <dt className="w-20 shrink-0 font-bold text-slate-950">Subjek</dt>
              <dd className="font-bold text-slate-900">{asset.title}</dd>
            </div>
          </dl>
          <hr className="my-3 border-t border-slate-300" />
          <p className="whitespace-pre-line text-sm leading-relaxed text-slate-900">
            {asset.content_body}
          </p>
        </div>
      )}
    </Modal>
  );
}