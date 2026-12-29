import { useCallback, useEffect, useState } from 'react';
import { ApiError } from '../services/api';
import { opportunityService } from '../services/opportunityService';
import type { OpportunityData } from '../types/opportunity';
import type { ActionResult } from '../types/skill';

/** Data halaman Peluang: muat dari backend, simpan pilihan ke PostgreSQL, muat ulang. */
export function useOpportunities() {
  const [data, setData] = useState<OpportunityData | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [selectingId, setSelectingId] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let alive = true;
    opportunityService
      .load()
      .then((result) => {
        if (!alive) return;
        setData(result);
        setErrorMessage(null);
      })
      .catch((err: unknown) => {
        if (!alive) return;
        setErrorMessage(
          err instanceof ApiError
            ? err.message
            : 'Riset pasar belum bisa dimuat. Periksa koneksi lalu coba lagi.',
        );
      });

    return () => {
      alive = false;
    };
  }, [attempt]);

  const reload = useCallback(() => {
    setData(null);
    setErrorMessage(null);
    setAttempt((current) => current + 1);
  }, []);

  const choose = useCallback(
    async (id: string): Promise<ActionResult> => {
      if (!data) {
        return { ok: false, message: 'Daftar peluang belum siap.' };
      }
      if (selectingId !== null) {
        return { ok: false, message: 'Sedang menyimpan pilihan sebelumnya…' };
      }
      if (data.selectedId === id) {
        return { ok: true, message: 'Peluang ini sudah menjadi pilihan aktif Anda.' };
      }

      setSelectingId(id);
      try {
        const updated = await opportunityService.selectOpportunity(id);
        const confirmedId = updated?.id ?? id;

        setData((current) => {
          if (!current) return current;
          return {
            ...current,
            selectedId: confirmedId,
            ideas: current.ideas.map((idea) => ({
              ...idea,
              isSelected: idea.id === confirmedId,
            })),
          };
        });

        const chosenTitle =
          data.ideas.find((idea) => idea.id === confirmedId)?.title ?? 'Peluang';
        return {
          ok: true,
          message: `“${chosenTitle}” dipilih sebagai fokus Rencana Bisnis.`,
        };
      } catch (err: unknown) {
        return {
          ok: false,
          message:
            err instanceof ApiError
              ? err.message
              : 'Gagal menyimpan pilihan peluang. Silakan coba lagi.',
        };
      } finally {
        setSelectingId(null);
      }
    },
    [data, selectingId],
  );

  return {
    loading: data === null && errorMessage === null,
    error: errorMessage !== null,
    errorMessage,
    hasAnalysis: data?.hasAnalysis ?? false,
    ideas: data?.ideas ?? [],
    selectedId: data?.selectedId ?? null,
    selected: data?.ideas.find((i) => i.id === data.selectedId) ?? null,
    selectingId,
    choose,
    reload,
  };
}