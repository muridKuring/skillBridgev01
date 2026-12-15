import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
    APPROVAL_LEVELS,
    createTier1Tools,
    executeMarketSearch,
    calculatePricingBreakdown,
} from '@skillbridge/ai-agent';
import { createSupabaseToolContext } from '../src/services/agentToolAdapter.js';

describe('Tier 1 Tools, Market Search & Pricing Calculator (Tahap 3.4)', () => {
    it('mendaftarkan tepat 7 tool dan semuanya terkunci pada approvalLevel = 1', () => {
        const tools = createTier1Tools();
        const names = tools.map((t) => t.declaration.name);

        assert.deepEqual(names, [
            'get_user_skills',
            'save_skill_analysis',
            'search_market_data',
            'save_opportunity',
            'calculate_service_pricing',
            'save_business_plan',
            'save_business_asset',
        ]);

        assert.ok(tools.every((t) => t.approvalLevel === APPROVAL_LEVELS.AUTO_DRAFT));
    });

    it('executeMarketSearch membungkus hasil Tavily dalam tag keamanan dan beralih ke ESTIMASI saat gagal', async () => {
        // 1. Skenario sukses dari Tavily API
        const mockSuccessFetch = async () => ({
            ok: true,
            json: async () => ({
                answer: 'Tarif pembuatan landing page UMKM berkisar Rp 500.000 - Rp 1.500.000.',
                results: [
                    {
                        title: 'Daftar Harga Jasa Website UMKM 2026',
                        url: 'https://contoh-riset.id/harga-web',
                        content: 'Paket dasar landing page mulai dari 500 ribu rupiah.',
                    },
                ],
            }),
        });

        const successResult = await executeMarketSearch({
            query: 'harga jasa landing page umkm',
            tavilyApiKey: 'tvly-valid-key-123',
            fetchFn: mockSuccessFetch,
        });

        assert.equal(successResult.is_estimate_fallback, false);
        assert.equal(successResult.sources.length, 1);
        assert.equal(successResult.sources[0].url, 'https://contoh-riset.id/harga-web');
        assert.ok(successResult.wrapped_context.startsWith('<untrusted_market_data source="tavily_search">'));

        // 2. Skenario API key placeholder -> otomatis fallback ke ESTIMASI
        const fallbackResult = await executeMarketSearch({
            query: 'harga jasa landing page umkm',
            tavilyApiKey: 'placeholder-tavily-api-key',
        });

        assert.equal(fallbackResult.is_estimate_fallback, true);
        assert.deepEqual(fallbackResult.sources, []);
        assert.ok(fallbackResult.wrapped_context.includes('ESTIMASI_ONLY'));
    });

    it('calculatePricingBreakdown menghitung tarif dan simulasi pendapatan bulanan secara deterministik', () => {
        const pricing = calculatePricingBreakdown({
            weeklyAvailableHours: 10, // 40 jam/bulan
            monthlyIncomeTarget: 2000000, // Rp 50.000/jam dasar
            currency: 'IDR',
            packages: [
                { tier_name: 'Paket Hemat', estimated_hours: 4 },
                { tier_name: 'Paket Standar', estimated_hours: 8 },
                { tier_name: 'Paket Premium', estimated_hours: 12 },
            ],
        });

        assert.equal(pricing.monthly_available_hours, 40);
        assert.equal(pricing.effective_hourly_rate, 50000);
        assert.equal(pricing.packages.length, 3);

        // Paket Standar: 8 jam * 50.000 * 1.0 = 400.000; kapasitas 60% = 24 jam / 8 = 3 klien -> 1.200.000
        const standardPkg = pricing.packages[1];
        assert.equal(standardPkg.recommended_price, 400000);
        assert.equal(standardPkg.simulated_clients_per_month, 3);
        assert.equal(standardPkg.simulated_monthly_income, 1200000);
        assert.equal(standardPkg.is_estimate, true);
    });

    it('save_business_plan dan save_business_asset menyimpan draf beserta SHA-256 content_hash', async () => {
        const insertedRows = {};

        const mockDb = {
            from(table) {
                const state = { table, mode: 'select', payload: null };
                const builder = {
                    select() {
                        return builder;
                    },
                    eq() {
                        return builder;
                    },
                    order() {
                        return builder;
                    },
                    update(updates) {
                        state.mode = 'update';
                        state.payload = updates;
                        return builder;
                    },
                    insert(rows) {
                        state.mode = 'insert';
                        state.payload = rows;
                        insertedRows[table] = rows;
                        return builder;
                    },
                    maybeSingle() {
                        return Promise.resolve({
                            data: { id: '11111111-1111-4111-8111-111111111111', user_id: 'user-demo' },
                            error: null,
                        });
                    },
                    single() {
                        return Promise.resolve({
                            data: {
                                id: '22222222-2222-4222-8222-222222222222',
                                ...state.payload,
                            },
                            error: null,
                        });
                    },
                    then(resolve) {
                        if (state.mode === 'insert') {
                            resolve({ data: state.payload, error: null });
                        } else {
                            resolve({ data: [], error: null });
                        }
                    },
                };
                return builder;
            },
        };

        const tools = createTier1Tools();
        const savePlanTool = tools.find((t) => t.declaration.name === 'save_business_plan');
        const saveAssetTool = tools.find((t) => t.declaration.name === 'save_business_asset');
        const context = createSupabaseToolContext({
            userId: 'user-demo',
            dbClient: mockDb,
        });

        const savedPlan = await savePlanTool.handler(
            {
                opportunity_id: '11111111-1111-4111-8111-111111111111',
                service_description: 'Pembuatan Landing Page Konversi Tinggi untuk UMKM Kuliner',
                target_client: 'Pemilik kedai kopi & kuliner lokal',
                scope_of_work: 'Desain 1 halaman responsif, integrasi WhatsApp, revisi 2x',
                assumptions_and_estimates: ['Estimasi pengerjaan 8 jam per klien'],
                rationale: 'Sesuai dengan skill Tailwind CSS dan Figma milik pengguna.',
                confidence_level: 'high',
                checklist_items: [
                    { title: 'Siapkan 2 template contoh landing page' },
                    { title: 'List 20 UMKM lokal di Google Maps' },
                    { title: 'Kirim penawaran uji coba ke 5 prospek pertama' },
                ],
                service_packages: [
                    {
                        tier_name: 'Paket Hemat',
                        deliverables: ['1 Halaman Web', 'Tombol WhatsApp'],
                        estimated_hours: 4,
                        price_amount: 300000,
                    },
                    {
                        tier_name: 'Paket Standar',
                        deliverables: ['1 Halaman Web Custom', 'Copywriting Dasar', 'Gratis Domain .my.id'],
                        estimated_hours: 8,
                        price_amount: 550000,
                    },
                ],
            },
            context
        );

        assert.equal(savedPlan.status, 'draft');
        assert.equal(typeof savedPlan.content_hash, 'string');
        assert.equal(savedPlan.content_hash.length, 64); // Panjang hex SHA-256
        assert.equal(insertedRows.plan_checklist_items.length, 3);
        assert.equal(insertedRows.service_packages.length, 2);

        const savedAsset = await saveAssetTool.handler(
            {
                business_plan_id: '22222222-2222-4222-8222-222222222222',
                asset_type: 'pitch_draft',
                title: 'Draf Email Penawaran Landing Page UMKM',
                content_body: 'Halo Kak, saya membantu UMKM memiliki halaman katalog online praktis...',
            },
            context
        );

        assert.equal(savedAsset.status, 'draft');
        assert.equal(savedAsset.content_hash.length, 64);
    });
});