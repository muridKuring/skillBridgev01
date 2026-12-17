import { useState } from 'react';
import { Link } from 'react-router-dom';
import type { RequestStatus } from '../../types/asset';
import ApprovalModal from '../ui/ApprovalModal';
import Button from '../ui/Button';

interface AssetActionsProps {
  editing: boolean;
  saving: boolean;
  dirty: boolean;
  status: RequestStatus;
  requestLabel: string;
  onEdit: () => void;
  onCancel: () => void;
  onSave: () => void;
  onRequest: () => void;
}

/** Baris tombol di bawah tiap kartu aset: Edit dan Ajukan, atau Batal dan Simpan Draf saat mengedit. */
export default function AssetActions({
  editing,
  saving,
  dirty,
  status,
  requestLabel,
  onEdit,
  onCancel,
  onSave,
  onRequest,
}: AssetActionsProps) {
  const [confirmCancel, setConfirmCancel] = useState(false);

  return (
    <>
    <div className="mt-auto border-t border-slate-300 pt-4">
      {!editing && status === 'pending' && (
        <p role="status" className="mb-3 text-xs text-slate-700">
          Menunggu persetujuan di{' '}
          <Link to="/approval-center" className="font-extrabold text-slate-950 underline underline-offset-4">
            Pusat Persetujuan
          </Link>
          .
        </p>
      )}
      {!editing && status === 'stale' && (
        <p role="status" className="mb-3 rounded-lg border-2 border-slate-900 bg-[#FFF7CC] px-3 py-2 text-xs font-bold text-slate-900">
          Draf berubah sejak diajukan. Ajukan ulang agar persetujuannya sesuai isi terbaru.
        </p>
      )}

      <div className="grid grid-cols-2 gap-3">
        {editing ? (
          <>
            <Button onClick={() => dirty ? setConfirmCancel(true) : onCancel()} disabled={saving}>
              Batal
            </Button>
            <Button variant="primary" onClick={onSave} loading={saving}>
              Simpan Draf
            </Button>
          </>
        ) : (
          <>
            <Button onClick={onEdit}>Edit</Button>
            <Button variant="primary" onClick={onRequest} disabled={status === 'pending'}>
              {status === 'pending' ? 'Diajukan ✓' : status === 'stale' ? 'Ajukan Ulang →' : requestLabel}
            </Button>
          </>
        )}
      </div>
    </div>
    <ApprovalModal
      open={confirmCancel}
      tone="danger"
      title="Buang perubahan?"
      description="Perubahan yang belum disimpan pada draf ini akan dihapus."
      confirmLabel="Buang perubahan"
      onConfirm={() => {
        onCancel();
        setConfirmCancel(false);
      }}
      onClose={() => setConfirmCancel(false)}
    />
    </>
  );
}