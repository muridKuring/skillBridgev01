import { useState } from 'react';
import type { Asset } from '../types/asset';
import type { ActionResult } from '../types/skill';

/** Mode edit inline untuk satu kartu aset: draf lokal, validasi, simpan, batal. */
export function useAssetEditor<T extends Asset>(
  asset: T,
  validate: (a: T) => Record<string, string>,
  onSave: (a: T) => Promise<ActionResult>,
) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState<T>(asset);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);

  const start = () => {
    setDraft(asset);
    setErrors({});
    setEditing(true);
  };
  const cancel = () => {
    setEditing(false);
    setErrors({});
  };
  const change = (patch: Partial<T>) => setDraft((d) => ({ ...d, ...patch }) as T);

  const save = async () => {
    const found = validate(draft);
    setErrors(found);
    if (Object.keys(found).length > 0) return;
    setSaving(true);
    try {
      const r = await onSave(draft);
      if (r.ok) setEditing(false);
    } finally {
      setSaving(false);
    }
  };

  return { editing, draft, errors, saving, start, cancel, change, save };
}