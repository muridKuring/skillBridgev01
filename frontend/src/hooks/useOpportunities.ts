import { useEffect, useState } from 'react';
import { useAuth } from '../context/useAuth';
import { opportunityService } from '../services/opportunityService';
import type { OpportunityData } from '../types/opportunity';

/** Data halaman Opportunities: muat ide, pilih/batalkan pilihan, muat ulang jika gagal. */
export function useOpportunities() {
  const { user } = useAuth();
  const userId = user?.id ?? 'guest';
  const isDemo = !!user?.isDemo;

  const [data, setData] = useState<OpportunityData | null>(null);
  const [error, setError] = useState(false);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let alive = true;
    opportunityService
      .load(userId, isDemo)
      .then((d) => {
        if (alive) setData(d);
      })
      .catch(() => {
        if (alive) setError(true);
      });
    return () => {
      alive = false;
    };
  }, [userId, isDemo, attempt]);

  const reload = () => {
    setData(null);
    setError(false);
    setAttempt((a) => a + 1);
  };

  /** Klik ide yang sama sekali lagi untuk membatalkan pilihan */
  const choose = (id: string) => {
    if (!data) return;
    const next = data.selectedId === id ? null : id;
    opportunityService.select(userId, next);
    setData({ ...data, selectedId: next });
  };

  return {
    loading: data === null && !error,
    error,
    hasAnalysis: data?.hasAnalysis ?? false,
    ideas: data?.ideas ?? [],
    selectedId: data?.selectedId ?? null,
    selected: data?.ideas.find((i) => i.id === data.selectedId) ?? null,
    choose,
    reload,
  };
}