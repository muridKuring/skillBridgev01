import { useState } from 'react';
import { useAuth } from '../context/useAuth';
import type { Asset } from '../types/asset';
import type { ActionResult } from '../types/skill';

function readDraft<T extends Asset>(asset: T, storageKey: string, validate: (asset: T) => Record<string, string>) {
  try {
    const raw = localStorage.getItem(storageKey);
    if (!raw) return null;
    const recovered = JSON.parse(raw) as T;
    if (
      recovered.kind !== asset.kind ||
      recovered.version !== asset.version ||
      Object.keys(validate(recovered)).length > 0
    ) {
      localStorage.removeItem(storageKey);
      return null;
    }
    return JSON.stringify(recovered) !== JSON.stringify(asset) ? recovered : null;
  } catch {
    return null;
  }
}

/** Mode edit inline untuk satu kartu aset: draf lokal, validasi, simpan, batal. */
export function useAssetEditor<T extends Asset>(
  asset: T,
  validate: (a: T) => Record<string, string>,
  onSave: (a: T) => Promise<ActionResult>,
) {
  const { user } = useAuth();
  const storageKey = `sb_asset_draft_${user?.id ?? 'guest'}_${asset.kind}`;
  const [recoveredDraft] = useState(() => readDraft(asset, storageKey, validate));
  const [editing, setEditing] = useState(!!recoveredDraft);
  const [draft, setDraft] = useState<T>(recoveredDraft ?? asset);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);

  const start = () => {
    setDraft(asset);
    setErrors({});
    setEditing(true);
  };
  const cancel = () => {
    setEditing(false);
    setDraft(asset);
    setErrors({});
    try {
      localStorage.removeItem(storageKey);
    } catch {
      // Discarding the current edit must still work without browser storage.
    }
  };
  const change = (patch: Partial<T>) => setDraft((current) => {
    const next = { ...current, ...patch } as T;
    try {
      localStorage.setItem(storageKey, JSON.stringify(next));
    } catch {
      // Keep the draft editable if browser storage is unavailable.
    }
    return next;
  });

  const dirty = JSON.stringify(draft) !== JSON.stringify(asset);

  const save = async () => {
    const found = validate(draft);
    setErrors(found);
    if (Object.keys(found).length > 0) return;
    setSaving(true);
    try {
      const r = await onSave(draft);
      if (r.ok) {
        setEditing(false);
        try {
          localStorage.removeItem(storageKey);
        } catch {
          // The saved asset remains authoritative even if cleanup fails.
        }
      }
    } finally {
      setSaving(false);
    }
  };

  return { editing, draft, errors, saving, dirty, start, cancel, change, save };
}