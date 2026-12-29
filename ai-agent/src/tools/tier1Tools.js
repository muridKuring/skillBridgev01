import { Type } from '@google/genai';
import { z } from 'zod';
import { APPROVAL_LEVELS } from '../orchestrator/activityLogger.js';
import { executeMarketSearch } from './marketResearchTool.js';
import { calculatePricingBreakdown } from './pricingTool.js';

const confidenceLevelSchema = z.enum(['high', 'medium', 'low']);

const saveSkillAnalysisArgsSchema = z.object({
    skill_profile_id: z.string().uuid('skill_profile_id harus berupa UUID valid'),
    strengths: z.array(z.string().min(1)).min(1, 'Minimal 1 kekuatan utama wajib diisi'),
    skill_overlaps: z.array(z.string()).default([]),
    growth_areas: z.array(z.string()).default([]),
    rationale: z.string().min(10, 'rationale wajib menjelaskan alasan analisis'),
    confidence_level: confidenceLevelSchema,
});

const opportunityItemSchema = z.object({
    title: z.string().min(3),
    client_problem: z.string().min(5),
    target_client: z.string().min(3),
    fit_reason: z.string().min(5),
    assumptions: z.array(z.string()).default([]),
    market_data_sources: z
        .array(
            z.object({
                title: z.string().optional(),
                url: z.string().optional(),
                note: z.string().optional(),
            })
        )
        .default([]),
    rationale: z.string().min(10),
    confidence_level: confidenceLevelSchema,
});

const saveOpportunityArgsSchema = z.object({
    skill_analysis_id: z.string().uuid('skill_analysis_id harus berupa UUID valid'),
    opportunities: z
        .array(opportunityItemSchema)
        .min(3, 'Harus mengusulkan minimal 3 ide peluang')
        .max(5, 'Maksimal 5 ide peluang'),
});

const saveBusinessPlanArgsSchema = z.object({
    opportunity_id: z.string().uuid('opportunity_id harus berupa UUID valid'),
    service_description: z.string().min(10),
    target_client: z.string().min(5),
    scope_of_work: z.string().min(10),
    assumptions_and_estimates: z.array(z.string()).default([]),
    rationale: z.string().min(10),
    confidence_level: confidenceLevelSchema,
    checklist_items: z
        .array(
            z.object({
                title: z.string().min(3),
                sort_order: z.number().int().nonnegative().optional(),
            })
        )
        .min(3, 'Minimal 3 langkah checklist kerja wajib dibuat'),
    service_packages: z
        .array(
            z.object({
                tier_name: z.string().min(2),
                deliverables: z.array(z.string().min(1)).min(1),
                estimated_hours: z.number().positive(),
                price_amount: z.number().nonnegative(),
                currency: z.string().default('IDR'),
                is_estimate: z.boolean().default(true),
                simulated_clients_per_month: z.number().int().nonnegative().default(1),
                simulated_monthly_income: z.number().nonnegative().default(0),
            })
        )
        .min(2, 'Minimal 2 paket layanan wajib dibuat')
        .max(3, 'Maksimal 3 paket layanan'),
});

const EMAIL_REGEX =
    /^[a-zA-Z0-9._%+-]+@(?:[a-zA-Z0-9](?:[a-zA-Z0-9-]*[a-zA-Z0-9])?\.)+[a-zA-Z]{2,}$/;

function isValidEmail(val) {
    if (typeof val !== 'string' || val.length < 5 || val.length > 254) return false;
    if (/[\s\r\n\0]/.test(val) || val.includes('..')) return false;
    const [localPart] = val.split('@');
    if (!localPart || localPart.startsWith('.') || localPart.endsWith('.')) return false;
    return EMAIL_REGEX.test(val);
}

function isValidHttps(raw) {
    if (typeof raw !== 'string' || !raw || /[\s\r\n\0]/.test(raw)) return false;
    try {
        const parsed = new URL(raw);
        return (
            parsed.protocol === 'https:' &&
            Boolean(parsed.hostname) &&
            parsed.hostname.includes('.') &&
            !parsed.username &&
            !parsed.password
        );
    } catch {
        return false;
    }
}

function isValidContact(raw) {
    if (isValidHttps(raw)) return true;
    if (typeof raw !== 'string' || !raw || /[\s\r\n\0]/.test(raw)) return false;
    try {
        const parsed = new URL(raw);
        if (parsed.protocol !== 'mailto:' || parsed.hostname || parsed.username || parsed.password) {
            return false;
        }
        if (parsed.search || parsed.hash) return false;
        return isValidEmail(decodeURIComponent(parsed.pathname || ''));
    } catch {
        return false;
    }
}

const emptyOrStr = (val) => (val === null || val === undefined ? '' : typeof val === 'string' ? val.trim() : val);
const yearOrStr = (val) => {
    if (val === null || val === undefined) return '';
    if (typeof val === 'number' && Number.isInteger(val)) return String(val);
    return typeof val === 'string' ? val.trim() : val;
};

const portfolioContentJsonArgsSchema = z.object({
    name: z.string().trim().min(1, 'name portofolio wajib diisi').max(120),
    role: z.string().trim().min(1, 'role portofolio wajib diisi').max(120),
    photo: z.preprocess(
        emptyOrStr,
        z.string().max(1000).refine((v) => v === '' || isValidHttps(v), 'photo wajib kosong atau https:// valid')
    ),
    email: z.preprocess(
        emptyOrStr,
        z.string().max(254).refine((v) => v === '' || isValidEmail(v), 'email wajib kosong atau email valid')
    ),
    headline: z.preprocess(emptyOrStr, z.string().max(300)),
    about: z.preprocess(emptyOrStr, z.string().max(2000)),
    contacts: z.preprocess(
        (v) => (v === null || v === undefined ? [] : v),
        z.array(
            z.object({
                label: z.string().trim().min(1).max(50),
                url: z.string().trim().max(500).refine(isValidContact, 'URL kontak wajib https:// atau mailto: valid'),
            })
        ).max(10)
    ),
    projects: z.preprocess(
        (v) => (v === null || v === undefined ? [] : v),
        z.array(
            z.object({
                title: z.string().trim().min(1).max(200),
                role: z.preprocess(emptyOrStr, z.string().max(100)),
                year: z.preprocess(yearOrStr, z.string().max(20)),
                image: z.preprocess(
                    emptyOrStr,
                    z.string().max(1000).refine((v) => v === '' || isValidHttps(v), 'image proyek wajib kosong atau https:// valid')
                ),
                link: z.preprocess(
                    emptyOrStr,
                    z.string().max(500).refine((v) => v === '' || isValidHttps(v), 'link proyek wajib kosong atau https:// valid')
                ),
                description: z.preprocess(emptyOrStr, z.string().max(1000)),
            })
        ).max(20)
    ),
    services: z.preprocess(
        (v) => (v === null || v === undefined ? [] : v),
        z.array(
            z.object({
                name: z.string().trim().min(1).max(150),
                detail: z.preprocess(emptyOrStr, z.string().max(500)),
                price: z.preprocess(emptyOrStr, z.string().max(80)),
            })
        ).max(10)
    ),
    skills: z.preprocess(
        (v) => (v === null || v === undefined ? [] : v),
        z.array(z.string().trim().min(1).max(80)).max(30)
    ),
});

const saveBusinessAssetArgsSchema = z
    .object({
        business_plan_id: z.string().uuid('business_plan_id harus berupa UUID valid'),
        asset_type: z.enum(['portfolio_html', 'proposal_pdf', 'pitch_draft']),
        title: z.string().min(3),
        content_body: z.string().optional(),
        content_json: portfolioContentJsonArgsSchema.optional(),
    })
    .superRefine((data, ctx) => {
        if (data.asset_type === 'portfolio_html') {
            const hasJson = data.content_json !== undefined;
            const hasBody =
                typeof data.content_body === 'string' && data.content_body.trim().length >= 20;
            if (!hasJson && !hasBody) {
                ctx.addIssue({
                    code: 'custom',
                    path: ['content_json'],
                    message: 'Untuk portfolio_html, content_json terstruktur wajib diisi',
                });
            }
            return;
        }

        if (data.content_json !== undefined) {
            ctx.addIssue({
                code: 'custom',
                path: ['content_json'],
                message: 'content_json hanya diperbolehkan untuk asset_type portfolio_html',
            });
        }

        if (typeof data.content_body !== 'string' || data.content_body.trim().length < 20) {
            ctx.addIssue({
                code: 'custom',
                path: ['content_body'],
                message: 'Konten draf aset tidak boleh kosong (minimal 20 karakter)',
            });
        }
    });

function requireAdapterFn(context, fnName) {
    if (!context || typeof context[fnName] !== 'function') {
        throw new Error(`Tool adapter "${fnName}" belum disuntikkan ke dalam toolContext`);
    }
    return context[fnName];
}

/**
* Membangun daftar lengkap 7 Tool Tingkat 1 (Auto-save Draft) untuk Gemini Function Calling.
*/
export function createTier1Tools() {
    return [
        // 1. get_user_skills (F1/F2)
        {
            approvalLevel: APPROVAL_LEVELS.AUTO_DRAFT,
            declaration: {
                name: 'get_user_skills',
                description:
                    'Mengambil profil keterampilan pengguna (tujuan, jam luang per minggu, target penghasilan, catatan) beserta daftar skill dan contoh proyeknya.',
                parameters: {
                    type: Type.OBJECT,
                    properties: {},
                },
            },
            handler: async (_args, context) => {
                const getUserSkills = requireAdapterFn(context, 'getUserSkills');
                const profile = await getUserSkills(context.userId);
                if (!profile) {
                    throw new Error(
                        'Profil keterampilan pengguna belum diisi. Minta pengguna melengkapi Skill Profile terlebih dahulu.'
                    );
                }
                return profile;
            },
        },

        // 2. save_skill_analysis (F2 & F9)
        {
            approvalLevel: APPROVAL_LEVELS.AUTO_DRAFT,
            declaration: {
                name: 'save_skill_analysis',
                description:
                    'Menyimpan hasil analisis kekuatan skill, irisan skill, dan area pengembangan pengguna ke database lengkap dengan alasan (rationale) dan tingkat keyakinan.',
                parameters: {
                    type: Type.OBJECT,
                    properties: {
                        skill_profile_id: {
                            type: Type.STRING,
                            description: 'UUID dari skill_profiles milik pengguna',
                        },
                        strengths: {
                            type: Type.ARRAY,
                            items: { type: Type.STRING },
                            description: 'Daftar kekuatan utama berdasarkan skill dan proyek pengguna',
                        },
                        skill_overlaps: {
                            type: Type.ARRAY,
                            items: { type: Type.STRING },
                            description: 'Kombinasi atau irisan antar-skill yang saling menguatkan',
                        },
                        growth_areas: {
                            type: Type.ARRAY,
                            items: { type: Type.STRING },
                            description: 'Area keterampilan yang perlu ditingkatkan untuk siap jual',
                        },
                        rationale: {
                            type: Type.STRING,
                            description: 'Penjelasan logis mengapa analisis ini disimpulkan dari data profil',
                        },
                        confidence_level: {
                            type: Type.STRING,
                            enum: ['high', 'medium', 'low'],
                            description: 'Tingkat keyakinan analisis berdasarkan kelengkapan data profil',
                        },
                    },
                    required: [
                        'skill_profile_id',
                        'strengths',
                        'skill_overlaps',
                        'growth_areas',
                        'rationale',
                        'confidence_level',
                    ],
                },
            },
            handler: async (args, context) => {
                const parsed = saveSkillAnalysisArgsSchema.parse(args);
                const saveSkillAnalysis = requireAdapterFn(context, 'saveSkillAnalysis');
                return saveSkillAnalysis(context.userId, parsed);
            },
        },

        // 3. search_market_data (F3)
        {
            approvalLevel: APPROVAL_LEVELS.AUTO_DRAFT,
            declaration: {
                name: 'search_market_data',
                description:
                    'Mencari data kebutuhan pasar dan kisaran harga layanan digital di Indonesia menggunakan Tavily Search API. Mengembalikan sumber URL terbungkus tag keamanan atau instruksi fallback ESTIMASI.',
                parameters: {
                    type: Type.OBJECT,
                    properties: {
                        query: {
                            type: Type.STRING,
                            description:
                                'Kata kunci pencarian riset pasar jasa/produk digital di Indonesia (misal: "harga jasa pembuatan landing page umkm indonesia")',
                        },
                        max_results: {
                            type: Type.INTEGER,
                            description: 'Jumlah maksimal sumber pencarian (1-8, default 5)',
                        },
                    },
                    required: ['query'],
                },
            },
            handler: async (args, context) => {
                const query = z.string().min(3).parse(args?.query);
                return executeMarketSearch({
                    query,
                    maxResults: args?.max_results ?? 5,
                    tavilyApiKey: context?.tavilyApiKey,
                    fetchFn: context?.fetchFn || globalThis.fetch,
                });
            },
        },

        // 4. save_opportunity (F3 & F9)
        {
            approvalLevel: APPROVAL_LEVELS.AUTO_DRAFT,
            declaration: {
                name: 'save_opportunity',
                description:
                    'Menyimpan 3 hingga 5 alternatif ide peluang jasa/produk yang telah diriset ke database agar pengguna dapat memilih salah satu.',
                parameters: {
                    type: Type.OBJECT,
                    properties: {
                        skill_analysis_id: {
                            type: Type.STRING,
                            description: 'UUID dari skill_analyses yang menjadi dasar peluang',
                        },
                        opportunities: {
                            type: Type.ARRAY,
                            description: 'Daftar 3 hingga 5 ide peluang layanan',
                            items: {
                                type: Type.OBJECT,
                                properties: {
                                    title: { type: Type.STRING },
                                    client_problem: { type: Type.STRING },
                                    target_client: { type: Type.STRING },
                                    fit_reason: { type: Type.STRING },
                                    assumptions: {
                                        type: Type.ARRAY,
                                        items: { type: Type.STRING },
                                    },
                                    market_data_sources: {
                                        type: Type.ARRAY,
                                        items: {
                                            type: Type.OBJECT,
                                            properties: {
                                                title: { type: Type.STRING },
                                                url: { type: Type.STRING },
                                                note: { type: Type.STRING },
                                            },
                                        },
                                    },
                                    rationale: { type: Type.STRING },
                                    confidence_level: {
                                        type: Type.STRING,
                                        enum: ['high', 'medium', 'low'],
                                    },
                                },
                                required: [
                                    'title',
                                    'client_problem',
                                    'target_client',
                                    'fit_reason',
                                    'assumptions',
                                    'market_data_sources',
                                    'rationale',
                                    'confidence_level',
                                ],
                            },
                        },
                    },
                    required: ['skill_analysis_id', 'opportunities'],
                },
            },
            handler: async (args, context) => {
                const parsed = saveOpportunityArgsSchema.parse(args);
                const saveOpportunities = requireAdapterFn(context, 'saveOpportunities');
                return saveOpportunities(context.userId, parsed);
            },
        },

        // 5. calculate_service_pricing (F4)
        {
            approvalLevel: APPROVAL_LEVELS.AUTO_DRAFT,
            declaration: {
                name: 'calculate_service_pricing',
                description:
                    'Menghitung rekomendasi tarif paket layanan (Hemat, Standar, Premium) dan simulasi pendapatan bulanan secara terukur berdasarkan jam kerja per minggu dan target pendapatan pengguna.',
                parameters: {
                    type: Type.OBJECT,
                    properties: {
                        weekly_available_hours: {
                            type: Type.NUMBER,
                            description: 'Jumlah jam luang pengguna per minggu',
                        },
                        monthly_income_target: {
                            type: Type.NUMBER,
                            description: 'Target penghasilan bulanan pengguna dalam Rupiah',
                        },
                        currency: {
                            type: Type.STRING,
                            description: 'Kode mata uang, default IDR',
                        },
                        packages: {
                            type: Type.ARRAY,
                            description: 'Daftar rencana tier paket dan estimasi jam pengerjaannya',
                            items: {
                                type: Type.OBJECT,
                                properties: {
                                    tier_name: { type: Type.STRING },
                                    estimated_hours: { type: Type.NUMBER },
                                    complexity_multiplier: { type: Type.NUMBER },
                                },
                                required: ['tier_name', 'estimated_hours'],
                            },
                        },
                    },
                    required: ['weekly_available_hours', 'monthly_income_target'],
                },
            },
            handler: async (args) => {
                return calculatePricingBreakdown({
                    weeklyAvailableHours: args?.weekly_available_hours,
                    monthlyIncomeTarget: args?.monthly_income_target,
                    packages: args?.packages || [],
                    currency: args?.currency || 'IDR',
                });
            },
        },

        // 6. save_business_plan (F4 & F9)
        {
            approvalLevel: APPROVAL_LEVELS.AUTO_DRAFT,
            declaration: {
                name: 'save_business_plan',
                description:
                    'Menyimpan draf rencana bisnis lengkap dengan checklist langkah kerja (plan_checklist_items) dan 2-3 paket layanan beserta harga (service_packages) ke database.',
                parameters: {
                    type: Type.OBJECT,
                    properties: {
                        opportunity_id: {
                            type: Type.STRING,
                            description: 'UUID peluang terpilih (opportunities.id)',
                        },
                        service_description: { type: Type.STRING },
                        target_client: { type: Type.STRING },
                        scope_of_work: { type: Type.STRING },
                        assumptions_and_estimates: {
                            type: Type.ARRAY,
                            items: { type: Type.STRING },
                        },
                        rationale: { type: Type.STRING },
                        confidence_level: {
                            type: Type.STRING,
                            enum: ['high', 'medium', 'low'],
                        },
                        checklist_items: {
                            type: Type.ARRAY,
                            items: {
                                type: Type.OBJECT,
                                properties: {
                                    title: { type: Type.STRING },
                                    sort_order: { type: Type.INTEGER },
                                },
                                required: ['title'],
                            },
                        },
                        service_packages: {
                            type: Type.ARRAY,
                            items: {
                                type: Type.OBJECT,
                                properties: {
                                    tier_name: { type: Type.STRING },
                                    deliverables: {
                                        type: Type.ARRAY,
                                        items: { type: Type.STRING },
                                    },
                                    estimated_hours: { type: Type.NUMBER },
                                    price_amount: { type: Type.NUMBER },
                                    currency: { type: Type.STRING },
                                    is_estimate: { type: Type.BOOLEAN },
                                    simulated_clients_per_month: { type: Type.INTEGER },
                                    simulated_monthly_income: { type: Type.NUMBER },
                                },
                                required: [
                                    'tier_name',
                                    'deliverables',
                                    'estimated_hours',
                                    'price_amount',
                                ],
                            },
                        },
                    },
                    required: [
                        'opportunity_id',
                        'service_description',
                        'target_client',
                        'scope_of_work',
                        'rationale',
                        'confidence_level',
                        'checklist_items',
                        'service_packages',
                    ],
                },
            },
            handler: async (args, context) => {
                const parsed = saveBusinessPlanArgsSchema.parse(args);
                const saveBusinessPlan = requireAdapterFn(context, 'saveBusinessPlan');
                return saveBusinessPlan(context.userId, parsed);
            },
        },

        // 7. save_business_asset (F5 & F2)
        {
            approvalLevel: APPROVAL_LEVELS.AUTO_DRAFT,
            declaration: {
                name: 'save_business_asset',
                description:
                    'Menyimpan draf aset bisnis ke database dengan status draft agar dapat ditinjau pengguna di Approval Center. Untuk portfolio_html wajib mengisi content_json (HTML dirender otomatis oleh server); untuk proposal_pdf dan pitch_draft wajib mengisi content_body.',
                parameters: {
                    type: Type.OBJECT,
                    properties: {
                        business_plan_id: {
                            type: Type.STRING,
                            description: 'UUID dari business_plans yang menjadi acuan aset',
                        },
                        asset_type: {
                            type: Type.STRING,
                            enum: ['portfolio_html', 'proposal_pdf', 'pitch_draft'],
                            description: 'Jenis aset bisnis yang disimpan',
                        },
                        title: {
                            type: Type.STRING,
                            description: 'Judul draf aset bisnis',
                        },
                        content_body: {
                            type: Type.STRING,
                            description:
                                'Isi lengkap draf untuk proposal_pdf (teks terstruktur) atau pitch_draft (naskah email). Kosongkan untuk portfolio_html jika sudah mengisi content_json.',
                        },
                        content_json: {
                            type: Type.OBJECT,
                            description:
                                'Data terstruktur WAJIB untuk asset_type portfolio_html. Jangan isi untuk proposal_pdf atau pitch_draft.',
                            properties: {
                                name: { type: Type.STRING, description: 'Nama asli pemilik portofolio' },
                                role: { type: Type.STRING, description: 'Peran atau profesi singkat' },
                                photo: { type: Type.STRING, description: 'URL https:// foto profil dari profil user, atau "" jika belum ada' },
                                email: { type: Type.STRING, description: 'Email publik dari profil user, atau "" jika belum ada' },
                                headline: { type: Type.STRING, description: 'Satu kalimat ringkas proposisi nilai' },
                                about: { type: Type.STRING, description: 'Deskripsi singkat latar belakang & cara kerja' },
                                contacts: {
                                    type: Type.ARRAY,
                                    description: 'Kontak publik terverifikasi (https:// atau mailto:)',
                                    items: {
                                        type: Type.OBJECT,
                                        properties: {
                                            label: { type: Type.STRING },
                                            url: { type: Type.STRING },
                                        },
                                        required: ['label', 'url'],
                                    },
                                },
                                projects: {
                                    type: Type.ARRAY,
                                    description: 'Daftar proyek nyata dari profil user',
                                    items: {
                                        type: Type.OBJECT,
                                        properties: {
                                            title: { type: Type.STRING },
                                            role: { type: Type.STRING },
                                            year: { type: Type.STRING },
                                            image: { type: Type.STRING },
                                            link: { type: Type.STRING },
                                            description: { type: Type.STRING },
                                        },
                                        required: ['title'],
                                    },
                                },
                                services: {
                                    type: Type.ARRAY,
                                    description: 'Daftar layanan & harga dari rencana bisnis',
                                    items: {
                                        type: Type.OBJECT,
                                        properties: {
                                            name: { type: Type.STRING },
                                            detail: { type: Type.STRING },
                                            price: { type: Type.STRING },
                                        },
                                        required: ['name'],
                                    },
                                },
                                skills: {
                                    type: Type.ARRAY,
                                    items: { type: Type.STRING },
                                    description: 'Daftar keahlian nyata pengguna',
                                },
                            },
                            required: ['name', 'role', 'photo', 'email', 'headline', 'about', 'contacts', 'projects', 'services', 'skills'],
                        },
                    },
                    required: ['business_plan_id', 'asset_type', 'title'],
                },
            },
            handler: async (args, context) => {
                const parsed = saveBusinessAssetArgsSchema.parse(args);
                const saveBusinessAsset = requireAdapterFn(context, 'saveBusinessAsset');
                return saveBusinessAsset(context.userId, parsed);
            },
        },
    ];
}