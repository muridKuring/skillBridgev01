import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { createPlanService } from '../src/services/planService.js';
import { 
    bumpTrailingVersionInTitle,
    createAssetService,
} from '../src/services/assetService.js';
import {
    buildBusinessAssetHashPayload,
    computeCanonicalHash,
} from '../src/services/agentToolAdapter.js'

describe('Versioning & Clone-on-Revision Service (Tahap 4.2)', () => {
    const userId = 'user-demo-123';
    const oppId = '11111111-1111-4111-8111-111111111111';
    const planV1Id = '22222222-2222-4222-8222-222222222222';
    const planV2Id = '33333333-3333-4333-8333-333333333333';
    const assetV1Id = '44444444-4444-4444-8444-444444444444';
    const assetV2Id = '55555555-5555-4555-8555-555555555555';

    it('createPlanRevision menyalin v1 (finalized) ke v2 (draft), menonaktifkan v1, dan menduplikasi checklist serta paket', async () => {
        const planV1 = {
            id: planV1Id,
            opportunity_id: oppId,
            user_id: userId,
            version_number: 1,
            is_current_version: true,
            status: 'finalized',
            service_description: 'Pembuatan Landing Page UMKM',
            target_client: 'Pemilik kedai kopi lokal',
            scope_of_work: '1 halaman web responsif + CTA WhatsApp',
            assumptions_and_estimates: ['Estimasi 8 jam'],
            rationale: 'Kuat di frontend web',
            confidence_level: 'high',
            content_hash: 'a'.repeat(64),
        };

        const planUpdates = [];
        const insertedRows = {};

        const mockDb = {
            from(table) {
                let mode = 'select';
                let updatePayload = null;
                let insertPayload = null;

                const builder = {
                    select() { return builder; },
                    eq() { return builder; },
                    in() { return builder; },
                    order() { return builder; },
                    update(payload) {
                        mode = 'update';
                        updatePayload = payload;
                        if (table === 'business_plans') {
                            planUpdates.push(payload);
                        }
                        return builder;
                    },
                    insert(payload) {
                        mode = 'insert';
                        insertPayload = payload;
                        insertedRows[table] = payload;
                        return builder;
                    },
                    maybeSingle() {
                        return Promise.resolve({ data: planV1, error: null });
                    },
                    single() {
                        return Promise.resolve({
                            data: { id: planV2Id, ...insertPayload },
                            error: null,
                        });
                    },
                    then(resolve) {
                        if (table === 'business_plans' && mode === 'select') {
                            resolve({ data: [{ id: planV1Id, version_number: 1 }], error: null });
                        } else if (table === 'plan_checklist_items' && mode === 'select') {
                            resolve({
                                data: [{ id: 'c1', business_plan_id: planV1Id, title: 'Siapkan contoh desain', is_completed: true, sort_order: 1 }],
                                error: null,
                            });
                        } else if (table === 'service_packages' && mode === 'select') {
                            resolve({
                                data: [
                                    {
                                        id: 'p1',
                                        business_plan_id: planV1Id,
                                        tier_name: 'Paket Standar',
                                        deliverables: ['1 Halaman Web'],
                                        estimated_hours: 8,
                                        price_amount: 500000,
                                        currency: 'IDR',
                                        is_estimate: true,
                                        simulated_clients_per_month: 2,
                                        simulated_monthly_income: 1000000,
                                    },
                                ],
                                error: null,
                            });
                        } else if (mode === 'insert') {
                            resolve({ data: insertPayload, error: null });
                        } else {
                            resolve({ data: null, error: null });
                        }
                    },
                };
                return builder;
            },
        };

        const service = createPlanService({ db: mockDb });
        const result = await service.createPlanRevision(userId, planV1Id, {
            markSourceStatus: 'revision_requested',
        });

        assert.equal(result.previous_version_id, planV1Id);
        assert.equal(result.new_version.id, planV2Id);
        assert.equal(result.new_version.version_number, 2);
        assert.equal(result.new_version.is_current_version, true);
        assert.equal(result.new_version.status, 'draft');
        assert.equal(result.new_version.content_hash.length, 64);

        // Pastikan v1 dinonaktifkan dan ditandai revision_requested
        assert.deepEqual(planUpdates, [
            { is_current_version: false },
            { status: 'revision_requested', is_current_version: false },
        ]);

        // Pastikan checklist dan paket tersalin ke planV2Id
        assert.equal(insertedRows.plan_checklist_items[0].business_plan_id, planV2Id);
        assert.equal(insertedRows.service_packages[0].business_plan_id, planV2Id);
    });

    it('listPlanVersions mengembalikan daftar versi berurutan dari terbaru ke terlama', async () => {
        const planV2 = { id: planV2Id, opportunity_id: oppId, user_id: userId, version_number: 2, is_current_version: true };
        const planV1 = { id: planV1Id, opportunity_id: oppId, user_id: userId, version_number: 1, is_current_version: false };

        const mockDb = {
            from(table) {
                const builder = {
                    select() { return builder; },
                    eq() { return builder; },
                    in() { return builder; },
                    order() { return builder; },
                    maybeSingle() {
                        return Promise.resolve({ data: planV2, error: null });
                    },
                    then(resolve) {
                        if (table === 'business_plans') {
                            resolve({ data: [planV2, planV1], error: null });
                        } else if (table === 'plan_checklist_items') {
                            resolve({
                                data: [
                                    { id: 'c2', business_plan_id: planV2Id, title: 'Checklist v2' },
                                    { id: 'c1', business_plan_id: planV1Id, title: 'Checklist v1' },
                                ],
                                error: null,
                            });
                        } else if (table === 'service_packages') {
                            resolve({
                                data: [{ id: 'p2', business_plan_id: planV2Id, tier_name: 'Paket v2' }],
                                error: null,
                            });
                        }
                    },
                };
                return builder;
            },
        };

        const service = createPlanService({ db: mockDb });
        const versions = await service.listPlanVersions(userId, planV2Id);

        assert.equal(versions.length, 2);
        assert.equal(versions[0].version_number, 2);
        assert.equal(versions[0].checklist_items[0].title, 'Checklist v2');
        assert.equal(versions[1].version_number, 1);
        assert.equal(versions[1].checklist_items[0].title, 'Checklist v1');
    });

    it('createAssetRevision menyalin aset v1 ke v2 (draft), mereset file_url, dan menandai status asal', async () => {
        const assetV1 = {
            id: assetV1Id,
            business_plan_id: planV1Id,
            user_id: userId,
            asset_type: 'portfolio_html',
            title: 'Portofolio Web UMKM',
            version_number: 1,
            is_current_version: true,
            status: 'published',
            content_body: '<html><body><h1>Portofolio v1</h1></body></html>',
            file_url: 'https://storage.supabase.co/public/portfolio-v1.html',
            content_hash: 'b'.repeat(64),
        };

        const assetUpdates = [];
        let insertedAsset = null;

        const mockDb = {
            from(table) {
                assert.equal(table, 'business_assets');
                let mode = 'select';
                const builder = {
                    select() { return builder; },
                    eq() { return builder; },
                    order() { return builder; },
                    update(payload) {
                        mode = 'update';
                        assetUpdates.push(payload);
                        return builder;
                    },
                    insert(payload) {
                        mode = 'insert';
                        insertedAsset = payload;
                        return builder;
                    },
                    maybeSingle() {
                        return Promise.resolve({ data: assetV1, error: null });
                    },
                    single() {
                        return Promise.resolve({
                            data: { id: assetV2Id, ...insertedAsset },
                            error: null,
                        });
                    },
                    then(resolve) {
                        if (mode === 'select') {
                            resolve({ data: [{ id: assetV1Id, version_number: 1 }], error: null });
                        } else {
                            resolve({ data: null, error: null });
                        }
                    },
                };
                return builder;
            },
        };

        const service = createAssetService({ db: mockDb });
        const result = await service.createAssetRevision(userId, assetV1Id, {
            markSourceStatus: 'revision_requested',
        });

        assert.equal(result.previous_version_id, assetV1Id);
        assert.equal(result.new_version.id, assetV2Id);
        assert.equal(result.new_version.version_number, 2);
        assert.equal(result.new_version.is_current_version, true);
        assert.equal(result.new_version.status, 'draft');
        assert.equal(result.new_version.file_url, null);
        assert.equal(result.new_version.content_hash.length, 64);

        assert.deepEqual(assetUpdates, [
            { is_current_version: false },
            { status: 'revision_requested', is_current_version: false },
        ]);
    });

    it('createAssetRevision memperbarui tag (vN) di akhir judul (termasuk koreksi judul lama) dan menyelaraskan content_hash', async () => {
        const assetV3StaleTitle = {
            id: assetV1Id,
            business_plan_id: planV1Id,
            user_id: userId,
            asset_type: 'proposal_pdf',
            title: 'Proposal Website UMKM (v1)',
            version_number: 3,
            is_current_version: true,
            status: 'approved',
            content_body: 'Isi proposal versi 3',
            file_url: null,
            content_hash: 'c'.repeat(64),
        };

        let insertedAsset = null;
        const mockDb = {
            from() {
                let mode = 'select';
                const builder = {
                    select() { return builder; },
                    eq() { return builder; },
                    order() { return builder; },
                    update() { mode = 'update'; return builder; },
                    insert(payload) {
                        mode = 'insert';
                        insertedAsset = payload;
                        return builder;
                    },
                    maybeSingle() {
                        return Promise.resolve({ data: assetV3StaleTitle, error: null });
                    },
                    single() {
                        return Promise.resolve({
                            data: { id: assetV2Id, ...insertedAsset },
                            error: null,
                        });
                    },
                    then(resolve) {
                        if (mode === 'select') {
                            resolve({ data: [{ id: assetV1Id, version_number: 3 }], error: null });
                        } else {
                            resolve({ data: null, error: null });
                        }
                    },
                };
                return builder;
            },
        };

        const service = createAssetService({ db: mockDb });
        const result = await service.createAssetRevision(userId, assetV1Id);

        const expectedTitle = 'Proposal Website UMKM (v4)';
        const expectedHash = computeCanonicalHash(
            buildBusinessAssetHashPayload({
                business_plan_id: planV1Id,
                asset_type: 'proposal_pdf',
                title: expectedTitle,
                content_body: assetV3StaleTitle.content_body,
            })
        );

        assert.equal(result.new_version.version_number, 4);
        assert.equal(result.new_version.title, expectedTitle);
        assert.equal(result.new_version.content_hash, expectedHash);
    });

    it('bumpTrailingVersionInTitle tidak mengubah tag versi di tengah kalimat dan tetap rapi untuk kasus tepi', () => {
        assert.equal(
            bumpTrailingVersionInTitle('Panduan API (v2) untuk UMKM', 3),
            'Panduan API (v2) untuk UMKM'
        );
        assert.equal(
            bumpTrailingVersionInTitle('Panduan API (v2) (v1)', 3),
            'Panduan API (v2) (v3)'
        );
        assert.equal(bumpTrailingVersionInTitle('(v1)', 2), '(v2)');
        assert.equal(
            bumpTrailingVersionInTitle('Portofolio Web UMKM', 2),
            'Portofolio Web UMKM'
        );
    });
});