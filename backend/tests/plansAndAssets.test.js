import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { createPlanService } from '../src/services/planService.js';
import { createAssetService } from '../src/services/assetService.js';

describe('Plans, Checklist, Pricing Simulator & Assets Service (Tahap 4.1)', () => {
    const userId = 'user-demo-123';
    const planId = '11111111-1111-4111-8111-111111111111';
    const assetId = '22222222-2222-4222-8222-222222222222';

    it('updatePlan menghitung ulang content_hash SHA-256 dan mereset status ke draft', async () => {
        const initialPlan = {
            id: planId,
            opportunity_id: '33333333-3333-4333-8333-333333333333',
            user_id: userId,
            version_number: 1,
            is_current_version: true,
            status: 'approved', // sebelumnya sempat di-approve
            service_description: 'Deskripsi layanan lama',
            target_client: 'UMKM Kuliner',
            scope_of_work: '1 halaman web',
            assumptions_and_estimates: ['Estimasi 6 jam'],
            content_hash: '0'.repeat(64),
        };

        const mockDb = {
            from(table) {
                let mode = 'select';
                let updatePayload = null;
                const builder = {
                    select() { return builder; },
                    eq() { return builder; },
                    order() { return builder; },
                    update(payload) {
                        mode = 'update';
                        updatePayload = payload;
                        return builder;
                    },
                    maybeSingle() {
                        return Promise.resolve({ data: initialPlan, error: null });
                    },
                    single() {
                        return Promise.resolve({
                            data: { ...initialPlan, ...updatePayload },
                            error: null,
                        });
                    },
                    then(resolve) {
                        if (table === 'plan_checklist_items') {
                            resolve({
                                data: [{ id: 'c1', title: 'Langkah 1', is_completed: false, sort_order: 1 }],
                                error: null,
                            });
                        } else if (table === 'service_packages') {
                            resolve({
                                data: [
                                    {
                                        id: 'p1',
                                        tier_name: 'Paket Hemat',
                                        deliverables: ['1 Halaman'],
                                        estimated_hours: 4,
                                        price_amount: 300000,
                                        currency: 'IDR',
                                        is_estimate: true,
                                    },
                                ],
                                error: null,
                            });
                        } else if (mode === 'update') {
                            resolve({ data: null, error: null });
                        }
                    },
                };
                return builder;
            },
        };

        const service = createPlanService({ db: mockDb });
        const updated = await service.updatePlan(userId, planId, {
            service_description: 'Deskripsi layanan baru setelah direvisi pengguna',
        });

        assert.equal(updated.status, 'draft');
        assert.equal(updated.content_hash.length, 64);
        assert.notEqual(updated.content_hash, '0'.repeat(64));
    });

    it('updateAsset menolak edit langsung jika aset sudah berstatus finalized (400 ITEM_LOCKED)', async () => {
        const lockedAsset = {
            id: assetId,
            business_plan_id: planId,
            user_id: userId,
            asset_type: 'portfolio_html',
            title: 'Portofolio Final',
            status: 'finalized',
            content_body: '<html><body>Final</body></html>',
            content_hash: 'a'.repeat(64),
        };

        const mockDb = {
            from() {
                const builder = {
                    select() { return builder; },
                    eq() { return builder; },
                    maybeSingle() {
                        return Promise.resolve({ data: lockedAsset, error: null });
                    },
                };
                return builder;
            },
        };

        const service = createAssetService({ db: mockDb });

        await assert.rejects(
            () => service.updateAsset(userId, assetId, { title: 'Coba ubah judul final' }),
            (err) => {
                assert.equal(err.statusCode, 400);
                assert.equal(err.code, 'ITEM_LOCKED');
                return true;
            }
        );
    });

    it('updateAsset mengubah draf, mereset status ke draft, dan memperbarui SHA-256 content_hash', async () => {
        const draftAsset = {
            id: assetId,
            business_plan_id: planId,
            user_id: userId,
            asset_type: 'pitch_draft',
            title: 'Draft Email Lama',
            status: 'pending_approval',
            content_body: 'Halo Kak, ini draf penawaran awal...',
            content_hash: 'b'.repeat(64),
        };

        const mockDb = {
            from() {
                let updatePayload = null;
                const builder = {
                    select() { return builder; },
                    eq() { return builder; },
                    update(payload) {
                        updatePayload = payload;
                        return builder;
                    },
                    maybeSingle() {
                        return Promise.resolve({ data: draftAsset, error: null });
                    },
                    single() {
                        return Promise.resolve({
                            data: { ...draftAsset, ...updatePayload },
                            error: null,
                        });
                    },
                };
                return builder;
            },
        };

        const service = createAssetService({ db: mockDb });
        const updated = await service.updateAsset(userId, assetId, {
            content_body: 'Halo Kak, ini naskah penawaran yang sudah diperhalus.',
        });

        assert.equal(updated.status, 'draft');
        assert.equal(updated.content_hash.length, 64);
        assert.notEqual(updated.content_hash, 'b'.repeat(64));
    });

    it('simulatePricing menghitung simulasi tarif tanpa memanggil LLM', () => {
        const service = createPlanService({ db: {} });
        const sim = service.simulatePricing({
            weekly_available_hours: 15,
            monthly_income_target: 3000000,
            currency: 'IDR',
            packages: [{ tier_name: 'Paket Standar', estimated_hours: 6 }],
        });

        assert.equal(sim.monthly_available_hours, 60);
        assert.equal(sim.effective_hourly_rate, 50000);
        assert.equal(sim.packages[0].recommended_price, 300000);
    }); 
});