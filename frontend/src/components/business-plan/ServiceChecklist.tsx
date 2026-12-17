import { TOOL } from '../../constants/toolNames';
import type { ChecklistItem } from '../../types/businessPlan';
import Button from '../ui/Button';
import Card from '../ui/Card';
import Checkbox from '../ui/Checkbox';
import ProgressBar from '../ui/ProgressBar';
import ToolResultChip from './ToolResultChip';

interface ServiceChecklistProps {
  target: string;
  scope: string;
  checklist: ChecklistItem[];
  toolStatus: 'running' | 'success';
  dirty: boolean;
  saving: boolean;
  onToggle: (id: string) => void;
  onSave: () => void;
  onRevert: () => void;
}

export default function ServiceChecklist({
  target,
  scope,
  checklist,
  toolStatus,
  dirty,
  saving,
  onToggle,
  onSave,
  onRevert,
}: ServiceChecklistProps) {
  const done = checklist.filter((c) => c.done).length;

  return (
    <Card title="Layanan & Checklist" index={3}>
      <dl className="grid gap-4 sm:grid-cols-2">
        <div>
          <dt className="text-xs font-bold text-slate-950">Target</dt>
          <dd className="mt-0.5 text-sm text-slate-800">{target}</dd>
        </div>
        <div>
          <dt className="text-xs font-bold text-slate-950">Ruang lingkup</dt>
          <dd className="mt-0.5 text-sm text-slate-800">{scope}</dd>
        </div>
      </dl>

      <hr className="my-4 border-t border-slate-300" />

      <ul className="space-y-3">
        {checklist.map((c) => (
          <li key={c.id}>
            <Checkbox checked={c.done} label={c.label} onChange={() => onToggle(c.id)} />
          </li>
        ))}
      </ul>

      <ProgressBar
        className="mt-4"
        label={`Kesiapan: ${done} dari ${checklist.length} langkah`}
        value={(done / checklist.length) * 100}
        tone="blue"
      />

      <div className="mt-4">
        <ToolResultChip tool={TOOL.CALCULATE_SERVICE_PRICING} status={toolStatus} />
      </div>

      <div className="mt-4 flex flex-wrap items-center gap-3 border-t border-slate-300 pt-4">
        <Button variant="primary" onClick={onSave} loading={saving}>
          Simpan Rencana →
        </Button>
        <Button onClick={onRevert} disabled={!dirty || saving} aria-label="Revisi: kembalikan ke versi tersimpan">
          Revisi
        </Button>
        {!dirty && (
          <Button variant="info" size="sm" to="/asset-preview" className="sm:ml-auto">
            Lanjut ke Pratinjau Aset →
          </Button>
        )}
        {dirty && (
          <p className="text-xs font-bold text-slate-600 sm:ml-auto" aria-live="polite">
            ● Perubahan belum disimpan
          </p>
        )}
      </div>
    </Card>
  );
}