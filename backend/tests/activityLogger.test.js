import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
    createActivityLogger,
    sanitizeLogPayload,
    STEP_STATUS,
} from '@skillbridge/ai-agent';
import { getUserActivityLogs } from '../src/services/activityLogService.js';

describe('Activity Logger & Activity Log Service (F8)', () => {
    it('mencatat siklus hidup langkah: running -> retry -> success dengan step_order berurutan', async () => {
        const logger = createActivityLogger({
            userId: 'user-123',
            defaultModel: 'gemini-3.5-flash',
        });

        const step1 = await logger.startStep({
            toolName: 'get_user_skills',
            approvalLevel: 1,
            inputSummary: { userId: 'user-123' },
        });

        assert.equal(step1.stepOrder, 1);
        assert.equal(logger.getEntries()[0].status, STEP_STATUS.RUNNING);

        await step1.markSuccess({ outputSummary: { skillCount: 3 } });
        assert.equal(logger.getEntries()[0].status, STEP_STATUS.SUCCESS);
        assert.deepEqual(logger.getEntries()[0].output_summary, { skillCount: 3 });

        const step2 = await logger.startStep({
            toolName: 'search_market_data',
            approvalLevel: 1,
            inputSummary: { query: 'jasa landing page umkm' },
        });

        assert.equal(step2.stepOrder, 2);

        await step2.markRetry({
            retryCount: 1,
            modelUsed: 'gemini-3.5-flash-lite',
            errorDetail: '429 Rate limit exceeded',
        });

        const entry2AfterRetry = logger.getEntries()[1];
        assert.equal(entry2AfterRetry.status, STEP_STATUS.RETRY);
        assert.equal(entry2AfterRetry.retry_count, 1);
        assert.equal(entry2AfterRetry.model_used, 'gemini-3.5-flash-lite');

        await step2.markFailed({
            retryCount: 2,
            errorDetail: 'Fallback model timeout',
        });

        const entry2AfterFail = logger.getEntries()[1];
        assert.equal(entry2AfterFail.status, STEP_STATUS.FAILED);
        assert.equal(entry2AfterFail.retry_count, 2);
    });

    it('memotong string dan array panjang pada sanitizeLogPayload agar log tetap ringan', () => {
        const longHtml = '<div>' + 'a'.repeat(500) + '</div>';
        const manyItems = [1, 2, 3, 4, 5, 6, 7];

        const sanitized = sanitizeLogPayload({
            html: longHtml,
            items: manyItems,
        });

        assert.ok(sanitized.html.includes('[truncated'));
        assert.equal(sanitized.items.length, 6);
    });

    it('getUserActivityLogs memfilter berdasarkan userId, businessPlanId, dan status', async () => {
        const appliedFilters = [];
        const mockDb = {
            from(table) {
                assert.equal(table, 'agent_activity_logs');
                const builder = {
                    select() {
                        return builder;
                    },
                    eq(col, val) {
                        appliedFilters.push([col, val]);
                        return builder;
                    },
                    order() {
                        return builder;
                    },
                    limit(n) {
                        appliedFilters.push(['limit', n]);
                        return builder;
                    },
                    then(resolve) {
                        resolve({
                            data: [{ id: 'log-1', tool_name: 'get_user_skills', status: 'success' }],
                            error: null,
                        });
                    },
                };
                return builder;
            },
        };

        const result = await getUserActivityLogs(
            'user-123',
            { businessPlanId: 'plan-999', status: 'success', limit: 10 },
            mockDb
        );

        assert.equal(result.length, 1);
        assert.deepEqual(appliedFilters, [
            ['user_id', 'user-123'],
            ['limit', 10],
            ['business_plan_id', 'plan-999'],
            ['status', 'success'],
        ]);
    });
});