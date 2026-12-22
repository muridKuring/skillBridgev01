import type { EmailQuota } from '../../types/approval';
import { cn } from '../../utils/cn';

interface EmailPitchPreviewProps {
  recipientEmail: string;
  recipientName?: string;
  subject: string;
  body: string;
  quota: EmailQuota;
  isDemoMode?: boolean;
}

/** Ringkasan email penawaran dari snapshot pengajuan, lengkap dengan kuota harian UTC. */
export default function EmailPitchPreview({
  recipientEmail,
  recipientName,
  subject,
  body,
  quota,
  isDemoMode = false,
}: EmailPitchPreviewProps) {
  const full = quota.sent >= quota.limit;
  const recipientDisplay = recipientName
    ? `${recipientName} <${recipientEmail}>`
    : recipientEmail;

  return (
    <div className="rounded-lg border-2 border-slate-900 bg-[#FAF6EE] p-4 text-sm text-slate-950">
      <div className="flex flex-wrap items-start justify-between gap-x-4 gap-y-1">
        <p className="min-w-0 break-all">
          <strong>Penerima:</strong> {recipientDisplay}
        </p>
        <p className={cn('text-xs font-bold', full && 'text-red-700')}>
          Kuota hari ini (UTC): {quota.sent}/{quota.limit}
        </p>
      </div>
      <p className="mt-1.5 break-words">
        <strong>Subjek:</strong> {subject}
      </p>
      {isDemoMode && (
        <p className="mt-2 rounded-md border border-slate-900 bg-[#FFF7CC] px-2.5 py-1.5 text-xs font-bold text-slate-900">
          Mode Demo: saat dieksekusi, email dialihkan ke alamat uji server (bukan
          dikirim ke penerima asli).
        </p>
      )}
      <hr className="my-3 border-t border-slate-900" />
      <p className="whitespace-pre-line break-words">{body}</p>
    </div>
  );
}