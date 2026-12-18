import { useEffect, useRef, useState } from 'react';
import { SIMULATOR_LIMITS } from '../constants/tiers';
import { useAuth } from '../context/useAuth';
import { pricingService } from '../services/pricingService';
import type { BusinessPlan, PlanDraft, PlanLoadResult, TierId } from '../types/businessPlan';
import type { ActionResult } from '../types/skill';
import { calculateIncome, monthlyHoursPerClient } from '../utils/calculatePricing';

const toDraft = (p: BusinessPlan): PlanDraft => ({
  selectedTier: p.selectedTier,
  checklist: p.checklist,
  hoursPerWeek: p.hoursPerWeek,
  clientsPerMonth: p.clientsPerMonth,
});
const draftKey = (userId: string) => `sb_plan_draft_${userId}`;

function readDraft(userId: string, plan: BusinessPlan): PlanDraft | null {
  try {
    const raw = localStorage.getItem(draftKey(userId));
    if (!raw) return null;
    const draft = JSON.parse(raw) as PlanDraft;
    if (
      !plan.tiers.some((tier) => tier.id === draft.selectedTier) ||
      !Array.isArray(draft.checklist) ||
      !Number.isFinite(draft.hoursPerWeek) ||
      !Number.isFinite(draft.clientsPerMonth)
    ) return null;
    return draft;
  } catch {
    return null;
  }
}

/** Seluruh logika halaman Business Plan: muat, edit draf, simulasi harga, simpan. */
export function usePricingSimulator() {
  const { user } = useAuth();
  const userId = user?.id ?? 'guest';
  const isDemo = !!user?.isDemo;

  const [result, setResult] = useState<PlanLoadResult | null>(null);
  const [draft, setDraft] = useState<PlanDraft | null>(null);
  const [error, setError] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [saving, setSaving] = useState(false);
  const [toolStatus, setToolStatus] = useState<'running' | 'success'>('success');
  const timer = useRef<number | undefined>(undefined);

  useEffect(() => {
    let alive = true;
    pricingService
      .load(userId, isDemo)
      .then((r) => {
        if (!alive) return;
        setResult(r);
        if (r.status === 'ready') setDraft(readDraft(userId, r.plan) ?? toDraft(r.plan));
      })
      .catch(() => {
        if (alive) setError(true);
      });
    return () => {
      alive = false;
    };
  }, [userId, isDemo, attempt]);

  useEffect(() => () => window.clearTimeout(timer.current), []);

  const reload = () => {
    setResult(null);
    setDraft(null);
    setError(false);
    setAttempt((a) => a + 1);
  };

  const clearDraft = () => {
    try {
      localStorage.removeItem(draftKey(userId));
    } catch {
      // Draft remains available in the current page state.
    }
  };

  const plan = result?.status === 'ready' ? result.plan : null;
  const incomeTarget = result?.status === 'ready' ? result.incomeTarget : 0;
  const tier = plan && draft ? plan.tiers.find((t) => t.id === draft.selectedTier) ?? null : null;
  const income = tier && draft ? calculateIncome(tier.price, draft.clientsPerMonth) : 0;
  const dirty = !!plan && !!draft && JSON.stringify(draft) !== JSON.stringify(toDraft(plan));

  /** Menandai "tool" sedang menghitung ulang sebentar setiap simulasi berubah */
  const touchTool = () => {
    setToolStatus('running');
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => setToolStatus('success'), 500);
  };
  const patch = (p: Partial<PlanDraft>, recalc = true) => {
    setDraft((d) => {
      if (!d) return d;
      const next = { ...d, ...p };
      try {
        localStorage.setItem(draftKey(userId), JSON.stringify(next));
      } catch {
        // Keep the draft editable if browser storage is unavailable.
      }
      return next;
    });
    if (recalc) touchTool();
  };

  const clamp = (n: number, { min, max }: { min: number; max: number }) => Math.min(max, Math.max(min, Math.round(n)));

  const save = async (): Promise<ActionResult> => {
    if (!plan || !draft) return { ok: false, message: 'Rencana belum siap disimpan.' };
    setSaving(true);
    try {
      const next: BusinessPlan = { ...plan, ...draft, version: plan.version + 1 };
      await pricingService.save(userId, next);
      setResult((r) => (r && r.status === 'ready' ? { ...r, plan: next } : r));
      clearDraft();
      return { ok: true, message: `Rencana disimpan (v${next.version}).` };
    } catch {
      return { ok: false, message: 'Gagal menyimpan rencana. Coba lagi.' };
    } finally {
      setSaving(false);
    }
  };

  return {
    loading: result === null && !error,
    error,
    status: result?.status ?? null,
    plan,
    draft,
    tier,
    income,
    incomeTarget,
    hoursPerClient: draft ? monthlyHoursPerClient(draft.hoursPerWeek, draft.clientsPerMonth) : 0,
    dirty,
    saving,
    toolStatus,
    selectTier: (id: TierId) => patch({ selectedTier: id }),
    setHours: (n: number) => patch({ hoursPerWeek: clamp(n, SIMULATOR_LIMITS.hours) }),
    setClients: (n: number) => patch({ clientsPerMonth: clamp(n, SIMULATOR_LIMITS.clients) }),
    toggleItem: (id: string) =>
      draft && patch({ checklist: draft.checklist.map((c) => (c.id === id ? { ...c, done: !c.done } : c)) }, false),
    revert: () => {
      if (!plan) return;
      setDraft(toDraft(plan));
      clearDraft();
    },
    save,
    reload,
  };
}