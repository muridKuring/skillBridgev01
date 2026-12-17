import type { PitchAsset } from '../../types/asset';
import type { EmailQuota } from '../../types/approval';
import { cn } from '../../utils/cn';

interface EmailPitchPreviewProps {
  pitch: PitchAsset;
  quota: EmailQuota;
}

/** Ringkasan email yang akan dikirim, termasuk batas harian. */
export default function EmailPitchPreview({ pitch, quota }: EmailPitchPreviewProps) {
  const full = quota.sent >= quota.limit;
  return (
    <div className="rounded-lg border-2 border-slate-900 bg-[#FAF6EE] p-4 text-sm text-slate-950">
      <div className="flex flex-wrap items-start justify-between gap-x-4 gap-y-1">
        <p className="min-w-0 break-all">
          <strong>Penerima:</strong> {pitch.to}
        </p>
        <p className={cn('text-xs font-bold', full && 'text-red-700')}>
          Batas harian: {quota.sent}/{quota.limit}
        </p>
      </div>
      <p className="mt-1.5">
        <strong>Subjek:</strong> {pitch.subject}
      </p>
      <hr className="my-3 border-t border-slate-900" />
      <p className="whitespace-pre-line">{pitch.message}</p>
    </div>
  );
}