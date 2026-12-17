import { useAssetEditor } from '../../hooks/useAssetEditor';
import { validateAsset } from '../../services/assetService';
import type { ProposalAsset, RequestStatus } from '../../types/asset';
import type { ActionResult } from '../../types/skill';
import Badge from '../ui/Badge';
import Card from '../ui/Card';
import Input from '../ui/Input';
import Textarea from '../ui/Textarea';
import AssetActions from './AssetActions';

interface Props {
  asset: ProposalAsset;
  status: RequestStatus;
  index: number;
  onSave: (a: ProposalAsset) => Promise<ActionResult>;
  onRequest: () => void;
  onPreview: () => void;
}

export default function ProposalPreviewCard({ asset, status, index, onSave, onRequest, onPreview }: Props) {
  const ed = useAssetEditor(asset, validateAsset, onSave);
  const d = ed.draft;

  return (
    <Card
      title="Proposal (PDF)"
      index={index}
      className="h-full"
      badge={<Badge tone="blue">Draf v{asset.version}</Badge>}
    >
      {ed.editing ? (
        <div className="mb-5 space-y-4">
          <Input label="Judul" value={d.title} onChange={(e) => ed.change({ title: e.target.value })} error={ed.errors.title} />
          <Textarea
            label="Ringkasan"
            value={d.summary}
            onChange={(e) => ed.change({ summary: e.target.value })}
            error={ed.errors.summary}
            hint="Sebut harga dengan label (ESTIMASI) jika belum ada sumbernya."
          />
        </div>
      ) : (
        <div className="mb-5">
          <h3 className="text-2xl font-extrabold leading-tight tracking-tight text-slate-950">{asset.title}</h3>
          <p className="mt-1 text-sm text-slate-800">{asset.summary}</p>
          <button
            type="button"
            onClick={onPreview}
            className="mt-4 cursor-pointer text-xs font-extrabold text-slate-950 underline underline-offset-4 hover:text-[#0A84FF]"
          >
            Pratinjau penuh
          </button>
        </div>
      )}

      <AssetActions
        editing={ed.editing}
        saving={ed.saving}
        dirty={ed.dirty}
        status={status}
        requestLabel="Ajukan Ekspor →"
        onEdit={ed.start}
        onCancel={ed.cancel}
        onSave={ed.save}
        onRequest={onRequest}
      />
    </Card>
  );
}