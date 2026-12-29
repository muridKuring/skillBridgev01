import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
    createActivityLogger,
    runSkillAndOpportunityWorkflow,
    runBusinessPlanningWorkflow,
    runAssetGenerationWorkflow,
    runAssetRevisionWorkflow,
} from '@skillbridge/ai-agent';
import { createAgentWorkflowService } from '../src/services/agentWorkflowService.js';

describe('AI Agent Workflow Pipelines & Service (Tahap 3.5)', () => {
    it('runSkillAndOpportunityWorkflow berhenti pada titik pilih peluang (SELECT_OPPORTUNITY)', async () => {
        const logger = createActivityLogger({ userId: 'user-demo' });

        const mockGenerateContent = async () => ({
            text: 'Berikut 3 ide peluang jasa digital yang paling cocok. Silakan pilih 1 peluang.',
            functionCalls: [],
        });

        const result = await runSkillAndOpportunityWorkflow({
            toolContext: { userId: 'user-demo' },
            logger,
            userGoalNote: 'Fokus klien UMKM kuliner',
            generateContentFn: mockGenerateContent,
            sleepFn: async () => {},
        });

        assert.equal(result.stage, 'skill_and_opportunity');
        assert.equal(result.nextActionRequired, 'SELECT_OPPORTUNITY');
        assert.ok(result.finalText.includes('pilih 1 peluang'));
    });

    it('runBusinessPlanningWorkflow dan runAssetGenerationWorkflow mengembalikan sinyal HITL yang tepat', async () => {
        const logger = createActivityLogger({ userId: 'user-demo' });
        const mockGenerateContent = async () => ({
            text: 'Draf selesai dibuat dan siap ditinjau.',
            functionCalls: [],
        });

        const planResult = await runBusinessPlanningWorkflow({
            selectedOpportunity: {
                id: '11111111-1111-4111-8111-111111111111',
                title: 'Jasa Landing Page UMKM',
                client_problem: 'UMKM belum punya katalog online',
                target_client: 'Kedai kopi lokal',
                fit_reason: 'Kuat di Tailwind CSS & Figma',
            },
            skillProfile: { weekly_available_hours: 12, income_target: 1500000 },
            toolContext: { userId: 'user-demo' },
            logger,
            generateContentFn: mockGenerateContent,
            sleepFn: async () => {},
        });

        assert.equal(planResult.stage, 'business_planning');
        assert.equal(planResult.nextActionRequired, 'REVIEW_PLAN_OR_GENERATE_ASSETS');

        const assetResult = await runAssetGenerationWorkflow({
            businessPlan: {
                id: '22222222-2222-4222-8222-222222222222',
                service_description: 'Pembuatan Landing Page UMKM',
                target_client: 'Kedai kopi lokal',
                scope_of_work: '1 halaman web responsif + tombol WhatsApp',
            },
            servicePackages: [
                { tier_name: 'Paket Hemat', price_amount: 350000, estimated_hours: 4, deliverables: ['1 Halaman'] },
            ],
            checklistItems: [{ title: 'Siapkan contoh desain' }],
            toolContext: { userId: 'user-demo' },
            logger,
            generateContentFn: mockGenerateContent,
            sleepFn: async () => {},
        });

        assert.equal(assetResult.stage, 'asset_generation');
        assert.equal(assetResult.nextActionRequired, 'REVIEW_IN_APPROVAL_CENTER');
    });

    it('agentWorkflowService menolak triggerBusinessPlanning jika belum ada peluang yang dipilih (400)', async () => {
        const emptyDb = {
            from() {
                const builder = {
                    select() { return builder; },
                    eq() { return builder; },
                    order() { return builder; },
                    limit() { return builder; },
                    maybeSingle() {
                        return Promise.resolve({ data: null, error: null });
                    },
                };
                return builder;
            },
        };

        const service = createAgentWorkflowService({ db: emptyDb });

        await assert.rejects(
            () => service.triggerBusinessPlanning('user-demo'),
            (err) => {
                assert.equal(err.statusCode, 400);
                assert.equal(err.code, 'OPPORTUNITY_NOT_SELECTED');
                return true;
            }
        );
    });

    it('agentWorkflowService.selectOpportunity memilih 1 peluang dan mengembalikan record terpilih', async () => {
        const oppId = '33333333-3333-4333-8333-333333333333';
        const analysisId = '44444444-4444-4444-8444-444444444444';
        const updateCalls = [];

        const mockDb = {
            from(table) {
                assert.equal(table, 'opportunities');
                let mode = 'select';
                let updatePayload = null;
                const builder = {
                    select() { return builder; },
                    eq() { return builder; },
                    update(payload) {
                        mode = 'update';
                        updatePayload = payload;
                        updateCalls.push(payload);
                        return builder;
                    },
                    maybeSingle() {
                        return Promise.resolve({
                        data: { id: oppId, skill_analysis_id: analysisId, user_id: 'user-demo', is_selected: false },
                        error: null,
                        });
                    },
                    single() {
                        return Promise.resolve({
                        data: { id: oppId, skill_analysis_id: analysisId, user_id: 'user-demo', ...updatePayload },
                        error: null,
                        });
                    },
                    then(resolve) {
                        if (mode === 'update') {
                            resolve({ data: null, error: null });
                        }
                    },
                };
                return builder;
            },
        };

        const service = createAgentWorkflowService({ db: mockDb });
        const selected = await service.selectOpportunity('user-demo', oppId);

        assert.equal(selected.id, oppId);
        assert.equal(selected.is_selected, true);
        assert.deepEqual(updateCalls, [{ is_selected: false }, { is_selected: true }]);
    });

    it('runAssetRevisionWorkflow memvalidasi input dan mengembalikan sinyal HITL REVIEW_IN_APPROVAL_CENTER', async () => {
        const logger = createActivityLogger({ userId: 'user-demo' });
        const mockGenerateContent = async () => ({
            text: 'Revisi draf aset selesai disimpan sebagai versi baru.',
            functionCalls: [],
        });

        const baseParams = {
            sourceAsset: {
                id: '22222222-2222-4222-8222-222222222222',
                business_plan_id: '11111111-1111-4111-8111-111111111111',
                asset_type: 'pitch_draft',
                title: 'Draf Pitch UMKM (v1)',
                version_number: 1,
                content_body: 'Halo Kak, kami menyediakan jasa landing page.',
            },
            revisionNotes: 'Buat kalimat pembuka lebih hangat dan singkat.',
            businessPlan: {
                id: '11111111-1111-4111-8111-111111111111',
                service_description: 'Pembuatan Landing Page UMKM',
                target_client: 'Kedai kopi lokal',
                scope_of_work: '1 halaman web responsif + tombol WhatsApp',
            },
            ownerName: 'Raka Pratama',
            toolContext: { userId: 'user-demo' },
            logger,
            generateContentFn: mockGenerateContent,
            sleepFn: async () => {},
        };

        await assert.rejects(
            () => runAssetRevisionWorkflow({ ...baseParams, revisionNotes: 'abc' }),
            /revisionNotes/
        );

        await assert.rejects(
            () =>
                runAssetRevisionWorkflow({
                    ...baseParams,
                    businessPlan: {
                        ...baseParams.businessPlan,
                        id: '99999999-9999-4999-8999-999999999999',
                    },
                }),
            /businessPlan\.id/
        );

        const result = await runAssetRevisionWorkflow(baseParams);
        assert.equal(result.stage, 'asset_revision');
        assert.equal(result.nextActionRequired, 'REVIEW_IN_APPROVAL_CENTER');
    });

    it('agentWorkflowService.triggerAssetRevision menolak aset usang (409) dan status draft/pending_approval (400)', async () => {
        const assetId = '22222222-2222-4222-8222-222222222222';
        const baseAsset = {
            id: assetId,
            business_plan_id: '11111111-1111-4111-8111-111111111111',
            asset_type: 'pitch_draft',
            title: 'Draf Pitch UMKM (v1)',
            version_number: 1,
            is_current_version: true,
            status: 'revision_requested',
            content_body: 'Halo Kak, ini draf awal.',
        };

        const outdatedSvc = createAgentWorkflowService({
            db: {},
            assetSvc: { getAssetById: async () => ({ ...baseAsset, is_current_version: false }) },
        });
        await assert.rejects(
            () =>
                outdatedSvc.triggerAssetRevision('user-demo', {
                    assetId,
                    revisionNotes: 'Tolong perpendek paragraf pertama.',
                }),
            (err) => err.statusCode === 409 && err.code === 'ASSET_VERSION_OUTDATED'
        );

        for (const badStatus of ['draft', 'pending_approval']) {
            const badStatusSvc = createAgentWorkflowService({
                db: {},
                assetSvc: { getAssetById: async () => ({ ...baseAsset, status: badStatus }) },
            });
            await assert.rejects(
                () =>
                    badStatusSvc.triggerAssetRevision('user-demo', {
                        assetId,
                        revisionNotes: 'Tolong perpendek paragraf pertama.',
                    }),
                (err) => err.statusCode === 400 && err.code === 'ASSET_REVISION_STATUS_INVALID'
            );
        }
    });

    it('agentWorkflowService.triggerAssetRevision melempar 502 jika versi baru tak tersimpan dan mengembalikan v2 saat sukses', async () => {
        const planId = '11111111-1111-4111-8111-111111111111';
        const v1Asset = {
            id: '22222222-2222-4222-8222-222222222222',
            business_plan_id: planId,
            user_id: 'user-demo',
            asset_type: 'pitch_draft',
            title: 'Draf Pitch UMKM (v1)',
            version_number: 1,
            is_current_version: true,
            status: 'revision_requested',
            content_body: 'Halo Kak, ini draf awal.',
        };
        const v2Asset = {
            ...v1Asset,
            id: '33333333-3333-4333-8333-333333333333',
            title: 'Draf Pitch UMKM (v2)',
            version_number: 2,
            status: 'draft',
            content_body: 'Halo Kak, versi revisi lebih ringkas!',
        };
        const plan = {
            id: planId,
            service_description: 'Pembuatan Landing Page UMKM',
            target_client: 'Kedai kopi lokal',
            scope_of_work: '1 halaman web responsif',
        };

        function createMockDb(latestAsset) {
            return {
                from(table) {
                    const builder = {
                        select() { return builder; },
                        eq() { return builder; },
                        order() { return builder; },
                        limit() { return builder; },
                        maybeSingle() {
                            if (table === 'business_plans') return Promise.resolve({ data: plan, error: null });
                            if (table === 'skill_profiles') {
                                return Promise.resolve({
                                    data: {
                                        id: 'profile-demo',
                                        user_id: 'user-demo',
                                        users: { name: 'Raka Pratama' },
                                    },
                                    error: null,
                                });
                            }
                            if (table === 'users') return Promise.resolve({ data: { name: 'Raka Pratama' }, error: null });
                            if (table === 'business_assets') return Promise.resolve({ data: latestAsset, error: null });
                            return Promise.resolve({ data: null, error: null });
                        },
                        then(resolve) {
                            resolve({ data: [], error: null });
                        },
                    };
                    return builder;
                },
            };
        }

        // Subkasus A: AI tidak memanggil save_business_asset (masih v1) -> 502
        const noSaveSvc = createAgentWorkflowService({
            db: createMockDb(v1Asset),
            assetSvc: { getAssetById: async () => v1Asset },
            loggerFactory: () => ({}),
            toolContextFactory: () => ({}),
            assetRevisionRunner: async () => ({ stage: 'asset_revision', finalText: 'Selesai' }),
        });

        await assert.rejects(
            () =>
                noSaveSvc.triggerAssetRevision('user-demo', {
                    assetId: v1Asset.id,
                    revisionNotes: 'Ringkas paragraf pembuka.',
                }),
            (err) => err.statusCode === 502 && err.code === 'ASSET_REVISION_NOT_SAVED'
        );

        // Subkasus B: AI menyimpan v2 -> meneruskan ownerName & businessPlanId, return v2
        let receivedLoggerOpts = null;
        let receivedRunnerOpts = null;

        const okSvc = createAgentWorkflowService({
            db: createMockDb(v2Asset),
            assetSvc: { getAssetById: async () => v1Asset },
            loggerFactory: (opts) => {
                receivedLoggerOpts = opts;
                return {};
            },
            toolContextFactory: () => ({}),
            assetRevisionRunner: async (opts) => {
                receivedRunnerOpts = opts;
                return { stage: 'asset_revision', nextActionRequired: 'REVIEW_IN_APPROVAL_CENTER' };
            },
        });

        const result = await okSvc.triggerAssetRevision('user-demo', {
            assetId: v1Asset.id,
            revisionNotes: 'Ringkas paragraf pembuka.',
        });

        assert.equal(receivedLoggerOpts.businessPlanId, planId);
        assert.equal(receivedRunnerOpts.ownerName, 'Raka Pratama');
        assert.equal(result.previous_asset_id, v1Asset.id);
        assert.equal(result.business_plan_id, planId);
        assert.equal(result.asset.id, v2Asset.id);
        assert.equal(result.asset.version_number, 2);
    });
});