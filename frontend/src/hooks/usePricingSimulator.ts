import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { SIMULATOR_LIMITS } from '../constants/tiers';
import { useAuth } from '../context/useAuth';
import { ApiError } from '../services/api';
import { pricingService } from '../services/pricingService';
import {
  isPlanLockedInUi,
  type BusinessPlanDTO,
  type PlanLoadResult,
  type PlanVersionDTO,
  type PricingSimulationResult,
  type ServicePackageDTO,
  type ToolChipStatus,
  type UpdatePlanPackageInput,
  type UpdatePlanPayload,
} from '../types/businessPlan';
import type { ActionResult } from '../types/skill';
import {
  calculateIncome,
  clampSimulatorValue,
  findSimulatedPackageMatch,
  monthlyHoursPerClient,
  pickDefaultPackageId,
} from '../utils/calculatePricing';

function toPackageUpdateInput(
  pkg: ServicePackageDTO,
  overrides?: Partial<UpdatePlanPackageInput>,
): UpdatePlanPackageInput {
  return {
    tier_name: pkg.tier_name,
    deliverables: pkg.deliverables,
    estimated_hours: pkg.estimated_hours,
    price_amount: pkg.price_amount,
    currency: pkg.currency || 'IDR',
    is_estimate: pkg.is_estimate,
    simulated_clients_per_month: pkg.simulated_clients_per_month,
    simulated_monthly_income: pkg.simulated_monthly_income,
    ...overrides,
  };
}

/**
 * Karena PATCH /api/plans/:planId mengganti baris service_packages (UUID baru),
 * paket terpilih dicocokkan ulang memakai tier_name agar pilihan UI tidak hilang.
 */
function resolvePackageIdAfterUpdate(
  packages: ServicePackageDTO[],
  preferredTierName: string | null,
): string | null {
  if (preferredTierName) {
    const normalized = preferredTierName.trim().toLowerCase();
    const matched = packages.find(
      (pkg) => pkg.tier_name.trim().toLowerCase() === normalized,
    );
    if (matched) return matched.id;
  }
  return pickDefaultPackageId(packages);
}

function getErrorMessage(err: unknown, fallback: string): string {
  return err instanceof ApiError ? err.message : fallback;
}

/**
 * Pusat logika halaman Rencana Bisnis:
 * - Memuat konteks DB tanpa localStorage mock
 * - Debounce + AbortController untuk POST /api/plans/simulate-pricing
 * - Keputusan 1A: checklist optimistic update + rollback + antrean serial
 * - Keputusan 2C: partial PATCH untuk simulasi maupun modal edit detail
 * - Keputusan 3B: penguncian UI + Clone-on-Revision (POST /:planId/revisions)
 */
export function usePricingSimulator() {
  const { user } = useAuth();
  const userId = user?.id ?? null;

  const [result, setResult] = useState<PlanLoadResult | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);

  const [selectedPackageId, setSelectedPackageId] = useState<string | null>(null);
  const [hoursPerWeek, setHoursPerWeek] = useState<number>(10);
  const [clientsPerMonth, setClientsPerMonth] = useState<number>(1);
  const [clientsEdited, setClientsEdited] = useState(false);

  const [saving, setSaving] = useState(false);
  const [creatingRevision, setCreatingRevision] = useState(false);
  const [savingChecklistIds, setSavingChecklistIds] = useState<ReadonlySet<string>>(
    () => new Set(),
  );

  const [simulation, setSimulation] = useState<PricingSimulationResult | null>(null);
  const [simulationStatus, setSimulationStatus] = useState<ToolChipStatus>('idle');
  const [simulationError, setSimulationError] = useState<string | null>(null);

  const [versions, setVersions] = useState<PlanVersionDTO[] | null>(null);
  const [versionsLoading, setVersionsLoading] = useState(false);
  const [versionsError, setVersionsError] = useState<string | null>(null);

  const aliveRef = useRef(true);
  const checklistQueueRef = useRef<Promise<void>>(Promise.resolve());
  const currentPlanIdRef = useRef<string | null>(null);

  useEffect(() => {
    aliveRef.current = true;
    return () => {
      aliveRef.current = false;
    };
  }, []);

  const plan = result?.status === 'ready' ? result.plan : null;
  const incomeTarget = result?.status === 'ready' ? result.incomeTarget : 0;
  const initialWeeklyHours =
    result?.status === 'ready'
      ? clampSimulatorValue(result.weeklyAvailableHours, SIMULATOR_LIMITS.hours)
      : 10;
  const opportunityTitle =
    result?.status === 'ready' ? result.opportunityTitle : '';
  const selectedOpportunityTitle =
    result?.status === 'ready' || result?.status === 'no-plan'
      ? result.selectedOpportunityTitle
      : null;
  const hasOtherOpportunityPlan =
    result?.status === 'ready' ? result.hasOtherOpportunityPlan : false;
  const pendingApprovals = result?.pendingApprovals ?? 0;

  useEffect(() => {
    currentPlanIdRef.current = plan?.id ?? null;
  }, [plan?.id]);

  const applyInitialSimulatorState = useCallback(
    (loadedPlan: BusinessPlanDTO, weeklyHours: number) => {
      const defaultPkgId = pickDefaultPackageId(loadedPlan.service_packages);
      const defaultPkg =
        loadedPlan.service_packages.find((pkg) => pkg.id === defaultPkgId) ?? null;

      setSelectedPackageId(defaultPkgId);
      setHoursPerWeek(clampSimulatorValue(weeklyHours, SIMULATOR_LIMITS.hours));
      setClientsPerMonth(
        clampSimulatorValue(
          defaultPkg?.simulated_clients_per_month || 1,
          SIMULATOR_LIMITS.clients,
        ),
      );
      setClientsEdited(false);
      setVersions(null);
      setVersionsError(null);
    },
    [],
  );

  // Muat konteks awal halaman Rencana Bisnis dari backend
  useEffect(() => {
    if (!userId) return;
    let active = true;

    pricingService
      .loadContext()
      .then((loaded) => {
        if (!active || !aliveRef.current) return;
        setResult(loaded);
        setErrorMessage(null);
        if (loaded.status === 'ready') {
          applyInitialSimulatorState(loaded.plan, loaded.weeklyAvailableHours);
        }
      })
      .catch((err) => {
        if (!active || !aliveRef.current) return;
        setErrorMessage(
          getErrorMessage(err, 'Gagal memuat rencana bisnis. Silakan coba lagi.'),
        );
      });

    return () => {
      active = false;
    };
  }, [userId, attempt, applyInitialSimulatorState]);

  const selectedPackage = useMemo(() => {
    if (!plan) return null;
    return (
      plan.service_packages.find((pkg) => pkg.id === selectedPackageId) ??
      plan.service_packages[0] ??
      null
    );
  }, [plan, selectedPackageId]);

  const selectedTierName = selectedPackage?.tier_name ?? null;

  const isLocked = plan ? isPlanLockedInUi(plan.status) : false;
  const currency = selectedPackage?.currency || 'IDR';
  const income = selectedPackage
    ? calculateIncome(selectedPackage.price_amount, clientsPerMonth)
    : 0;
  const hoursPerClient = monthlyHoursPerClient(hoursPerWeek, clientsPerMonth);

  const dirty = Boolean(
    plan &&
      selectedPackage &&
      !isLocked &&
      clientsEdited &&
      clientsPerMonth !== selectedPackage.simulated_clients_per_month,
  );

  // Serialisasi parameter paket agar toggle checklist tidak memicu simulasi ulang
  const packagesSignature = useMemo(() => {
    if (!plan) return '';
    return plan.service_packages
      .slice(0, 5)
      .map((pkg) => `${pkg.tier_name}|${pkg.estimated_hours}|${pkg.currency}`)
      .join(';;');
  }, [plan]);

  // Simulasi server otomatis dengan debounce 400ms & AbortController anti race-condition
  useEffect(() => {
    if (!plan || !userId || plan.service_packages.length === 0) return;

    let active = true;
    const controller = new AbortController();

    const packagesPayload = plan.service_packages.slice(0, 5).map((pkg) => ({
      tier_name: pkg.tier_name.trim().length >= 2 ? pkg.tier_name.trim() : 'Paket',
      // Zod backend mensyaratkan estimated_hours > 0
      estimated_hours: pkg.estimated_hours > 0 ? pkg.estimated_hours : 1,
    }));

    const timerId = window.setTimeout(async () => {
      if (!active || !aliveRef.current) return;
      setSimulationStatus('running');
      setSimulationError(null);

      try {
        const res = await pricingService.simulatePricing(
          {
            weekly_available_hours: hoursPerWeek,
            monthly_income_target: Math.max(0, incomeTarget),
            currency: currency.length >= 3 ? currency.slice(0, 5) : 'IDR',
            packages: packagesPayload,
          },
          controller.signal,
        );

        if (!active || !aliveRef.current || controller.signal.aborted) return;
        setSimulation(res);
        setSimulationStatus('success');
      } catch (err) {
        if (err instanceof DOMException && err.name === 'AbortError') return;
        if (!active || !aliveRef.current || controller.signal.aborted) return;
        setSimulationStatus('error');
        setSimulationError(
          getErrorMessage(err, 'Gagal menghitung simulasi harga dari server.'),
        );
      }
    }, 400);

    return () => {
      active = false;
      window.clearTimeout(timerId);
      controller.abort();
    };
    // Sengaja bergantung pada packagesSignature agar mutasi non-harga tidak memicu re-fetch
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [plan?.id, userId, packagesSignature, hoursPerWeek, incomeTarget, currency]);

  const reload = useCallback(() => {
    setResult(null);
    setErrorMessage(null);
    setSimulation(null);
    setSimulationStatus('idle');
    setSimulationError(null);
    setAttempt((prev) => prev + 1);
  }, []);

  const selectPackage = useCallback(
    (packageId: string) => {
      setSelectedPackageId(packageId);
      if (!plan) return;
      const nextPkg = plan.service_packages.find((pkg) => pkg.id === packageId);
      if (nextPkg) {
        setClientsPerMonth(
          clampSimulatorValue(
            nextPkg.simulated_clients_per_month || 1,
            SIMULATOR_LIMITS.clients,
          ),
        );
        setClientsEdited(false);
      }
    },
    [plan],
  );

  const setHours = useCallback((n: number) => {
    setHoursPerWeek(clampSimulatorValue(n, SIMULATOR_LIMITS.hours));
  }, []);

  const setClients = useCallback((n: number) => {
    setClientsPerMonth(clampSimulatorValue(n, SIMULATOR_LIMITS.clients));
    setClientsEdited(true);
  }, []);

  const revertSimulation = useCallback(() => {
    if (!selectedPackage) return;
    setClientsPerMonth(
      clampSimulatorValue(
        selectedPackage.simulated_clients_per_month || 1,
        SIMULATOR_LIMITS.clients,
      ),
    );
    setHoursPerWeek(initialWeeklyHours);
    setClientsEdited(false);
  }, [selectedPackage, initialWeeklyHours]);

  const syncPlanState = useCallback(
    (updatedPlan: BusinessPlanDTO, preferredTierName: string | null) => {
      setResult((prev) =>
        prev && prev.status === 'ready' ? { ...prev, plan: updatedPlan } : prev,
      );
      const nextPkgId = resolvePackageIdAfterUpdate(
        updatedPlan.service_packages,
        preferredTierName,
      );
      setSelectedPackageId(nextPkgId);
      setVersions(null);
      return nextPkgId;
    },
    [],
  );

  /**
   * Menyimpan simulasi klien/bulan untuk paket terpilih saja (partial PATCH).
   * checklist_items tidak dikirim agar ID UUID checklist tidak ikut di-reset server.
   */
  const saveSimulation = useCallback(async (): Promise<ActionResult> => {
    if (!plan || !selectedPackage) {
      return { ok: false, message: 'Rencana bisnis belum siap disimpan.' };
    }
    if (isLocked) {
      return {
        ok: false,
        message: 'Rencana bisnis sedang dikunci. Buat versi revisi baru untuk mengubah.',
      };
    }

    setSaving(true);
    try {
      const nextPackages = plan.service_packages.map((pkg) =>
        pkg.id === selectedPackage.id
          ? toPackageUpdateInput(pkg, {
              simulated_clients_per_month: clientsPerMonth,
              simulated_monthly_income: Math.round(pkg.price_amount * clientsPerMonth),
            })
          : toPackageUpdateInput(pkg),
      );

      const updated = await pricingService.updatePlan(plan.id, {
        service_packages: nextPackages,
      });

      syncPlanState(updated, selectedPackage.tier_name);
      setClientsEdited(false);
      return {
        ok: true,
        message: `Simulasi disimpan pada rencana v${updated.version_number}.`,
      };
    } catch (err) {
      return {
        ok: false,
        message: getErrorMessage(err, 'Gagal menyimpan simulasi harga. Coba lagi.'),
      };
    } finally {
      setSaving(false);
    }
  }, [plan, selectedPackage, isLocked, clientsPerMonth, syncPlanState]);

  /**
   * Menyimpan perubahan dari PlanEditModal (keputusan 2C) secara partial PATCH.
   * Hanya field yang diubah user yang dikirim ke backend.
   */
  const saveDetails = useCallback(
    async (payload: UpdatePlanPayload): Promise<ActionResult> => {
      if (!plan) {
        return { ok: false, message: 'Rencana bisnis belum siap disimpan.' };
      }
      if (isLocked) {
        return {
          ok: false,
          message: 'Rencana bisnis sedang dikunci. Buat versi revisi baru untuk mengubah.',
        };
      }
      if (Object.keys(payload).length === 0) {
        return { ok: true, message: 'Belum ada perubahan untuk disimpan.' };
      }

      setSaving(true);
      try {
        const updated = await pricingService.updatePlan(plan.id, payload);
        const nextPkgId = syncPlanState(updated, selectedTierName);
        if (payload.service_packages) {
          const nextPkg = updated.service_packages.find((pkg) => pkg.id === nextPkgId);
          setClientsPerMonth(
            clampSimulatorValue(
              nextPkg?.simulated_clients_per_month || 1,
              SIMULATOR_LIMITS.clients,
            ),
          );
          setClientsEdited(false);
        }
        return {
          ok: true,
          message: `Perubahan rencana v${updated.version_number} berhasil disimpan.`,
        };
      } catch (err) {
        return {
          ok: false,
          message: getErrorMessage(err, 'Gagal menyimpan detail rencana. Coba lagi.'),
        };
      } finally {
        setSaving(false);
      }
    },
    [plan, isLocked, selectedTierName, syncPlanState],
  );

  /**
   * Menerapkan harga & kapasitas klien rekomendasi server dari /simulate-pricing
   * langsung ke service_packages melalui partial PATCH.
   */
  const applyRecommendedPricing = useCallback(async (): Promise<ActionResult> => {
    if (!plan || !simulation) {
      return { ok: false, message: 'Rekomendasi harga server belum tersedia.' };
    }
    if (isLocked) {
      return {
        ok: false,
        message: 'Rencana bisnis sedang dikunci. Buat versi revisi baru untuk mengubah.',
      };
    }

    setSaving(true);
    try {
      const nextPackages = plan.service_packages.map((pkg, idx) => {
        const match = findSimulatedPackageMatch(pkg.tier_name, simulation.packages, idx);
        if (!match) return toPackageUpdateInput(pkg);
        return toPackageUpdateInput(pkg, {
          price_amount: match.recommended_price,
          currency: match.currency,
          is_estimate: true,
          simulated_clients_per_month: match.simulated_clients_per_month,
          simulated_monthly_income: match.simulated_monthly_income,
        });
      });

      const updated = await pricingService.updatePlan(plan.id, {
        service_packages: nextPackages,
      });

      const nextPkgId = syncPlanState(updated, selectedTierName);
      const nextPkg = updated.service_packages.find((pkg) => pkg.id === nextPkgId);
      setClientsPerMonth(
        clampSimulatorValue(
          nextPkg?.simulated_clients_per_month || 1,
          SIMULATOR_LIMITS.clients,
        ),
      );
      setClientsEdited(false);

      return {
        ok: true,
        message: 'Harga rekomendasi server berhasil diterapkan ke paket layanan.',
      };
    } catch (err) {
      return {
        ok: false,
        message: getErrorMessage(err, 'Gagal menerapkan harga rekomendasi server.'),
      };
    } finally {
      setSaving(false);
    }
  }, [plan, simulation, isLocked, selectedTierName, syncPlanState]);

  /**
   * Keputusan 1A: Optimistic update + rollback + antrean serial agar klik cepat
   * pada beberapa checkbox tidak saling menimpa perhitungan content_hash server.
   */
  const toggleChecklistItem = useCallback(
    (itemId: string): Promise<ActionResult> => {
      if (!plan) {
        return Promise.resolve({
          ok: false,
          message: 'Rencana bisnis belum siap diperbarui.',
        });
      }
      if (isLocked) {
        return Promise.resolve({
          ok: false,
          message: 'Checklist dikunci. Buat versi revisi baru untuk mengubah.',
        });
      }
      if (savingChecklistIds.has(itemId)) {
        return Promise.resolve({
          ok: false,
          message: 'Langkah checklist sedang disimpan.',
        });
      }

      const targetItem = plan.checklist_items.find((item) => item.id === itemId);
      if (!targetItem) {
        return Promise.resolve({
          ok: false,
          message: 'Item checklist tidak ditemukan.',
        });
      }

      const targetPlanId = plan.id;
      const previousDone = targetItem.is_completed;
      const nextDone = !previousDone;

      // Optimistic update langsung agar terasa responsif di UI
      setResult((prev) => {
        if (!prev || prev.status !== 'ready' || prev.plan.id !== targetPlanId) {
          return prev;
        }
        return {
          ...prev,
          plan: {
            ...prev.plan,
            checklist_items: prev.plan.checklist_items.map((item) =>
              item.id === itemId ? { ...item, is_completed: nextDone } : item,
            ),
          },
        };
      });

      setSavingChecklistIds((prev) => {
        const next = new Set(prev);
        next.add(itemId);
        return next;
      });

      return new Promise<ActionResult>((resolve) => {
        checklistQueueRef.current = checklistQueueRef.current.then(async () => {
          try {
            const res = await pricingService.updateChecklistItem(
              targetPlanId,
              itemId,
              { is_completed: nextDone },
            );

            if (aliveRef.current && currentPlanIdRef.current === targetPlanId) {
              setResult((prev) => {
                if (!prev || prev.status !== 'ready' || prev.plan.id !== targetPlanId) {
                  return prev;
                }
                return {
                  ...prev,
                  plan: {
                    ...prev.plan,
                    status: 'draft',
                    content_hash: res.content_hash,
                    checklist_items: prev.plan.checklist_items.map((item) =>
                      item.id === itemId ? res.item : item,
                    ),
                  },
                };
              });
              setVersions(null);
            }

            resolve({
              ok: true,
              message: nextDone
                ? 'Langkah checklist ditandai selesai.'
                : 'Langkah checklist dibuka kembali.',
            });
          } catch (err) {
            // Rollback hanya item yang gagal agar toggle lain yang sukses tetap aman
            if (aliveRef.current && currentPlanIdRef.current === targetPlanId) {
              setResult((prev) => {
                if (!prev || prev.status !== 'ready' || prev.plan.id !== targetPlanId) {
                  return prev;
                }
                return {
                  ...prev,
                  plan: {
                    ...prev.plan,
                    checklist_items: prev.plan.checklist_items.map((item) =>
                      item.id === itemId
                        ? { ...item, is_completed: previousDone }
                        : item,
                    ),
                  },
                };
              });
            }

            resolve({
              ok: false,
              message: getErrorMessage(err, 'Gagal memperbarui status checklist.'),
            });
          } finally {
            if (aliveRef.current) {
              setSavingChecklistIds((prev) => {
                const next = new Set(prev);
                next.delete(itemId);
                return next;
              });
            }
          }
        });
      });
    },
    [plan, isLocked, savingChecklistIds],
  );

  /** Lazy load riwayat versi saat modal Riwayat Versi dibuka. */
  const loadVersions = useCallback(async () => {
    if (!plan) return;
    setVersionsLoading(true);
    setVersionsError(null);
    try {
      const data = await pricingService.listVersions(plan.id);
      if (!aliveRef.current) return;
      setVersions(data);
    } catch (err) {
      if (!aliveRef.current) return;
      setVersionsError(
        getErrorMessage(err, 'Gagal memuat riwayat versi rencana bisnis.'),
      );
    } finally {
      if (aliveRef.current) setVersionsLoading(false);
    }
  }, [plan]);

  /**
   * Keputusan 3B: Clone-on-Revision (POST /api/plans/:planId/revisions).
   * Versi lama tetap utuh untuk audit trail, UI langsung berpindah ke versi baru (draft).
   */
  const createRevision = useCallback(async (): Promise<ActionResult> => {
    if (!plan) {
      return { ok: false, message: 'Rencana bisnis belum siap direvisi.' };
    }
    if (creatingRevision) {
      return { ok: false, message: 'Versi revisi baru sedang dibuat.' };
    }

    setCreatingRevision(true);
    try {
      const res = await pricingService.createRevision(plan.id);
      const nextPkgId = syncPlanState(res.new_version, selectedTierName);
      const nextPkg = res.new_version.service_packages.find(
        (pkg) => pkg.id === nextPkgId,
      );
      setClientsPerMonth(
        clampSimulatorValue(
          nextPkg?.simulated_clients_per_month || 1,
          SIMULATOR_LIMITS.clients,
        ),
      );
      setClientsEdited(false);

      return {
        ok: true,
        message: `Versi revisi baru (v${res.new_version.version_number}) berhasil dibuat.`,
      };
    } catch (err) {
      return {
        ok: false,
        message: getErrorMessage(err, 'Gagal membuat versi revisi baru.'),
      };
    } finally {
      if (aliveRef.current) setCreatingRevision(false);
    }
  }, [plan, creatingRevision, selectedTierName, syncPlanState]);

  const authMissing = !userId;

  return {
    loading: !authMissing && result === null && errorMessage === null,
    errorMessage: authMissing
      ? 'Sesi Anda belum aktif. Silakan masuk terlebih dahulu.'
      : errorMessage,
    status: result?.status ?? null,
    plan,
    opportunityTitle,
    selectedOpportunityTitle,
    hasOtherOpportunityPlan,
    pendingApprovals,
    selectedPackage,
    hoursPerWeek,
    clientsPerMonth,
    income,
    incomeTarget,
    hoursPerClient,
    dirty,
    isLocked,
    saving,
    creatingRevision,
    savingChecklistIds,
    simulation,
    simulationStatus,
    simulationError,
    versions,
    versionsLoading,
    versionsError,
    selectPackage,
    setHours,
    setClients,
    revertSimulation,
    saveSimulation,
    saveDetails,
    applyRecommendedPricing,
    toggleChecklistItem,
    loadVersions,
    createRevision,
    reload,
  };
}