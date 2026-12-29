import { calculatePricingBreakdown } from '@skillbridge/ai-agent';
import { supabaseAdmin } from '../config/supabase.js';
import { AppError } from '../utils/AppError.js';
import {
    buildBusinessPlanHashPayload,
    computeCanonicalHash,
} from './agentToolAdapter.js';

const LOCKED_STATUSES = new Set(['finalized', 'published']);

export function createPlanService({ db = supabaseAdmin } = {}) {
    /**
    * Helper internal: ambil checklist dan paket layanan milik satu business_plan.
    */
    async function fetchPlanChildren(businessPlanId) {
        const [{ data: checklists, error: checkErr }, { data: packages, error: pkgErr }] =
            await Promise.all([
                db
                    .from('plan_checklist_items')
                    .select('*')
                    .eq('business_plan_id', businessPlanId)
                    .order('sort_order', { ascending: true }),
                db
                    .from('service_packages')
                    .select('*')
                    .eq('business_plan_id', businessPlanId)
                    .order('price_amount', { ascending: true }),
            ]);

        if (checkErr || pkgErr) {
            throw new AppError('Gagal mengambil rincian checklist atau paket layanan', {
                statusCode: 500,
                code: 'PLAN_CHILDREN_FETCH_ERROR',
                details: checkErr?.message || pkgErr?.message,
            });
        }

        return {
            checklist_items: checklists ?? [],
            service_packages: packages ?? [],
        };
    }

    /**
    * Daftar rencana bisnis milik user (default hanya versi aktif terbaru).
    */
    async function listUserPlans(userId, { currentOnly = true } = {}) {
        let query = db
            .from('business_plans')
            .select('*')
            .eq('user_id', userId)
            .order('created_at', { ascending: false });

        if (currentOnly) {
            query = query.eq('is_current_version', true);
        }

        const { data, error } = await query;

        if (error) {
            throw new AppError('Gagal mengambil daftar rencana bisnis', {
                statusCode: 500,
                code: 'PLAN_LIST_ERROR',
                details: error.message,
            });
        }

        return data ?? [];
    }

    /**
    * Detail lengkap 1 rencana bisnis beserta checklist_items & service_packages.
    */
    async function getPlanById(userId, planId) {
        const { data: plan, error } = await db
            .from('business_plans')
            .select('*')
            .eq('id', planId)
            .eq('user_id', userId)
            .maybeSingle();

        if (error) {
            throw new AppError('Gagal mengambil detail rencana bisnis', {
                statusCode: 500,
                code: 'PLAN_FETCH_ERROR',
                details: error.message,
            });
        }

        if (!plan) {
            throw new AppError('Rencana bisnis tidak ditemukan atau bukan milik Anda', {
                statusCode: 404,
                code: 'BUSINESS_PLAN_NOT_FOUND',
            });
        }

        const children = await fetchPlanChildren(plan.id);
        return {
            ...plan,
            ...children,
        };
    }

    /**
    * Memperbarui draf rencana bisnis (deskripsi, scope, checklist, paket layanan),
    * menghitung ulang SHA-256 content_hash, dan mereset status ke 'draft'.
    */
    async function updatePlan(userId, planId, payload) {
        const existing = await getPlanById(userId, planId);

        if (LOCKED_STATUSES.has(existing.status)) {
            throw new AppError(
                'Rencana bisnis yang sudah difinalisasi atau dipublikasikan tidak dapat diedit langsung. Buat versi revisi baru terlebih dahulu.',
                {
                    statusCode: 400,
                    code: 'ITEM_LOCKED',
                }
            );
        }

        let nextChecklist = existing.checklist_items;
        if (Array.isArray(payload.checklist_items)) {
            await db
                .from('plan_checklist_items')
                .delete()
                .eq('business_plan_id', planId);

            const checklistRows = payload.checklist_items.map((item, idx) => ({
                business_plan_id: planId,
                title: item.title,
                is_completed: Boolean(item.is_completed),
                sort_order: item.sort_order ?? idx + 1,
            }));

            const { data: insertedChecklist, error: checkErr } = await db
                .from('plan_checklist_items')
                .insert(checklistRows)
                .select('*');

            if (checkErr) {
                throw new AppError('Gagal memperbarui daftar checklist', {
                    statusCode: 500,
                    code: 'CHECKLIST_UPDATE_ERROR',
                    details: checkErr.message,
                });
            }

            nextChecklist = insertedChecklist ?? [];
        }

        let nextPackages = existing.service_packages;
        if (Array.isArray(payload.service_packages)) {
            await db
                .from('service_packages')
                .delete()
                .eq('business_plan_id', planId);

            const packageRows = payload.service_packages.map((pkg) => ({
                business_plan_id: planId,
                tier_name: pkg.tier_name,
                deliverables: pkg.deliverables,
                estimated_hours: pkg.estimated_hours,
                price_amount: pkg.price_amount,
                currency: pkg.currency || 'IDR',
                is_estimate: pkg.is_estimate ?? true,
                simulated_clients_per_month: pkg.simulated_clients_per_month ?? 1,
                simulated_monthly_income:
                    pkg.simulated_monthly_income ??
                    pkg.price_amount * (pkg.simulated_clients_per_month ?? 1),
            }));

            const { data: insertedPackages, error: pkgErr } = await db
                .from('service_packages')
                .insert(packageRows)
                .select('*');

            if (pkgErr) {
                throw new AppError('Gagal memperbarui paket layanan', {
                    statusCode: 500,
                    code: 'PACKAGES_UPDATE_ERROR',
                    details: pkgErr.message,
                });
            }

            nextPackages = insertedPackages ?? [];
        }

        const mergedPlanFields = {
            opportunity_id: existing.opportunity_id,
            service_description:
                payload.service_description ?? existing.service_description,
            target_client: payload.target_client ?? existing.target_client,
            scope_of_work: payload.scope_of_work ?? existing.scope_of_work,
            assumptions_and_estimates:
                payload.assumptions_and_estimates ?? existing.assumptions_and_estimates,
            checklist_items: nextChecklist,
            service_packages: nextPackages,
        };

        const nextHash = computeCanonicalHash(
            buildBusinessPlanHashPayload(mergedPlanFields)
        );

        const { data: updatedPlan, error: updateErr } = await db
            .from('business_plans')
            .update({
                service_description: mergedPlanFields.service_description,
                target_client: mergedPlanFields.target_client,
                scope_of_work: mergedPlanFields.scope_of_work,
                assumptions_and_estimates: mergedPlanFields.assumptions_and_estimates,
                status: 'draft',
                content_hash: nextHash,
            })
            .eq('id', planId)
            .eq('user_id', userId)
            .select('*')
            .single();

        if (updateErr) {
            throw new AppError('Gagal menyimpan perubahan rencana bisnis', {
                statusCode: 500,
                code: 'PLAN_UPDATE_ERROR',
                details: updateErr.message,
            });
        }

        return {
            ...updatedPlan,
            checklist_items: nextChecklist,
            service_packages: nextPackages,
        };
    }

    /**
    * Mencentang atau mengubah 1 item checklist sekaligus menyinkronkan content_hash induknya.
    */
    async function updateChecklistItem(userId, planId, itemId, payload) {
        const existingPlan = await getPlanById(userId, planId);

        if (LOCKED_STATUSES.has(existingPlan.status)) {
            throw new AppError(
                'Checklist pada rencana bisnis yang sudah difinalisasi tidak dapat diubah langsung.',
                {
                    statusCode: 400,
                    code: 'ITEM_LOCKED',
                }
            );
        }

        const targetItem = existingPlan.checklist_items.find((i) => i.id === itemId);
        if (!targetItem) {
            throw new AppError('Item checklist tidak ditemukan pada rencana bisnis ini', {
                statusCode: 404,
                code: 'CHECKLIST_ITEM_NOT_FOUND',
            });
        }

        const { data: updatedItem, error: itemErr } = await db
            .from('plan_checklist_items')
            .update({
                ...(payload.title !== undefined ? { title: payload.title } : {}),
                ...(payload.is_completed !== undefined
                    ? { is_completed: Boolean(payload.is_completed) }
                    : {}),
            })
            .eq('id', itemId)
            .eq('business_plan_id', planId)
            .select('*')
            .single();

        if (itemErr) {
            throw new AppError('Gagal memperbarui status checklist', {
                statusCode: 500,
                code: 'CHECKLIST_ITEM_UPDATE_ERROR',
                details: itemErr.message,
            });
        }

        const updatedChecklist = existingPlan.checklist_items.map((item) =>
            item.id === itemId ? updatedItem : item
        );

        const nextHash = computeCanonicalHash(
            buildBusinessPlanHashPayload({
                ...existingPlan,
                checklist_items: updatedChecklist,
                service_packages: existingPlan.service_packages,
            })
        );

        await db
            .from('business_plans')
            .update({
                status: 'draft',
                content_hash: nextHash,
            })
            .eq('id', planId)
            .eq('user_id', userId);

        return {
            item: updatedItem,
            business_plan_id: planId,
            content_hash: nextHash,
        };
    }

    /**
    * Simulasi harga paket & estimasi pendapatan bulanan secara deterministik (F4).
    */
    function simulatePricing(payload) {
        return calculatePricingBreakdown({
            weeklyAvailableHours: payload.weekly_available_hours,
            monthlyIncomeTarget: payload.monthly_income_target ?? 0,
            packages: payload.packages ?? [],
            currency: payload.currency ?? 'IDR',
        });
    }

    /**
    * Mengambil seluruh riwayat versi rencana bisnis (vN .. v1) dalam lineage opportunity yang sama,
    * lengkap dengan rincian checklist dan paket layanan tiap versi.
    */
    async function listPlanVersions(userId, planId) {
        const anchorPlan = await getPlanById(userId, planId);

        const { data: versions, error } = await db
            .from('business_plans')
            .select('*')
            .eq('user_id', userId)
            .eq('opportunity_id', anchorPlan.opportunity_id)
            .order('version_number', { ascending: false });

        if (error) {
            throw new AppError('Gagal mengambil riwayat versi rencana bisnis', {
                statusCode: 500,
                code: 'PLAN_VERSIONS_FETCH_ERROR',
                details: error.message,
            });
        }

        const versionList = versions ?? [];
        if (versionList.length === 0) {
            return [];
        }

        const planIds = versionList.map((v) => v.id);
        const [{ data: allChecklists, error: checkErr }, { data: allPackages, error: pkgErr }] =
            await Promise.all([
                db
                    .from('plan_checklist_items')
                    .select('*')
                    .in('business_plan_id', planIds)
                    .order('sort_order', { ascending: true }),
                db
                    .from('service_packages')
                    .select('*')
                    .in('business_plan_id', planIds)
                    .order('price_amount', { ascending: true }),
            ]);

        if (checkErr || pkgErr) {
            throw new AppError('Gagal mengambil detail item pada riwayat versi rencana', {
                statusCode: 500,
                code: 'PLAN_VERSIONS_CHILDREN_ERROR',
                details: checkErr?.message || pkgErr?.message,
            });
        }

        return versionList.map((ver) => ({
            ...ver,
            checklist_items: (allChecklists ?? []).filter(
                (c) => c.business_plan_id === ver.id
            ),
            service_packages: (allPackages ?? []).filter(
                (p) => p.business_plan_id === ver.id
            ),
        }));
    }

    /**
    * Clone-on-Revision:
    * Menyalin rencana bisnis beserta checklist & paket layanannya ke versi baru (version_number + 1)
    * berstatus 'draft' dengan is_current_version = true, serta menonaktifkan versi lama.
    */
    async function createPlanRevision(userId, planId, { markSourceStatus } = {}) {
        const sourcePlan = await getPlanById(userId, planId);

        const { data: existingVersions, error: verErr } = await db
            .from('business_plans')
            .select('id, version_number')
            .eq('user_id', userId)
            .eq('opportunity_id', sourcePlan.opportunity_id)
            .order('version_number', { ascending: false });

        if (verErr) {
            throw new AppError('Gagal memeriksa nomor versi rencana bisnis', {
                statusCode: 500,
                code: 'PLAN_VERSION_CHECK_ERROR',
                details: verErr.message,
            });
        }

        const highestVersion =
            existingVersions && existingVersions.length > 0
                ? existingVersions[0].version_number
                : sourcePlan.version_number;
        const nextVersionNumber = highestVersion + 1;

        // 1. Nonaktifkan is_current_version pada seluruh versi lama di lineage ini
        const { error: deactivateErr } = await db
            .from('business_plans')
            .update({ is_current_version: false })
            .eq('user_id', userId)
            .eq('opportunity_id', sourcePlan.opportunity_id);

        if (deactivateErr) {
            throw new AppError('Gagal memperbarui penanda versi aktif sebelumnya', {
                statusCode: 500,
                code: 'PLAN_DEACTIVATE_VERSION_ERROR',
                details: deactivateErr.message,
            });
        }

        // 2. Jika dipicu oleh keputusan revision_requested di Approval Center, tandai status versi asal
        if (markSourceStatus) {
            await db
                .from('business_plans')
                .update({
                    status: markSourceStatus,
                    is_current_version: false,
                })
                .eq('id', sourcePlan.id)
                .eq('user_id', userId);
        }

        // 3. Hitung ulang SHA-256 content_hash kanonikal untuk versi baru
        const nextHash = computeCanonicalHash(
            buildBusinessPlanHashPayload({
                opportunity_id: sourcePlan.opportunity_id,
                service_description: sourcePlan.service_description,
                target_client: sourcePlan.target_client,
                scope_of_work: sourcePlan.scope_of_work,
                assumptions_and_estimates: sourcePlan.assumptions_and_estimates,
                checklist_items: sourcePlan.checklist_items,
                service_packages: sourcePlan.service_packages,
            })
        );

        // 4. Sisipkan baris business_plans baru berstatus 'draft'
        const { data: createdPlan, error: createErr } = await db
            .from('business_plans')
            .insert({
                opportunity_id: sourcePlan.opportunity_id,
                user_id: userId,
                version_number: nextVersionNumber,
                is_current_version: true,
                status: 'draft',
                service_description: sourcePlan.service_description,
                target_client: sourcePlan.target_client,
                scope_of_work: sourcePlan.scope_of_work,
                assumptions_and_estimates: sourcePlan.assumptions_and_estimates,
                rationale: sourcePlan.rationale,
                confidence_level: sourcePlan.confidence_level,
                content_hash: nextHash,
            })
            .select('*')
            .single();

        if (createErr) {
            throw new AppError('Gagal membuat versi revisi rencana bisnis', {
                statusCode: 500,
                code: 'PLAN_REVISION_CREATE_ERROR',
                details: createErr.message,
            });
        }

        // 5. Duplikasi plan_checklist_items ke versi baru
        let clonedChecklists = [];
        if (sourcePlan.checklist_items.length > 0) {
            const checklistRows = sourcePlan.checklist_items.map((item, idx) => ({
                business_plan_id: createdPlan.id,
                title: item.title,
                is_completed: Boolean(item.is_completed),
                sort_order: item.sort_order ?? idx + 1,
            }));

            const { data: insertedChecklist, error: checkErr } = await db
                .from('plan_checklist_items')
                .insert(checklistRows)
                .select('*');

            if (checkErr) {
                throw new AppError('Gagal menyalin checklist ke versi revisi baru', {
                    statusCode: 500,
                    code: 'PLAN_REVISION_CHECKLIST_ERROR',
                    details: checkErr.message,
                });
            }
            clonedChecklists = insertedChecklist ?? [];
        }

        // 6. Duplikasi service_packages ke versi baru
        let clonedPackages = [];
        if (sourcePlan.service_packages.length > 0) {
            const packageRows = sourcePlan.service_packages.map((pkg) => ({
                business_plan_id: createdPlan.id,
                tier_name: pkg.tier_name,
                deliverables: pkg.deliverables,
                estimated_hours: pkg.estimated_hours,
                price_amount: pkg.price_amount,
                currency: pkg.currency || 'IDR',
                is_estimate: pkg.is_estimate ?? true,
                simulated_clients_per_month: pkg.simulated_clients_per_month ?? 1,
                simulated_monthly_income: pkg.simulated_monthly_income ?? 0,
            }));

            const { data: insertedPackages, error: pkgErr } = await db
                .from('service_packages')
                .insert(packageRows)
                .select('*');

            if (pkgErr) {
                throw new AppError('Gagal menyalin paket layanan ke versi revisi baru', {
                    statusCode: 500,
                    code: 'PLAN_REVISION_PACKAGES_ERROR',
                    details: pkgErr.message,
                });
            }
            clonedPackages = insertedPackages ?? [];
        }

        return {
            previous_version_id: sourcePlan.id,
            new_version: {
                ...createdPlan,
                checklist_items: clonedChecklists,
                service_packages: clonedPackages,
            },
        };
    }

    return {
        listUserPlans,
        getPlanById,
        updatePlan,
        updateChecklistItem,
        simulatePricing,
        listPlanVersions,
        createPlanRevision,
    };
}

export const planService = createPlanService();