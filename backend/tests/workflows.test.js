import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
    createActivityLogger,
    runSkillAndOpportunityWorkflow,
    runBusinessPlanningWorkflow,
    runAssetGenerationWorkflow,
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
});