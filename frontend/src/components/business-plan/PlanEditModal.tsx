import { useState } from 'react';
import type {
    BusinessPlanDTO,
    PricingSimulationResult,
    ServicePackageDTO,
    UpdatePlanChecklistItemInput,
    UpdatePlanPackageInput,
    UpdatePlanPayload,
} from '../../types/businessPlan';
import type { ActionResult } from '../../types/skill';
import { findSimulatedPackageMatch } from '../../utils/calculatePricing';
import { cn } from '../../utils/cn';
import { formatRupiah } from '../../utils/formatCurrency';
import Button from '../ui/Button';
import Modal from '../ui/Modal';

type EditTab = 'info' | 'checklist' | 'packages';

interface ChecklistDraft {
    localId: string;
    title: string;
    isCompleted: boolean;
}

interface PackageDraft {
    localId: string;
    tierName: string;
    deliverablesText: string;
    estimatedHoursText: string;
    priceAmountText: string;
    currency: string;
    isEstimate: boolean;
    simulatedClientsPerMonth: number;
}

interface PlanEditModalProps {
    open: boolean;
    onClose: () => void;
    plan: BusinessPlanDTO;
    simulation: PricingSimulationResult | null;
    saving: boolean;
    onSubmit: (payload: UpdatePlanPayload) => Promise<ActionResult>;
}

const FIELD_CLASS =
    'w-full rounded-lg border-2 border-slate-900 bg-[#FAF6EE] px-3 py-2 text-sm text-slate-950 placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-[#0A84FF]';

function splitNonEmptyLines(text: string): string[] {
    return text
        .split('\n')
        .map((line) => line.trim())
        .filter((line) => line.length > 0);
}

function areStringArraysEqual(a: string[], b: string[]): boolean {
    if (a.length !== b.length) return false;
    return a.every((val, idx) => val === b[idx]);
}

function areChecklistsEqual(
    original: BusinessPlanDTO['checklist_items'],
    next: UpdatePlanChecklistItemInput[],
): boolean {
    if (original.length !== next.length) return false;
    return original.every((item, idx) => {
        const candidate = next[idx];
        if (!candidate) return false;
        return (
            item.title === candidate.title &&
            Boolean(item.is_completed) === Boolean(candidate.is_completed) &&
            (item.sort_order ?? idx + 1) === (candidate.sort_order ?? idx + 1)
        );
    });
}

function arePackagesEqual(
    original: ServicePackageDTO[],
    next: UpdatePlanPackageInput[],
): boolean {
    if (original.length !== next.length) return false;
    return original.every((orig, idx) => {
        const candidate = next[idx];
        if (!candidate) return false;
        return (
            orig.tier_name === candidate.tier_name &&
            orig.estimated_hours === candidate.estimated_hours &&
            orig.price_amount === candidate.price_amount &&
            (orig.currency || 'IDR').toUpperCase() ===
                (candidate.currency || 'IDR').toUpperCase() &&
            Boolean(orig.is_estimate) === Boolean(candidate.is_estimate) &&
            areStringArraysEqual(orig.deliverables, candidate.deliverables)
        );
    });
}

function createLocalId(prefix: string): string {
    return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
}

/**
 * Modal Edit Detail (Keputusan 2C: View-First + Mode Edit Ringan).
 * Dirender secara kondisional oleh halaman induk agar state selalu segar tanpa effect sync.
 */
export default function PlanEditModal({
    open,
    onClose,
    plan,
    simulation,
    saving,
    onSubmit,
}: PlanEditModalProps) {
    const [activeTab, setActiveTab] = useState<EditTab>('info');
    const [serviceDescription, setServiceDescription] = useState(
        () => plan.service_description,
    );
    const [targetClient, setTargetClient] = useState(() => plan.target_client);
    const [scopeOfWork, setScopeOfWork] = useState(() => plan.scope_of_work);
    const [assumptionsText, setAssumptionsText] = useState(() =>
        plan.assumptions_and_estimates.join('\n'),
    );

    const [checklists, setChecklists] = useState<ChecklistDraft[]>(() =>
        plan.checklist_items.map((item) => ({
            localId: item.id,
            title: item.title,
            isCompleted: item.is_completed,
        })),
    );

    const [packages, setPackages] = useState<PackageDraft[]>(() =>
        plan.service_packages.map((pkg) => ({
            localId: pkg.id,
            tierName: pkg.tier_name,
            deliverablesText: pkg.deliverables.join('\n'),
            estimatedHoursText: String(pkg.estimated_hours),
            priceAmountText: String(pkg.price_amount),
            currency: pkg.currency || 'IDR',
            isEstimate: pkg.is_estimate,
            simulatedClientsPerMonth: pkg.simulated_clients_per_month || 1,
        })),
    );

    const [errors, setErrors] = useState<string[]>([]);
    const [submitError, setSubmitError] = useState<string | null>(null);

    const handleAddChecklist = () => {
        setChecklists((prev) => [
            ...prev,
            { localId: createLocalId('chk'), title: '', isCompleted: false },
        ]);
    };

    const handleRemoveChecklist = (localId: string) => {
        if (checklists.length <= 1) return;
        setChecklists((prev) => prev.filter((item) => item.localId !== localId));
    };

    const handleAddPackage = () => {
        if (packages.length >= 5) return;
        setPackages((prev) => [
            ...prev,
            {
                localId: createLocalId('pkg'),
                tierName: '',
                deliverablesText: '',
                estimatedHoursText: '4',
                priceAmountText: '0',
                currency: prev[0]?.currency || 'IDR',
                isEstimate: true,
                simulatedClientsPerMonth: 1,
            },
        ]);
    };

    const handleRemovePackage = (localId: string) => {
        if (packages.length <= 1) return;
        setPackages((prev) => prev.filter((pkg) => pkg.localId !== localId));
    };

    const handleApplyServerToPackage = (localId: string, idx: number) => {
        if (!simulation) return;
        setPackages((prev) =>
            prev.map((pkg) => {
                if (pkg.localId !== localId) return pkg;
                const match = findSimulatedPackageMatch(
                    pkg.tierName,
                    simulation.packages,
                    idx,
                );
                if (!match) return pkg;
                return {
                    ...pkg,
                    priceAmountText: String(match.recommended_price),
                    currency: match.currency,
                    isEstimate: true,
                    simulatedClientsPerMonth: match.simulated_clients_per_month,
                };
            }),
        );
    };

    const handleSave = async () => {
        const nextErrors: string[] = [];
        let firstErrorTab: EditTab | null = null;

        const markError = (tab: EditTab, msg: string) => {
            if (!firstErrorTab) firstErrorTab = tab;
            nextErrors.push(msg);
        };

        const trimmedDesc = serviceDescription.trim();
        const trimmedTarget = targetClient.trim();
        const trimmedScope = scopeOfWork.trim();
        const parsedAssumptions = splitNonEmptyLines(assumptionsText);

        if (trimmedDesc.length < 10) {
            markError('info', 'Deskripsi layanan minimal 10 karakter.');
        }
        if (trimmedTarget.length < 5) {
            markError('info', 'Target klien minimal 5 karakter.');
        }
        if (trimmedScope.length < 10) {
            markError('info', 'Ruang lingkup pekerjaan minimal 10 karakter.');
        }

        const parsedChecklists: UpdatePlanChecklistItemInput[] = checklists.map(
            (item, idx) => ({
                title: item.title.trim(),
                is_completed: item.isCompleted,
                sort_order: idx + 1,
            }),
        );

        if (parsedChecklists.length < 1) {
            markError('checklist', 'Minimal harus ada 1 langkah checklist.');
        } else {
            parsedChecklists.forEach((item, idx) => {
                if (item.title.length < 3) {
                    markError(
                        'checklist',
                        `Langkah checklist #${idx + 1} minimal 3 karakter.`,
                    );
                }
            });
        }

        const parsedPackages: UpdatePlanPackageInput[] = packages.map((pkg, idx) => {
            const tierName = pkg.tierName.trim();
            const deliverables = splitNonEmptyLines(pkg.deliverablesText);
            const estimatedHours = Number(pkg.estimatedHoursText);
            const priceAmount = Number(pkg.priceAmountText);
            const currency = pkg.currency.trim().toUpperCase();
            const safeClients = Math.max(0, Math.round(pkg.simulatedClientsPerMonth));

            if (tierName.length < 2) {
                markError('packages', `Nama paket #${idx + 1} minimal 2 karakter.`);
            }
            if (deliverables.length < 1) {
                markError(
                    'packages',
                    `Paket #${idx + 1} wajib memiliki minimal 1 poin cakupan hasil kerja.`,
                );
            }
            if (!Number.isFinite(estimatedHours) || estimatedHours <= 0) {
                markError(
                    'packages',
                    `Estimasi jam pada paket #${idx + 1} harus lebih dari 0.`,
                );
            }
            if (!Number.isFinite(priceAmount) || priceAmount < 0) {
                markError(
                    'packages',
                    `Harga pada paket #${idx + 1} tidak boleh bernilai negatif.`,
                );
            }
            if (currency.length < 3 || currency.length > 5) {
                markError(
                    'packages',
                    `Kode mata uang pada paket #${idx + 1} harus 3–5 huruf (mis. IDR).`,
                );
            }

            return {
                tier_name: tierName,
                deliverables,
                estimated_hours: estimatedHours,
                price_amount: priceAmount,
                currency,
                is_estimate: pkg.isEstimate,
                simulated_clients_per_month: safeClients,
                simulated_monthly_income: Math.round(priceAmount * safeClients),
            };
        });

        if (parsedPackages.length < 1 || parsedPackages.length > 5) {
            markError('packages', 'Jumlah paket layanan harus antara 1 sampai 5.');
        }

        if (nextErrors.length > 0) {
            setErrors(nextErrors);
            setSubmitError(null);
            if (firstErrorTab) setActiveTab(firstErrorTab);
            return;
        }

        setErrors([]);
        setSubmitError(null);

        // Partial PATCH: kirim hanya field/bagian yang benar-benar berubah
        const payload: UpdatePlanPayload = {};
        if (trimmedDesc !== plan.service_description) {
            payload.service_description = trimmedDesc;
        }
        if (trimmedTarget !== plan.target_client) {
            payload.target_client = trimmedTarget;
        }
        if (trimmedScope !== plan.scope_of_work) {
            payload.scope_of_work = trimmedScope;
        }
        if (!areStringArraysEqual(plan.assumptions_and_estimates, parsedAssumptions)) {
            payload.assumptions_and_estimates = parsedAssumptions;
        }
        if (!areChecklistsEqual(plan.checklist_items, parsedChecklists)) {
            payload.checklist_items = parsedChecklists;
        }
        if (!arePackagesEqual(plan.service_packages, parsedPackages)) {
            payload.service_packages = parsedPackages;
        }

        if (Object.keys(payload).length === 0) {
            onClose();
            return;
        }

        const res = await onSubmit(payload);
        if (!res.ok) {
            setSubmitError(res.message);
        }
    };

    const tabs: Array<{ id: EditTab; label: string }> = [
        { id: 'info', label: 'Info Layanan' },
        { id: 'checklist', label: `Checklist (${checklists.length})` },
        { id: 'packages', label: `Paket Layanan (${packages.length})` },
    ];

    return (
        <Modal
            open={open}
            onClose={onClose}
            title={`Edit Detail Rencana v${plan.version_number}`}
            scrollMode="overlay"
            compactMobile
            footer={
                <>
                    <Button variant="secondary" onClick={onClose} disabled={saving}>
                        Batal
                    </Button>
                    <Button variant="primary" onClick={handleSave} loading={saving}>
                        Simpan Perubahan
                    </Button>
                </>
            }
        >
            <div className="space-y-4">
                <div
                    role="tablist"
                    aria-label="Bagian rencana bisnis"
                    className="flex flex-wrap gap-2"
                >
                    {tabs.map((tab) => {
                        const active = activeTab === tab.id;
                        return (
                            <button
                                key={tab.id}
                                type="button"
                                role="tab"
                                aria-selected={active}
                                onClick={() => setActiveTab(tab.id)}
                                className={cn(
                                'cursor-pointer rounded-lg border-2 border-slate-900 px-3 py-1.5 text-xs font-extrabold transition-all',
                                active
                                    ? 'bg-[#FFD600] text-slate-950 shadow-[2px_2px_0px_#0f172a]'
                                    : 'bg-white text-slate-700 hover:bg-slate-50',
                                )}
                            >
                                {tab.label}
                            </button>
                        );
                    })}
                </div>

                {(errors.length > 0 || submitError) && (
                    <div
                        role="alert"
                        className="rounded-lg border-2 border-slate-900 bg-red-50 p-3 text-xs text-red-900"
                    >
                        {submitError && <p className="font-bold">{submitError}</p>}
                        {errors.length > 0 && (
                            <ul className="list-disc space-y-1 pl-4">
                                {errors.map((err, idx) => (
                                    <li key={`err-${idx}`}>{err}</li>
                                ))}
                            </ul>
                        )}
                    </div>
                )}

                {activeTab === 'info' && (
                    <div className="space-y-3">
                        <div>
                            <label
                                htmlFor="plan-service-desc"
                                className="mb-1 block text-xs font-bold text-slate-950"
                            >
                                Deskripsi layanan (min. 10 karakter)
                            </label>
                            <textarea
                                id="plan-service-desc"
                                rows={3}
                                value={serviceDescription}
                                onChange={(e) => setServiceDescription(e.target.value)}
                                className={FIELD_CLASS}
                            />
                        </div>

                        <div>
                            <label
                                htmlFor="plan-target-client"
                                className="mb-1 block text-xs font-bold text-slate-950"
                            >
                                Target klien (min. 5 karakter)
                            </label>
                            <input
                                id="plan-target-client"
                                type="text"
                                value={targetClient}
                                onChange={(e) => setTargetClient(e.target.value)}
                                className={FIELD_CLASS}
                            />
                        </div>

                        <div>
                            <label
                                htmlFor="plan-scope"
                                className="mb-1 block text-xs font-bold text-slate-950"
                            >
                                Ruang lingkup pekerjaan (min. 10 karakter)
                            </label>
                            <textarea
                                id="plan-scope"
                                rows={3}
                                value={scopeOfWork}
                                onChange={(e) => setScopeOfWork(e.target.value)}
                                className={FIELD_CLASS}
                            />
                        </div>

                        <div>
                            <label
                                htmlFor="plan-assumptions"
                                className="mb-1 block text-xs font-bold text-slate-950"
                            >
                                Asumsi & estimasi (opsional, satu poin per baris)
                            </label>
                            <textarea
                                id="plan-assumptions"
                                rows={3}
                                value={assumptionsText}
                                onChange={(e) => setAssumptionsText(e.target.value)}
                                placeholder="Contoh: Harga mengacu pada estimasi pasar lokal"
                                className={FIELD_CLASS}
                            />
                        </div>
                    </div>
                )}

                {activeTab === 'checklist' && (
                    <div className="space-y-3">
                        <p className="text-[11px] text-slate-600">
                            Menyimpan perubahan daftar checklist akan memperbarui urutan dan teks
                            langkah di server.
                        </p>
                        {checklists.map((item, idx) => (
                            <div key={item.localId} className="flex items-center gap-2">
                                <span className="w-6 shrink-0 text-center text-xs font-extrabold text-slate-700">
                                    {idx + 1}.
                                </span>
                                <input
                                    type="text"
                                    value={item.title}
                                    aria-label={`Langkah checklist ${idx + 1}`}
                                    placeholder="Tulis langkah kerja (min. 3 karakter)"
                                    onChange={(e) =>
                                        setChecklists((prev) =>
                                            prev.map((row) =>
                                                row.localId === item.localId
                                                ? { ...row, title: e.target.value }
                                                : row,
                                            ),
                                        )
                                    }
                                    className={FIELD_CLASS}
                                />
                                <Button
                                    size="sm"
                                    disabled={checklists.length <= 1}
                                    aria-label={`Hapus langkah ${idx + 1}`}
                                    onClick={() => handleRemoveChecklist(item.localId)}
                                >
                                    Hapus
                                </Button>
                            </div>
                        ))}
                        <div>
                            <Button size="sm" variant="secondary" onClick={handleAddChecklist}>
                                + Tambah Langkah
                            </Button>
                        </div>
                    </div>
                )}

                {activeTab === 'packages' && (
                    <div className="space-y-4">
                        <p className="text-[11px] text-slate-600">
                            Atur 1 sampai 5 paket layanan. Gunakan satu baris per poin cakupan hasil kerja.
                        </p>
                        {packages.map((pkg, idx) => {
                            const matchedServer = simulation
                                ? findSimulatedPackageMatch(
                                    pkg.tierName,
                                    simulation.packages,
                                    idx,
                                )
                                : null;
                            return (
                                <div
                                    key={pkg.localId}
                                    className="space-y-3 rounded-xl border-2 border-slate-900 bg-white p-3.5"
                                >
                                    <div className="flex flex-wrap items-center justify-between gap-2">
                                        <span className="text-xs font-extrabold text-slate-950">
                                            Paket #{idx + 1}
                                        </span>
                                        <div className="flex flex-wrap items-center gap-2">
                                            {matchedServer && (
                                                <Button
                                                    size="sm"
                                                    variant="info"
                                                    onClick={() =>
                                                        handleApplyServerToPackage(pkg.localId, idx)
                                                    }
                                                >
                                                    Pakai Rekomendasi (
                                                    {matchedServer.currency.toUpperCase() === 'IDR'
                                                        ? formatRupiah(matchedServer.recommended_price)
                                                        : `${matchedServer.currency} ${matchedServer.recommended_price}`}
                                                    )
                                                </Button>
                                            )}
                                            <Button
                                                size="sm"
                                                disabled={packages.length <= 1}
                                                onClick={() => handleRemovePackage(pkg.localId)}
                                            >
                                                Hapus
                                            </Button>
                                        </div>
                                    </div>

                                    <div className="grid gap-3 sm:grid-cols-2">
                                        <div>
                                            <label className="mb-1 block text-[11px] font-bold text-slate-900">
                                                Nama paket
                                            </label>
                                            <input
                                                type="text"
                                                value={pkg.tierName}
                                                placeholder="Mis. Paket Standar"
                                                onChange={(e) =>
                                                    setPackages((prev) =>
                                                        prev.map((row) =>
                                                            row.localId === pkg.localId
                                                                ? { ...row, tierName: e.target.value }
                                                                : row,
                                                        ),
                                                    )
                                                }
                                                className={FIELD_CLASS}
                                            />
                                        </div>
                                        <div className="grid grid-cols-2 gap-2">
                                            <div>
                                                <label className="mb-1 block text-[11px] font-bold text-slate-900">
                                                    Mata uang
                                                </label>
                                                <input
                                                    type="text"
                                                    maxLength={5}
                                                    value={pkg.currency}
                                                    onChange={(e) =>
                                                        setPackages((prev) =>
                                                            prev.map((row) =>
                                                                row.localId === pkg.localId
                                                                    ? { ...row, currency: e.target.value.toUpperCase() }
                                                                    : row,
                                                            ),
                                                        )
                                                    }
                                                    className={FIELD_CLASS}
                                                />
                                            </div>
                                            <div>
                                                <label className="mb-1 block text-[11px] font-bold text-slate-900">
                                                    Estimasi jam
                                                </label>
                                                <input
                                                    type="number"
                                                    min={0.5}
                                                    step={0.5}
                                                    value={pkg.estimatedHoursText}
                                                    onChange={(e) =>
                                                        setPackages((prev) =>
                                                            prev.map((row) =>
                                                                row.localId === pkg.localId
                                                                    ? { ...row, estimatedHoursText: e.target.value }
                                                                    : row,
                                                            ),
                                                        )
                                                    }
                                                    className={FIELD_CLASS}
                                                />
                                            </div>
                                        </div>
                                    </div>

                                    <div className="grid gap-3 sm:grid-cols-2 sm:items-end">
                                        <div>
                                            <label className="mb-1 block text-[11px] font-bold text-slate-900">
                                                Harga paket
                                            </label>
                                            <input
                                                type="number"
                                                min={0}
                                                step={1000}
                                                value={pkg.priceAmountText}
                                                onChange={(e) =>
                                                    setPackages((prev) =>
                                                        prev.map((row) =>
                                                        row.localId === pkg.localId
                                                            ? { ...row, priceAmountText: e.target.value }
                                                            : row,
                                                        ),
                                                    )
                                                }
                                                className={FIELD_CLASS}
                                            />
                                        </div>
                                        <label className="flex cursor-pointer items-center gap-2 pb-2 text-xs font-bold text-slate-900">
                                        <input
                                            type="checkbox"
                                            checked={pkg.isEstimate}
                                            onChange={(e) =>
                                                setPackages((prev) =>
                                                    prev.map((row) =>
                                                    row.localId === pkg.localId
                                                        ? { ...row, isEstimate: e.target.checked }
                                                        : row,
                                                    ),
                                                )
                                            }
                                            className="h-4 w-4 accent-[#FFD600]"
                                        />
                                            Tandai harga sebagai ESTIMASI
                                        </label>
                                    </div>

                                    <div>
                                        <label className="mb-1 block text-[11px] font-bold text-slate-900">
                                            Cakupan hasil kerja (satu poin per baris)
                                        </label>
                                        <textarea
                                            rows={3}
                                            value={pkg.deliverablesText}
                                            placeholder={'Desain 1 halaman\n2 kali revisi'}
                                            onChange={(e) =>
                                                setPackages((prev) =>
                                                    prev.map((row) =>
                                                        row.localId === pkg.localId
                                                            ? { ...row, deliverablesText: e.target.value }
                                                            : row,
                                                    ),
                                                )
                                            }
                                            className={FIELD_CLASS}
                                        />
                                    </div>
                                </div>
                            );
                        })}

                        <div>
                            <Button
                                size="sm"
                                variant="secondary"
                                disabled={packages.length >= 5}
                                onClick={handleAddPackage}
                            >
                                + Tambah Paket Layanan ({packages.length}/5)
                            </Button>
                        </div>
                    </div>
                )}
            </div>
        </Modal>
    );
}