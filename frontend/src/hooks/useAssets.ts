import { useEffect, useState } from 'react';
import { useAuth } from '../context/useAuth';
import { ASSET_LABEL, assetService, validateAsset } from '../services/assetService';
import type { Asset, AssetBundle, AssetKind, AssetLoadResult, RequestStatus } from '../types/asset';
import type { ActionResult } from '../types/skill';

/** Data halaman Asset Preview: muat aset, simpan draf, ajukan ke Approval Center. */
export function useAssets() {
  const { user } = useAuth();
  const userId = user?.id ?? 'guest';
  const isDemo = !!user?.isDemo;
  const ownerName = user?.fullName ?? 'Pengguna';

  const [result, setResult] = useState<AssetLoadResult | null>(null);
  const [error, setError] = useState(false);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let alive = true;
    assetService
      .load(userId, isDemo, ownerName)
      .then((r) => {
        if (alive) setResult(r);
      })
      .catch(() => {
        if (alive) setError(true);
      });
    return () => {
      alive = false;
    };
  }, [userId, isDemo, ownerName, attempt]);

  const reload = () => {
    setResult(null);
    setError(false);
    setAttempt((a) => a + 1);
  };

  const ready = result?.status === 'ready' ? result : null;

  const statusOf = (kind: AssetKind): RequestStatus => {
    const req = ready?.requests[kind];
    if (!req || !ready) return 'none';
    return req.version === ready.assets[kind].version ? 'pending' : 'stale';
  };

  /** Menyimpan draf; versi naik satu */
  const saveAsset = async (next: Asset): Promise<ActionResult> => {
    if (!ready) return { ok: false, message: 'Aset belum siap disimpan.' };
    const updated = { ...next, version: ready.assets[next.kind].version + 1 } as Asset;
    const bundle = { ...ready.assets, [next.kind]: updated } as AssetBundle;
    try {
      await assetService.saveAssets(userId, bundle);
      setResult({ ...ready, assets: bundle });
      return { ok: true, message: `Draf ${ASSET_LABEL[next.kind]} disimpan (v${updated.version}).` };
    } catch {
      return { ok: false, message: 'Gagal menyimpan draf. Coba lagi.' };
    }
  };

  /** Mengajukan aset ke Approval Center. Belum ada yang diekspor, dipublikasikan, atau dikirim. */
  const requestApproval = (kind: AssetKind): ActionResult => {
    if (!ready) return { ok: false, message: 'Aset belum siap diajukan.' };
    const errors = validateAsset(ready.assets[kind]);
    if (Object.keys(errors).length > 0) {
      return {
        ok: false,
        message: errors.to ? 'Isi email penerima yang valid dulu (klik Edit).' : 'Lengkapi isi draf dulu (klik Edit).',
      };
    }
    const requests = {
      ...ready.requests,
      [kind]: { kind, version: ready.assets[kind].version, requestedAt: new Date().toISOString() },
    };
    assetService.saveRequests(userId, requests);
    setResult({ ...ready, requests });
    return {
      ok: true,
      message:
        kind === 'pitch'
          ? 'Diajukan ke Approval Center. Email baru terkirim setelah kamu menyetujuinya.'
          : 'Diajukan ke Approval Center. Belum ada yang diekspor atau dipublikasikan.',
    };
  };

  return {
    loading: result === null && !error,
    error,
    noPlan: result?.status === 'no-plan',
    bundle: ready?.assets ?? null,
    statusOf,
    saveAsset,
    requestApproval,
    reload,
  };
}