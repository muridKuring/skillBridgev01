import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { createApprovalGuard } from '../src/services/approvalGuard.js';
import {
    buildBusinessPlanHashPayload,
    buildBusinessAssetHashPayload,
    computeCanonicalHash,
} from '../src/services/agentToolAdapter.js';

describe('Polymorphic Approval Guard, Idempotency & Tier 3 Safeguards (Tahap 4.4)', () => {
    const userId = 'user-demo-123';
    const planId = '11111111-1111-4111-8111-111111111111';
    const assetId = '22222222-2222-4222-8222-222222222222';
    const approvalId = '33333333-3333-4333-8333-333333333333';

    const validPlan = {
        id: planId,
        opportunity_id: '44444444-4444-4444-8444-444444444444',
        user_id: userId,
        service_description: 'Jasa Pembuatan Landing Page UMKM',
        target_client: 'Pemilik kedai kopi lokal',
        scope_of_work: '1 halaman web responsif + tombol WhatsApp',
        assumptions_and_estimates: ['Estimasi 6 jam'],
        checklist_items: [{ title: 'Siapkan contoh desain', is_completed: true, sort_order: 1 }],
        service_packages: [
            {
                tier_name: 'Paket Hemat',
                deliverables: ['1 Halaman'],
                estimated_hours: 4,
                price_amount: 300000,
                currency: 'IDR',
                is_estimate: true,
            },
        ],
    };
    validPlan.content_hash = computeCanonicalHash(
        buildBusinessPlanHashPayload(validPlan)
    );

    const validAsset = {
        id: assetId,
        business_plan_id: planId,
        user_id: userId,
        asset_type: 'portfolio_html',
        title: 'Portofolio Web UMKM',
        content_body: '<html><body><h1>Portofolio Raka</h1></body></html>',
    };
    validAsset.content_hash = computeCanonicalHash(
        buildBusinessAssetHashPayload(validAsset)
    );

    it('meloloskan verifikasi polimorfik untuk business_plan dan business_asset ketika decision=approved, hash cocok, dan belum dieksekusi', async () => {
        const approvedPlanReq = {
            id: approvalId,
            user_id: userId,
            target_entity_type: 'business_plan',
            target_entity_id: planId,
            approval_level: 2,
            action_type: 'finalize_version',
            payload_hash: validPlan.content_hash,
            decision: 'approved',
        };

        const mockDb = {
            from(table) {
                const builder = {
                    select() { return builder; },
                    eq() { return builder; },
                    maybeSingle() {
                        if (table === 'approval_requests') {
                            return Promise.resolve({ data: approvedPlanReq, error: null });
                        }
                            return Promise.resolve({ data: null, error: null }); // external_actions kosong
                    },
                };
                return builder;
            },
        };

        const guard = createApprovalGuard({
            db: mockDb,
            planSvc: { getPlanById: async () => validPlan },
            assetSvc: { getAssetById: async () => validAsset },
        });

        const verified = await guard.verifyApprovalForExecution({
            userId,
            approvalRequestId: approvalId,
            expectedActionType: 'finalize_version',
        });

        assert.equal(verified.approval.id, approvalId);
        assert.equal(verified.target.id, planId);
        assert.equal(verified.targetEntityType, 'business_plan');
        assert.equal(verified.previousFailedAction, null);
    });

    it('menolak eksekusi dengan 403 APPROVAL_NOT_APPROVED jika decision masih pending atau rejected', async () => {
        const pendingReq = {
            id: approvalId,
            user_id: userId,
            target_entity_type: 'business_asset',
            target_entity_id: assetId,
            action_type: 'publish_portfolio',
            payload_hash: validAsset.content_hash,
            decision: 'pending',
        };

        const mockDb = {
            from() {
                const builder = {
                    select() { return builder; },
                    eq() { return builder; },
                    maybeSingle() {
                        return Promise.resolve({ data: pendingReq, error: null });
                    },
                };
                return builder;
            },
        };

        const guard = createApprovalGuard({ db: mockDb });

        await assert.rejects(
            () =>
                guard.verifyApprovalForExecution({
                    userId,
                    approvalRequestId: approvalId,
                }),
            (err) => {
                assert.equal(err.statusCode, 403);
                assert.equal(err.code, 'APPROVAL_NOT_APPROVED');
                return true;
            }
        );
    });

    it('menolak eksekusi dengan 409 CONTENT_HASH_MISMATCH jika konten aset berubah setelah di-approve', async () => {
        const approvedReqWithOldHash = {
            id: approvalId,
            user_id: userId,
            target_entity_type: 'business_asset',
            target_entity_id: assetId,
            action_type: 'publish_portfolio',
            payload_hash: '9'.repeat(64), // Hash berbeda dari isi aktual validAsset
            decision: 'approved',
        };

        const mockDb = {
            from() {
                const builder = {
                    select() { return builder; },
                    eq() { return builder; },
                    maybeSingle() {
                        return Promise.resolve({ data: approvedReqWithOldHash, error: null });
                    },
                };
                return builder;
            },
        };

        const guard = createApprovalGuard({
            db: mockDb,
            assetSvc: { getAssetById: async () => validAsset },
        });

        await assert.rejects(
            () =>
                guard.verifyApprovalForExecution({
                    userId,
                    approvalRequestId: approvalId,
                }),
            (err) => {
                assert.equal(err.statusCode, 409);
                assert.equal(err.code, 'CONTENT_HASH_MISMATCH');
                return true;
            }
        );
    });

    it('menolak eksekusi ganda dengan 409 DUPLICATE_EXTERNAL_ACTION (idempotensi)', async () => {
        const approvedReq = {
            id: approvalId,
            user_id: userId,
            target_entity_type: 'business_asset',
            target_entity_id: assetId,
            action_type: 'publish_portfolio',
            payload_hash: validAsset.content_hash,
            decision: 'approved',
        };

        const mockDb = {
            from(table) {
                const builder = {
                    select() { return builder; },
                    eq() { return builder; },
                    maybeSingle() {
                        if (table === 'approval_requests') {
                            return Promise.resolve({ data: approvedReq, error: null });
                        }
                        return Promise.resolve({
                            data: {
                                id: 'ext-1',
                                approval_request_id: approvalId,
                                execution_status: 'success',
                            },
                            error: null,
                        });
                    },
                };
                return builder;
            },
        };

        const guard = createApprovalGuard({
            db: mockDb,
            assetSvc: { getAssetById: async () => validAsset },
        });

        await assert.rejects(
            () =>
                guard.verifyApprovalForExecution({
                userId,
                approvalRequestId: approvalId,
                }),
            (err) => {
                assert.equal(err.statusCode, 409);
                assert.equal(err.code, 'DUPLICATE_EXTERNAL_ACTION');
                return true;
            }
        );
    });

    it('verifyEmailQuotaAndResolveRecipient menolak 429 saat kuota harian habis dan membelokkan penerima saat is_demo=true', async () => {
        // 1. Skenario kuota habis (5/5 terkirim hari ini -> 429)
        const quotaFullDb = {
            from() {
                const builder = {
                    select() { return builder; },
                    eq() { return builder; },
                    gte() {
                        return Promise.resolve({ count: 5, error: null });
                    },
                };
                return builder;
            },
        };

        const guardQuotaFull = createApprovalGuard({
            db: quotaFullDb,
            demoTestEmail: 'sandbox-demo@skillbridge.id',
        });

        await assert.rejects(
            () =>
                guardQuotaFull.verifyEmailQuotaAndResolveRecipient({
                    user: { id: userId, is_demo: false, daily_email_limit: 5 },
                    requestedRecipientEmail: 'klien@umkm.id',
                }),
            (err) => {
                assert.equal(err.statusCode, 429);
                assert.equal(err.code, 'DAILY_EMAIL_LIMIT_EXCEEDED');
                return true;
            }
        );

        // 2. Skenario akun demo (is_demo=true) -> penerima dibelokkan ke demoTestEmail
        const quotaAvailableDb = {
            from() {
                const builder = {
                    select() { return builder; },
                    eq() { return builder; },
                    gte() {
                        return Promise.resolve({ count: 1, error: null });
                    },
                };
                return builder;
            },
        };

        const guardDemo = createApprovalGuard({
            db: quotaAvailableDb,
            demoTestEmail: 'sandbox-demo@skillbridge.id',
        });

        const resolved = await guardDemo.verifyEmailQuotaAndResolveRecipient({
            user: { id: userId, is_demo: true, daily_email_limit: 5 },
            requestedRecipientEmail: 'klien-asli@perusahaan.co.id',
        });

        assert.equal(resolved.isDemoMode, true);
        assert.equal(resolved.resolvedRecipientEmail, 'sandbox-demo@skillbridge.id');
        assert.equal(resolved.originalRecipientEmail, 'klien-asli@perusahaan.co.id');
        assert.equal(resolved.sentTodayCount, 1);
    });

    function buildGuardFixture(existingAction, nowMs) {
        const asset = {
            id: '22222222-2222-4222-8222-222222222222',
            business_plan_id: '11111111-1111-4111-8111-111111111111',
            user_id: 'user-demo-123',
            asset_type: 'pitch_draft',
            title: 'Pitch UMKM',
            version_number: 1,
            status: 'approved',
            content_body: 'Halo Kak',
        };
        asset.content_hash = computeCanonicalHash(buildBusinessAssetHashPayload(asset));

        const approval = {
            id: '33333333-3333-4333-8333-333333333333',
            user_id: 'user-demo-123',
            target_entity_type: 'business_asset',
            target_entity_id: asset.id,
            action_type: 'send_pitch_email',
            payload_hash: asset.content_hash,
            decision: 'approved',
        };

        const mockDb = {
            from(table) {
                const builder = {
                    select() { return builder; },
                    eq() { return builder; },
                    maybeSingle() {
                        if (table === 'approval_requests') return Promise.resolve({ data: approval, error: null });
                        if (table === 'external_actions') return Promise.resolve({ data: existingAction, error: null });
                        return Promise.resolve({ data: null, error: null });
                    },
                };
                return builder;
            },
        };

        return {
            approval,
            guard: createApprovalGuard({
                db: mockDb,
                assetSvc: { getAssetById: async () => asset },
                now: () => nowMs,
            }),
        };
    }

    it('menolak pending yang masih segar (< 3 menit) dengan 409 ACTION_IN_PROGRESS', async () => {
        const nowMs = Date.parse('2026-12-22T10:00:00.000Z');
        const { approval, guard } = buildGuardFixture(
            {
                id: 'ext-1',
                execution_status: 'pending',
                created_at: new Date(nowMs - 60_000).toISOString(),
                updated_at: new Date(nowMs - 60_000).toISOString(),
            },
            nowMs
        );

        await assert.rejects(
            () => guard.verifyApprovalForExecution({
                userId: 'user-demo-123',
                approvalRequestId: approval.id,
                expectedActionType: 'send_pitch_email',
            }),
            (err) => err.statusCode === 409 && err.code === 'ACTION_IN_PROGRESS'
        );
    });

    it('menolak pending yang created_at lama tetapi updated_at baru (< 3 menit) — Opsi X', async () => {
        const nowMs = Date.parse('2026-12-22T10:00:00.000Z');
        const { approval, guard } = buildGuardFixture(
            {
                id: 'ext-2',
                execution_status: 'pending',
                created_at: new Date(nowMs - 10 * 60_000).toISOString(),
                updated_at: new Date(nowMs - 30_000).toISOString(),
            },
            nowMs
        );

        await assert.rejects(
            () => guard.verifyApprovalForExecution({
                userId: 'user-demo-123',
                approvalRequestId: approval.id,
                expectedActionType: 'send_pitch_email',
            }),
            (err) => err.statusCode === 409 && err.code === 'ACTION_IN_PROGRESS'
        );
    });

    it('mengizinkan retry saat pending stale (>= 3 menit berdasarkan updated_at)', async () => {
        const nowMs = Date.parse('2026-12-22T10:00:00.000Z');
        const staleRow = {
            id: 'ext-3',
            execution_status: 'pending',
            created_at: new Date(nowMs - 10 * 60_000).toISOString(),
            updated_at: new Date(nowMs - 3 * 60_000).toISOString(),
        };
        const { approval, guard } = buildGuardFixture(staleRow, nowMs);

        const verified = await guard.verifyApprovalForExecution({
            userId: 'user-demo-123',
            approvalRequestId: approval.id,
            expectedActionType: 'send_pitch_email',
        });

        assert.equal(verified.isStalePendingRetry, true);
        assert.deepEqual(verified.previousFailedAction, staleRow);
    });

    it('fallback ke created_at bila updated_at null, dan fail-closed bila keduanya kosong', async () => {
        const nowMs = Date.parse('2026-12-22T10:00:00.000Z');
        const fallbackRow = {
            id: 'ext-4',
            execution_status: 'pending',
            created_at: new Date(nowMs - 5 * 60_000).toISOString(),
            updated_at: null,
        };
        const fixture1 = buildGuardFixture(fallbackRow, nowMs);
        const verified = await fixture1.guard.verifyApprovalForExecution({
            userId: 'user-demo-123',
            approvalRequestId: fixture1.approval.id,
            expectedActionType: 'send_pitch_email',
        });
        assert.equal(verified.isStalePendingRetry, true);

        const fixture2 = buildGuardFixture(
            { id: 'ext-5', execution_status: 'pending', created_at: null, updated_at: null },
            nowMs
        );
        await assert.rejects(
            () => fixture2.guard.verifyApprovalForExecution({
                userId: 'user-demo-123',
                approvalRequestId: fixture2.approval.id,
                expectedActionType: 'send_pitch_email',
            }),
            (err) => err.statusCode === 409 && err.code === 'ACTION_IN_PROGRESS'
        );
    });

    it('menolak eksekusi business_asset dengan 409 ASSET_VERSION_OUTDATED jika is_current_version=false', async () => {
        const outdatedAsset = {
            ...validAsset,
            is_current_version: false,
            status: 'approved',
        };
        const approvedReq = {
            id: approvalId,
            user_id: userId,
            target_entity_type: 'business_asset',
            target_entity_id: assetId,
            action_type: 'publish_portfolio',
            payload_hash: outdatedAsset.content_hash,
            decision: 'approved',
        };

        const mockDb = {
            from() {
                const builder = {
                    select() { return builder; },
                    eq() { return builder; },
                    maybeSingle() {
                        return Promise.resolve({ data: approvedReq, error: null });
                    },
                };
                return builder;
            },
        };

        const guard = createApprovalGuard({
            db: mockDb,
            assetSvc: { getAssetById: async () => outdatedAsset },
        });

        await assert.rejects(
            () =>
                guard.verifyApprovalForExecution({
                    userId,
                    approvalRequestId: approvalId,
                    expectedActionType: 'publish_portfolio',
                }),
            (err) => err.statusCode === 409 && err.code === 'ASSET_VERSION_OUTDATED'
        );
    });

    it('menolak eksekusi business_asset dengan 409 ASSET_REVISION_REQUESTED jika status=revision_requested', async () => {
        const revisionAsset = {
            ...validAsset,
            is_current_version: true,
            status: 'revision_requested',
        };
        const approvedReq = {
            id: approvalId,
            user_id: userId,
            target_entity_type: 'business_asset',
            target_entity_id: assetId,
            action_type: 'export_asset_file',
            payload_hash: revisionAsset.content_hash,
            decision: 'approved',
        };

        const mockDb = {
            from() {
                const builder = {
                    select() { return builder; },
                    eq() { return builder; },
                    maybeSingle() {
                        return Promise.resolve({ data: approvedReq, error: null });
                    },
                };
                return builder;
            },
        };

        const guard = createApprovalGuard({
            db: mockDb,
            assetSvc: { getAssetById: async () => revisionAsset },
        });

        await assert.rejects(
            () =>
                guard.verifyApprovalForExecution({
                    userId,
                    approvalRequestId: approvalId,
                    expectedActionType: 'export_asset_file',
                }),
            (err) => err.statusCode === 409 && err.code === 'ASSET_REVISION_REQUESTED'
        );
    });
});