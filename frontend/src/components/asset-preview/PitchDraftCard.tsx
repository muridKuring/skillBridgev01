import type { ReactNode } from 'react';
import { useAssetEditor } from '../../hooks/useAssetEditor';
import { validateAsset } from '../../services/assetService';
import type { PitchAsset, RequestStatus } from '../../types/asset';
import type { ActionResult } from '../../types/skill';
import { cn } from '../../utils/cn';
import Badge from '../ui/Badge';
import Card from '../ui/Card';
import Input from '../ui/Input';
import Textarea from '../ui/Textarea';
import AssetActions from './AssetActions';

function ReadField({ label, children, empty }: { label: string; children: string; empty?: boolean }) {
  return (
    <div>
      <p className="mb-1.5 text-xs font-bold text-slate-950">{label}</p>
      <div
        className={cn(
          'min-h-[2.75rem] whitespace-pre-line rounded-lg border-2 border-slate-900 bg-[#FAF6EE] px-3.5 py-2.5 text-sm',
          empty ? 'italic text-slate-500' : 'text-slate-950',
        )}
      >
        {children}
      </div>
    </div>
  );
}

interface Props {
  asset: PitchAsset;
  status: RequestStatus;
  index: number;
  onSave: (a: PitchAsset) => Promise<ActionResult>;
  onRequest: () => void;
  onPreview: () => void;
}

export default function PitchDraftCard({ asset, status, index, onSave, onRequest, onPreview }: Props) {
  const ed = useAssetEditor(asset, validateAsset, onSave);
  const d = ed.draft;
  const body: ReactNode = ed.editing ? (
    <div className="mb-5 space-y-4">
      <Input
        label="Penerima"
        type="email"
        value={d.to}
        onChange={(e) => ed.change({ to: e.target.value })}
        error={ed.errors.to}
        placeholder="nama@usaha.com"
      />
      <Input label="Subjek" value={d.subject} onChange={(e) => ed.change({ subject: e.target.value })} error={ed.errors.subject} />
      <Textarea label="Pesan" value={d.message} onChange={(e) => ed.change({ message: e.target.value })} error={ed.errors.message} />
    </div>
  ) : (
    <div className="mb-5 space-y-3">
      <ReadField label="Penerima" empty={!asset.to}>
        {asset.to || 'Belum diisi. Klik Edit untuk menambahkan.'}
      </ReadField>
      <ReadField label="Subjek">{asset.subject}</ReadField>
      <ReadField label="Pesan">{asset.message}</ReadField>
      <button
        type="button"
        onClick={onPreview}
        className="cursor-pointer text-xs font-extrabold text-slate-950 underline underline-offset-4 hover:text-[#0A84FF]"
      >
        Pratinjau penuh
      </button>
    </div>
  );

  return (
    <Card title="Draf Pitch" tone="yellow" index={index} className="h-full" badge={<Badge>Draf v{asset.version}</Badge>}>
      {body}
      <AssetActions
        editing={ed.editing}
        saving={ed.saving}
        dirty={ed.dirty}
        status={status}
        requestLabel="Ajukan Kirim →"
        onEdit={ed.start}
        onCancel={ed.cancel}
        onSave={ed.save}
        onRequest={onRequest}
      />
    </Card>
  );
}