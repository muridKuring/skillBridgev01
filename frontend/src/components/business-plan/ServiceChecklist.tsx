import { paths } from '../../routes/paths';
import type { BusinessPlanDTO } from '../../types/businessPlan';
import { cn } from '../../utils/cn';
import Button from '../ui/Button';
import Card from '../ui/Card';
import ProgressBar from '../ui/ProgressBar';

interface ServiceChecklistProps {
  plan: BusinessPlanDTO;
  isLocked: boolean;
  dirty: boolean;
  saving: boolean;
  savingChecklistIds: ReadonlySet<string>;
  onToggle: (itemId: string) => void;
  onSave: () => void;
  onRevert: () => void;
  onOpenEdit: () => void;
}

export default function ServiceChecklist({
  plan,
  isLocked,
  dirty,
  saving,
  savingChecklistIds,
  onToggle,
  onSave,
  onRevert,
  onOpenEdit,
}: ServiceChecklistProps) {
  const total = plan.checklist_items.length;
  const done = plan.checklist_items.filter((item) => item.is_completed).length;
  const progressValue = total > 0 ? Math.round((done / total) * 100) : 0;

  return (
    <Card title="Layanan & Checklist" index={3}>
      <div className="space-y-3">
        <div>
          <p className="text-xs font-bold text-slate-950">Deskripsi layanan</p>
          <p className="mt-0.5 text-sm text-slate-800">{plan.service_description}</p>
        </div>

        <dl className="grid gap-4 sm:grid-cols-2">
          <div>
            <dt className="text-xs font-bold text-slate-950">Target klien</dt>
            <dd className="mt-0.5 text-sm text-slate-800">{plan.target_client}</dd>
          </div>
          <div>
            <dt className="text-xs font-bold text-slate-950">Ruang lingkup</dt>
            <dd className="mt-0.5 text-sm text-slate-800">{plan.scope_of_work}</dd>
          </div>
        </dl>
      </div>

      {plan.assumptions_and_estimates.length > 0 && (
        <details className="mt-4 rounded-lg border-2 border-slate-900 bg-[#FAF6EE] px-3 py-2 text-xs text-slate-800">
          <summary className="cursor-pointer font-bold text-slate-950">
            Lihat asumsi & estimasi ({plan.assumptions_and_estimates.length} poin)
          </summary>
          <ul className="mt-2 list-disc space-y-1 pl-4">
            {plan.assumptions_and_estimates.map((item, idx) => (
              <li key={`${plan.id}-asm-${idx}`}>{item}</li>
            ))}
          </ul>
        </details>
      )}

      <hr className="my-4 border-t-2 border-slate-900" />

      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <h3 className="text-xs font-extrabold uppercase tracking-wide text-slate-950">
          Langkah Kerja
        </h3>
        <span className="text-[11px] font-semibold text-slate-600">
          {isLocked ? 'Terkunci (hanya baca)' : 'Tersimpan otomatis saat dicentang'}
        </span>
      </div>

      {total > 0 ? (
        <ul className="space-y-3">
          {plan.checklist_items.map((item) => {
            const isItemSaving = savingChecklistIds.has(item.id);
            const isDisabled = isLocked || isItemSaving;
            return (
              <li key={item.id}>
                <label
                  className={cn(
                    'flex min-h-12 items-start gap-3 rounded-lg border-2 border-slate-900 px-3 py-2.5 text-sm text-slate-900 transition-colors',
                    item.is_completed
                      ? 'bg-[#FFF8D6]'
                      : 'bg-white',
                    isDisabled
                      ? 'cursor-not-allowed opacity-70'
                      : 'cursor-pointer hover:bg-[#FAF6EE]',
                  )}
                >
                  <span className="relative mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center">
                    <input
                      type="checkbox"
                      checked={item.is_completed}
                      disabled={isDisabled}
                      aria-busy={isItemSaving}
                      onChange={() => {
                        if (!isDisabled) onToggle(item.id);
                      }}
                      className="h-5 w-5 appearance-none rounded border-2 border-slate-900 bg-white transition-colors checked:bg-[#FFD600] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0A84FF] focus-visible:ring-offset-2 disabled:cursor-not-allowed"
                    />
                    {item.is_completed && (
                      <svg
                        aria-hidden="true"
                        viewBox="0 0 16 16"
                        className="pointer-events-none absolute h-3.5 w-3.5 text-slate-950"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth={2.5}
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      >
                        <path d="M3.5 8.5L6.5 11.5L12.5 4.5" />
                      </svg>
                    )}
                  </span>
                  <span className="flex flex-1 flex-wrap items-center gap-2">
                    <span className={cn(item.is_completed && 'text-slate-500 line-through')}>
                      {item.title}
                    </span>
                    {isItemSaving && (
                      <span className="text-[11px] font-bold text-[#0A84FF]">
                        Menyimpan…
                      </span>
                    )}
                  </span>
                </label>
              </li>
            );
          })}
        </ul>
      ) : (
        <p className="rounded-lg border border-dashed border-slate-400 bg-slate-50 px-3 py-3 text-xs text-slate-600">
          Belum ada langkah checklist.{' '}
          {isLocked
            ? 'Buat versi revisi baru untuk menambahkan langkah.'
            : 'Klik Edit Detail untuk menambahkan langkah kerja.'}
        </p>
      )}

      <ProgressBar
        className="mt-4"
        label={`Kesiapan: ${done} dari ${total} langkah`}
        value={progressValue}
        tone="blue"
      />

      <div className="mt-4 flex flex-wrap items-center gap-3 border-t-2 border-slate-900 pt-4">
        <Button
          variant="primary"
          onClick={onSave}
          loading={saving}
          disabled={isLocked || !dirty || saving}
        >
          Simpan Simulasi
        </Button>
        <Button
          variant="secondary"
          onClick={onOpenEdit}
          disabled={isLocked || saving}
        >
          Edit Detail
        </Button>
        <Button
          onClick={onRevert}
          disabled={isLocked || !dirty || saving}
          aria-label="Batalkan perubahan simulasi yang belum disimpan"
        >
          Batalkan Perubahan
        </Button>
        {!dirty && (
          <Button variant="info" size="sm" to={paths.assetPreview} className="sm:ml-auto">
            Lanjut ke Pratinjau Aset →
          </Button>
        )}
        {dirty && (
          <p className="text-xs font-bold text-slate-700 sm:ml-auto" aria-live="polite">
            ● Simulasi klien belum disimpan
          </p>
        )}
      </div>
    </Card>
  );
}