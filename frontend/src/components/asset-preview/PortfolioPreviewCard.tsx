import { useAssetEditor } from '../../hooks/useAssetEditor';
import { validateAsset } from '../../services/assetService';
import type { PortfolioAsset, RequestStatus } from '../../types/asset';
import type { ActionResult } from '../../types/skill';
import Badge from '../ui/Badge';
import Card from '../ui/Card';
import Input from '../ui/Input';
import AssetActions from './AssetActions';

interface Props {
  asset: PortfolioAsset;
  status: RequestStatus;
  index: number;
  onSave: (a: PortfolioAsset) => Promise<ActionResult>;
  onRequest: () => void;
  onPreview: () => void;
}

export default function PortfolioPreviewCard({ asset, status, index, onSave, onRequest, onPreview }: Props) {
  const ed = useAssetEditor(asset, validateAsset, onSave);
  const d = ed.draft;

  return (
    <Card
      title="Portofolio (HTML)"
      tone="blue"
      index={index}
      className="h-full"
      badge={<Badge>Draf v{asset.version}</Badge>}
    >
      {ed.editing ? (
        <div className="mb-5 space-y-4">
          <Input label="Nama" value={d.name} onChange={(e) => ed.change({ name: e.target.value })} error={ed.errors.name} />
          <Input
            label="Tagline"
            value={d.tagline}
            onChange={(e) => ed.change({ tagline: e.target.value })}
            error={ed.errors.tagline}
          />
          <Input
            label="Proyek"
            value={d.projects}
            onChange={(e) => ed.change({ projects: e.target.value })}
            error={ed.errors.projects}
            hint="Pisahkan dengan titik tengah (·) atau koma."
          />
        </div>
      ) : (
        <div className="mb-5">
          <h3 className="text-2xl font-extrabold tracking-tight text-slate-950">{asset.name}</h3>
          <p className="mt-0.5 text-sm text-slate-800">{asset.tagline}</p>
          <hr className="my-3 border-t border-slate-300" />
          <p className="text-sm text-slate-800">Proyek: {asset.projects}</p>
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
        requestLabel="Ajukan Publikasi →"
        onEdit={ed.start}
        onCancel={ed.cancel}
        onSave={ed.save}
        onRequest={onRequest}
      />
    </Card>
  );
}