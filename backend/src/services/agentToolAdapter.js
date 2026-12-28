import { supabaseAdmin } from '../config/supabase.js';
import { env } from '../config/env.js';
import { createProfileService } from './profileService.js';
import * as hashUtil from './hashUtil.js';
import { AppError } from '../utils/AppError.js';
import { parsePortfolioContentJson } from '../validators/portfolioSchema.js';
import { renderPortfolioHtml } from './portfolioRenderer.js';

export const computeCanonicalHash =
    hashUtil.computeContentHash ||
    hashUtil.generateContentHash ||
    hashUtil.hashObject ||
    hashUtil.default;

const TRAILING_VERSION_TAG_RE = /\s*\(v\d+\)\s*$/i;

/**
* Memperbarui tag versi (vN) hanya jika berada di akhir judul.
* Tidak mengubah angka versi di tengah kalimat maupun judul tanpa tag (vN).
*/
export function bumpTrailingVersionInTitle(title, nextVersionNumber) {
    if (typeof title !== 'string') return title;
    const trimmed = title.trim();
    if (!TRAILING_VERSION_TAG_RE.test(trimmed)) {
        return title;
    }
    const base = trimmed.replace(TRAILING_VERSION_TAG_RE, '').trimEnd();
    return base ? `${base} (v${nextVersionNumber})` : `(v${nextVersionNumber})`;
}

/**
* Payload kanonikal untuk menghitung content_hash business_plans.
* Fungsi ini juga dipakai ulang di Fase 4 saat user mengedit rencana atau diverifikasi Approval Guard.
*/
export function buildBusinessPlanHashPayload({
    opportunity_id,
    service_description,
    target_client,
    scope_of_work,
    assumptions_and_estimates = [],
    checklist_items = [],
    service_packages = [],
}) {
    return {
        opportunity_id,
        service_description,
        target_client,
        scope_of_work,
        assumptions_and_estimates,
        checklist_items: checklist_items.map((item, idx) => ({
            title: item.title,
            is_completed: Boolean(item.is_completed),
            sort_order: item.sort_order ?? idx + 1,
        })),
        service_packages: service_packages.map((pkg) => ({
            tier_name: pkg.tier_name,
            deliverables: pkg.deliverables,
            estimated_hours: Number(pkg.estimated_hours),
            price_amount: Number(pkg.price_amount),
            currency: pkg.currency || 'IDR',
            is_estimate: Boolean(pkg.is_estimate),
        })),
    };
}

/**
* Payload kanonikal untuk menghitung content_hash business_assets.
*/
export function buildBusinessAssetHashPayload({
    business_plan_id,
    asset_type,
    title,
    content_body,
}) {
    return {
        business_plan_id,
        asset_type,
        title,
        content_body,
    };
}

/**
* Membuat objek toolContext yang disuntikkan ke runAgentOrchestrator untuk satu user.
*/
export function createSupabaseToolContext({
    userId,
    dbClient = supabaseAdmin,
    tavilyApiKey = env.TAVILY_API_KEY,
    fetchFn = globalThis.fetch,
    portfolioRenderer = renderPortfolioHtml,
}) {
    const profileSvc = createProfileService({ db: dbClient });

    return {
        userId,
        tavilyApiKey,
        fetchFn,

        async getUserSkills(targetUserId) {
            return profileSvc.getSkillProfileWithSkills(targetUserId);
        },

        async saveSkillAnalysis(targetUserId, payload) {
            // Verifikasi kepemilikan skill_profile_id
            const { data: profile, error: profileErr } = await dbClient
                .from('skill_profiles')
                .select('id, user_id')
                .eq('id', payload.skill_profile_id)
                .eq('user_id', targetUserId)
                .maybeSingle();

            if (profileErr || !profile) {
                throw new AppError(
                    'Skill profile tidak ditemukan atau bukan milik pengguna',
                    { statusCode: 404, code: 'SKILL_PROFILE_NOT_FOUND' }
                );
            }

            const { data, error } = await dbClient
                .from('skill_analyses')
                .insert({
                    skill_profile_id: payload.skill_profile_id,
                    user_id: targetUserId,
                    strengths: payload.strengths,
                    skill_overlaps: payload.skill_overlaps,
                    growth_areas: payload.growth_areas,
                    rationale: payload.rationale,
                    confidence_level: payload.confidence_level,
                })
                .select('*')
                .single();

            if (error) {
                throw new AppError(
                    'Gagal menyimpan hasil analisis skill',
                    { statusCode: 500, code: 'SAVE_SKILL_ANALYSIS_ERROR', details: error.message }
                );
            }

            return data;
        },

        async saveOpportunities(targetUserId, payload) {
            // Verifikasi kepemilikan skill_analysis_id
            const { data: analysis, error: analysisErr } = await dbClient
                .from('skill_analyses')
                .select('id, user_id')
                .eq('id', payload.skill_analysis_id)
                .eq('user_id', targetUserId)
                .maybeSingle();

            if (analysisErr || !analysis) {
                throw new AppError(
                    'Hasil analisis skill tidak ditemukan atau bukan milik pengguna',
                    { statusCode: 404, code: 'SKILL_ANALYSIS_NOT_FOUND' }
                );
            }

            const rowsToInsert = payload.opportunities.map((opp) => ({
                skill_analysis_id: payload.skill_analysis_id,
                user_id: targetUserId,
                title: opp.title,
                client_problem: opp.client_problem,
                target_client: opp.target_client,
                fit_reason: opp.fit_reason,
                assumptions: opp.assumptions,
                market_data_sources: opp.market_data_sources,
                rationale: opp.rationale,
                confidence_level: opp.confidence_level,
                is_selected: false,
            }));

            const { data, error } = await dbClient
                .from('opportunities')
                .insert(rowsToInsert)
                .select('*');

            if (error) {
                throw new AppError(
                    'Gagal menyimpan daftar peluang bisnis',
                    { statusCode: 500, code: 'SAVE_OPPORTUNITIES_ERROR', details: error.message }
                );
            }

            return {
                saved_count: data.length,
                opportunities: data,
            };
        },

        async saveBusinessPlan(targetUserId, payload) {
            // Verifikasi kepemilikan opportunity_id
            const { data: opportunity, error: oppErr } = await dbClient
                .from('opportunities')
                .select('id, user_id')
                .eq('id', payload.opportunity_id)
                .eq('user_id', targetUserId)
                .maybeSingle();

            if (oppErr || !opportunity) {
                throw new AppError(
                    'Peluang terpilih tidak ditemukan atau bukan milik pengguna',
                    { statusCode: 404, code: 'OPPORTUNITY_NOT_FOUND' }
                );
            }

            // Hitung nomor versi berikutnya jika pernah ada rencana pada peluang yang sama
            const { data: existingPlans } = await dbClient
                .from('business_plans')
                .select('id, version_number')
                .eq('opportunity_id', payload.opportunity_id)
                .eq('user_id', targetUserId)
                .order('version_number', { ascending: false });

            const nextVersion =
                existingPlans && existingPlans.length > 0
                    ? existingPlans[0].version_number + 1
                    : 1;

            if (existingPlans && existingPlans.length > 0) {
                await dbClient
                    .from('business_plans')
                    .update({ is_current_version: false })
                    .eq('opportunity_id', payload.opportunity_id)
                    .eq('user_id', targetUserId);
            }

            const contentHash = computeCanonicalHash(
                buildBusinessPlanHashPayload(payload)
            );

            const { data: createdPlan, error: planErr } = await dbClient
                .from('business_plans')
                .insert({
                    opportunity_id: payload.opportunity_id,
                    user_id: targetUserId,
                    version_number: nextVersion,
                    is_current_version: true,
                    status: 'draft',
                    service_description: payload.service_description,
                    target_client: payload.target_client,
                    scope_of_work: payload.scope_of_work,
                    assumptions_and_estimates: payload.assumptions_and_estimates,
                    rationale: payload.rationale,
                    confidence_level: payload.confidence_level,
                    content_hash: contentHash,
                })
                .select('*')
                .single();

            if (planErr) {
                throw new AppError(
                    'Gagal menyimpan rencana bisnis',
                    { statusCode: 500, code: 'SAVE_BUSINESS_PLAN_ERROR', details: planErr.message }
                );
            }

            const checklistRows = payload.checklist_items.map((item, index) => ({
                business_plan_id: createdPlan.id,
                title: item.title,
                is_completed: false,
                sort_order: item.sort_order ?? index + 1,
            }));

            const { data: savedChecklist, error: checkErr } = await dbClient
                .from('plan_checklist_items')
                .insert(checklistRows)
                .select('*');

            if (checkErr) {
                throw new AppError(
                    'Gagal menyimpan checklist rencana bisnis',
                    { statusCode: 500, code: 'SAVE_CHECKLIST_ERROR', details: checkErr.message }
                );
            }

            const packageRows = payload.service_packages.map((pkg) => ({
                business_plan_id: createdPlan.id,
                tier_name: pkg.tier_name,
                deliverables: pkg.deliverables,
                estimated_hours: pkg.estimated_hours,
                price_amount: pkg.price_amount,
                currency: pkg.currency || 'IDR',
                is_estimate: pkg.is_estimate ?? true,
                simulated_clients_per_month: pkg.simulated_clients_per_month ?? 1,
                simulated_monthly_income:
                pkg.simulated_monthly_income ||
                pkg.price_amount * (pkg.simulated_clients_per_month ?? 1),
            }));

            const { data: savedPackages, error: pkgErr } = await dbClient
                .from('service_packages')
                .insert(packageRows)
                .select('*');

            if (pkgErr) {
                throw new AppError(
                    'Gagal menyimpan paket layanan bisnis',
                    { statusCode: 500, code: 'SAVE_PACKAGES_ERROR', details: pkgErr.message }
                );
            }

            return {
                ...createdPlan,
                checklist_items: savedChecklist,
                service_packages: savedPackages,
            };
        },

        async saveBusinessAsset(targetUserId, payload) {
            // Verifikasi kepemilikan business_plan_id
            const { data: plan, error: planErr } = await dbClient
                .from('business_plans')
                .select('id, user_id')
                .eq('id', payload.business_plan_id)
                .eq('user_id', targetUserId)
                .maybeSingle();

            if (planErr || !plan) {
                throw new AppError(
                    'Rencana bisnis tidak ditemukan atau bukan milik pengguna',
                    { statusCode: 404, code: 'BUSINESS_PLAN_NOT_FOUND' }
                );
            }

            const hasContentJson = payload.content_json !== undefined;
            if (hasContentJson && payload.asset_type !== 'portfolio_html') {
                throw new AppError(
                    'Data terstruktur (content_json) hanya didukung untuk aset portofolio HTML',
                    { statusCode: 400, code: 'CONTENT_JSON_NOT_SUPPORTED' }
                );
            }

            // Hitung nomor versi berikutnya untuk asset_type yang sama pada rencana ini
            const { data: existingAssets, error: versionFetchErr } = await dbClient
                .from('business_assets')
                .select('id, version_number')
                .eq('business_plan_id', payload.business_plan_id)
                .eq('user_id', targetUserId)
                .eq('asset_type', payload.asset_type)
                .order('version_number', { ascending: false });

            if (versionFetchErr) {
                throw new AppError(
                    'Gagal memeriksa riwayat versi aset bisnis sebelumnya',
                    {
                        statusCode: 500,
                        code: 'ASSET_VERSION_CHECK_ERROR',
                        details: versionFetchErr.message,
                    }
                );
            }

            const nextVersion =
                existingAssets && existingAssets.length > 0
                    ? existingAssets[0].version_number + 1
                    : 1;

            // Sinkronkan tag (vN) di akhir judul lalu pakai nilai identik untuk render, hash & insert
            const normalizedTitle = bumpTrailingVersionInTitle(
                payload.title,
                nextVersion
            );

            let normalizedContentJson;
            let finalContentBody = payload.content_body;

            if (hasContentJson) {
                normalizedContentJson = parsePortfolioContentJson(payload.content_json);
                finalContentBody = portfolioRenderer(normalizedContentJson, {
                    title: normalizedTitle,
                });

                if (typeof finalContentBody !== 'string' || !finalContentBody.trim()) {
                    throw new AppError(
                        'Gagal merender HTML portofolio dari content_json',
                        { statusCode: 500, code: 'PORTFOLIO_RENDER_ERROR' }
                    );
                }
            } else if (typeof finalContentBody !== 'string' || !finalContentBody.trim()) {
                throw new AppError(
                    'Konten draf aset (content_body atau content_json untuk portofolio) wajib diisi',
                    { statusCode: 400, code: 'ASSET_CONTENT_EMPTY' }
                );
            }

            // Nonaktifkan versi lama hanya setelah validasi & render HTML berhasil
            if (existingAssets && existingAssets.length > 0) {
                const { error: deactivateErr } = await dbClient
                    .from('business_assets')
                    .update({ is_current_version: false })
                    .eq('business_plan_id', payload.business_plan_id)
                    .eq('user_id', targetUserId)
                    .eq('asset_type', payload.asset_type);

                if (deactivateErr) {
                    throw new AppError(
                        'Gagal memperbarui penanda versi aktif aset sebelumnya',
                        {
                            statusCode: 500,
                            code: 'ASSET_DEACTIVATE_VERSION_ERROR',
                            details: deactivateErr.message,
                        }
                    );
                }
            }

            const contentHash = computeCanonicalHash(
                buildBusinessAssetHashPayload({
                    business_plan_id: payload.business_plan_id,
                    asset_type: payload.asset_type,
                    title: normalizedTitle,
                    content_body: finalContentBody,
                })
            );

            const insertPayload = {
                business_plan_id: payload.business_plan_id,
                user_id: targetUserId,
                asset_type: payload.asset_type,
                title: normalizedTitle,
                version_number: nextVersion,
                is_current_version: true,
                status: 'draft',
                content_body: finalContentBody,
                file_url: null,
                content_hash: contentHash,
            };

            if (hasContentJson) {
                insertPayload.content_json = normalizedContentJson;
            }

            const { data: createdAsset, error: assetErr } = await dbClient
                .from('business_assets')
                .insert(insertPayload)
                .select('*')
                .single();

            if (assetErr) {
                throw new AppError(
                    'Gagal menyimpan draf aset bisnis',
                    { statusCode: 500, code: 'SAVE_BUSINESS_ASSET_ERROR', details: assetErr.message }
                );
            }

            return createdAsset;
        },
    };
}