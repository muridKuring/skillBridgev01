import { describe, it, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import express from 'express';
import { createExecutionRouter } from '../src/routes/executionRoutes.js';
import { createApprovalGuard } from '../src/services/approvalGuard.js';
import { createExecutionService } from '../src/services/executionService.js';
import {
    buildBusinessAssetHashPayload,
    computeCanonicalHash,
} from '../src/services/agentToolAdapter.js';

function startTestServer(router) {
    const app = express();
    app.use(express.json());
    app.use('/api/executions', router);
    app.use((err, _req, res, _next) => {
        res.status(err.statusCode || 500).json({
            success: false,
            error: {
                code: err.code || 'INTERNAL_SERVER_ERROR',
                message: err.message,
                details: err.details ?? null,
            },
        });
    });

    return new Promise((resolve) => {
        const server = app.listen(0, '127.0.0.1', () => {
            const { port } = server.address();
            resolve({
                server,
                baseUrl: `http://127.0.0.1:${port}`,
            });
        });
    });
}

describe('HTTP Integration Tests: /api/executions/* & Approval Guard E2E (Tahap 5.4)', () => {
    let activeServer = null;

    afterEach(() => {
        if (activeServer) {
            activeServer.close();
            activeServer = null;
        }
    });

    const demoUser = {
        id: 'user-demo-123',
        name: 'Raka Pratama',
        email: 'raka@skillbridge.id',
        is_demo: true,
        daily_email_limit: 5,
    };
    const planId = '11111111-1111-4111-8111-111111111111';
    const assetId = '22222222-2222-4222-8222-222222222222';
    const approvalId = '33333333-3333-4333-8333-333333333333';

    const mockAuth = (req, _res, next) => {
        req.user = demoUser;
        next();
    };

    it('menolak POST /api/executions/publish-portfolio dengan 403 jika approval belum berstatus approved', async () => {
        const pendingApproval = {
            id: approvalId,
            user_id: demoUser.id,
            target_entity_type: 'business_asset',
            target_entity_id: assetId,
            action_type: 'publish_portfolio',
            payload_hash: 'a'.repeat(64),
            decision: 'pending',
        };

        const mockDb = {
            from() {
                const builder = {
                    select() { return builder; },
                    eq() { return builder; },
                    maybeSingle() {
                        return Promise.resolve({ data: pendingApproval, error: null });
                    },
                };
                return builder;
            },
        };

        const guard = createApprovalGuard({ db: mockDb });
        const router = createExecutionRouter({
            authMiddleware: mockAuth,
            guard,
            execSvc: {},
        });

        const { server, baseUrl } = await startTestServer(router);
        activeServer = server;

        const response = await fetch(`${baseUrl}/api/executions/publish-portfolio`, {
            method: 'POST',
            headers: { 'content-type': 'application/json' },
            body: JSON.stringify({ approval_request_id: approvalId }),
        });

        const body = await response.json();
        assert.equal(response.status, 403);
        assert.equal(body.success, false);
        assert.equal(body.error.code, 'APPROVAL_NOT_APPROVED');
    });

    it('mengizinkan retry HTTP (200 OK) pada baris pending yang stale (>= 3 menit) sambil menjaga created_at tetap utuh', async () => {
        const pitchAsset = {
            id: assetId,
            business_plan_id: planId,
            user_id: demoUser.id,
            asset_type: 'pitch_draft',
            title: 'Penawaran Website Katalog UMKM (v1)',
            version_number: 1,
            status: 'approved',
            content_body: 'Halo Kak, kami siap membantu membuat website katalog produk.',
        };
        pitchAsset.content_hash = computeCanonicalHash(
            buildBusinessAssetHashPayload(pitchAsset)
        );

        const approvedRequest = {
            id: approvalId,
            user_id: demoUser.id,
            target_entity_type: 'business_asset',
            target_entity_id: assetId,
            approval_level: 3,
            action_type: 'send_pitch_email',
            payload_hash: pitchAsset.content_hash,
            payload_snapshot: {
                action_metadata: {
                    recipient_email: 'klien-umkm@kopilokal.id',
                    email_subject: 'Penawaran Website Katalog',
                },
            },
            decision: 'approved',
        };

        const tenMinAgo = new Date(Date.now() - 10 * 60 * 1000).toISOString();
        const fourMinAgo = new Date(Date.now() - 4 * 60 * 1000).toISOString();
        let storedExternalAction = {
            id: 'ext-stale-1',
            approval_request_id: approvalId,
            user_id: demoUser.id,
            business_asset_id: assetId,
            action_type: 'send_email',
            is_demo_mode: true,
            execution_status: 'pending',
            recipient_email: 'raka+demo@gmail.com',
            created_at: tenMinAgo,
            updated_at: fourMinAgo,
            executed_at: null,
        };

        const mockDb = {
            from(table) {
                let mode = 'select';
                let updatePayload = null;
                let insertedActivityLog = null;
                const filters = [];
                const matches = (row) => Boolean(row) && filters.every((fn) => fn(row));

                const builder = {
                    select() { return builder; },
                    eq(col, val) {
                        filters.push((row) => row?.[col] === val);
                        return builder;
                    },
                    is(col, val) {
                        filters.push((row) => (val === null ? row?.[col] == null : row?.[col] === val));
                        return builder;
                    },
                    gte() { return Promise.resolve({ count: 0, error: null }); },
                    insert(payload) {
                        mode = 'insert';
                        if (table === 'agent_activity_logs') {
                            insertedActivityLog = { id: 'log-stale-1', ...payload };
                        }
                        return builder;
                    },
                    update(payload) {
                        mode = 'update';
                        updatePayload = payload;
                        return builder;
                    },
                    maybeSingle() {
                        if (table === 'approval_requests') {
                            return Promise.resolve({ data: approvedRequest, error: null });
                        }
                        if (table === 'external_actions') {
                            if (mode === 'update') {
                                if (!matches(storedExternalAction)) {
                                    return Promise.resolve({ data: null, error: null });
                                }
                                storedExternalAction = { ...storedExternalAction, ...updatePayload };
                                return Promise.resolve({ data: storedExternalAction, error: null });
                            }
                            return Promise.resolve({
                                data: matches(storedExternalAction) ? storedExternalAction : null,
                                error: null,
                            });
                        }
                        return Promise.resolve({ data: null, error: null });
                    },
                    single() {
                        if (table === 'external_actions') {
                            if (mode === 'update' && matches(storedExternalAction)) {
                                storedExternalAction = { ...storedExternalAction, ...updatePayload };
                                return Promise.resolve({ data: storedExternalAction, error: null });
                            }
                            return Promise.resolve({ data: null, error: { message: 'Row not found' } });
                        }
                        if (table === 'agent_activity_logs') {
                            return Promise.resolve({ data: insertedActivityLog, error: null });
                        }
                        return Promise.resolve({
                            data: { ...pitchAsset, ...updatePayload },
                            error: null,
                        });
                    },
                };
                return builder;
            },
        };

        let emailCalls = 0;
        const guard = createApprovalGuard({
            db: mockDb,
            assetSvc: { getAssetById: async () => pitchAsset },
            demoTestEmail: 'raka+demo@gmail.com',
        });
        const execSvc = createExecutionService({
            db: mockDb,
            guardSvc: guard,
            emailSvc: {
                async sendPitchEmail({ toEmail, subject }) {
                    emailCalls += 1;
                    return {
                        provider: 'brevo',
                        sandboxSimulated: false,
                        messageId: '<stale-retry-001@brevo.com>',
                        toEmail,
                        subject,
                    };
                },
            },
        });

        const router = createExecutionRouter({ authMiddleware: mockAuth, guard, execSvc });
        const { server, baseUrl } = await startTestServer(router);
        activeServer = server;

        const res = await fetch(`${baseUrl}/api/executions/send-pitch-email`, {
            method: 'POST',
            headers: { 'content-type': 'application/json' },
            body: JSON.stringify({ approval_request_id: approvalId }),
        });
        const body = await res.json();

        assert.equal(res.status, 200);
        assert.equal(emailCalls, 1);
        assert.equal(body.data.external_action.execution_status, 'success');
        assert.equal(storedExternalAction.created_at, tenMinAgo);
        assert.notEqual(storedExternalAction.updated_at, fourMinAgo);
    });

    it('menolak takeover stale-pending dengan 409 ACTION_IN_PROGRESS jika baris sudah diambil worker lain (race condition)', async () => {
        const pitchAsset = {
            id: assetId,
            business_plan_id: planId,
            user_id: demoUser.id,
            asset_type: 'pitch_draft',
            title: 'Penawaran Website Katalog UMKM (v1)',
            version_number: 1,
            status: 'approved',
            content_body: 'Halo Kak, kami siap membantu membuat website katalog produk.',
        };
        pitchAsset.content_hash = computeCanonicalHash(
            buildBusinessAssetHashPayload(pitchAsset)
        );

        const approvedRequest = {
            id: approvalId,
            user_id: demoUser.id,
            target_entity_type: 'business_asset',
            target_entity_id: assetId,
            approval_level: 3,
            action_type: 'send_pitch_email',
            payload_hash: pitchAsset.content_hash,
            payload_snapshot: {
                action_metadata: {
                    recipient_email: 'klien-umkm@kopilokal.id',
                    email_subject: 'Penawaran Website Katalog',
                },
            },
            decision: 'approved',
        };

        const tenMinAgo = new Date(Date.now() - 10 * 60 * 1000).toISOString();
        const fourMinAgo = new Date(Date.now() - 4 * 60 * 1000).toISOString();
        const winnerFreshTimestamp = new Date().toISOString();
        let storedExternalAction = {
            id: 'ext-race-1',
            approval_request_id: approvalId,
            user_id: demoUser.id,
            business_asset_id: assetId,
            action_type: 'send_email',
            is_demo_mode: true,
            execution_status: 'pending',
            recipient_email: 'raka+demo@gmail.com',
            created_at: tenMinAgo,
            updated_at: fourMinAgo,
            executed_at: null,
        };

        const mockDb = {
            from(table) {
                let mode = 'select';
                let updatePayload = null;
                const filters = [];
                const matches = (row) => Boolean(row) && filters.every((fn) => fn(row));

                const builder = {
                    select() { return builder; },
                    eq(col, val) {
                        filters.push((row) => row?.[col] === val);
                        return builder;
                    },
                    is(col, val) {
                        filters.push((row) => (val === null ? row?.[col] == null : row?.[col] === val));
                        return builder;
                    },
                    gte() { return Promise.resolve({ count: 0, error: null }); },
                    update(payload) {
                        mode = 'update';
                        updatePayload = payload;
                        return builder;
                    },
                    maybeSingle() {
                        if (table === 'approval_requests') {
                            return Promise.resolve({ data: approvedRequest, error: null });
                        }
                        if (table === 'external_actions') {
                            if (mode === 'update') {
                                // Simulasikan worker lain lebih dulu menyentuh baris tepat sebelum UPDATE kita
                                storedExternalAction = {
                                    ...storedExternalAction,
                                    updated_at: winnerFreshTimestamp,
                                };
                                if (!matches(storedExternalAction)) {
                                    return Promise.resolve({ data: null, error: null });
                                }
                                storedExternalAction = { ...storedExternalAction, ...updatePayload };
                                return Promise.resolve({ data: storedExternalAction, error: null });
                            }
                            return Promise.resolve({
                                data: matches(storedExternalAction) ? storedExternalAction : null,
                                error: null,
                            });
                        }
                        return Promise.resolve({ data: null, error: null });
                    },
                };
                return builder;
            },
        };

        let emailCalls = 0;
        const guard = createApprovalGuard({
            db: mockDb,
            assetSvc: { getAssetById: async () => pitchAsset },
            demoTestEmail: 'raka+demo@gmail.com',
        });
        const execSvc = createExecutionService({
            db: mockDb,
            guardSvc: guard,
            emailSvc: {
                async sendPitchEmail() {
                    emailCalls += 1;
                },
            },
        });

        const router = createExecutionRouter({ authMiddleware: mockAuth, guard, execSvc });
        const { server, baseUrl } = await startTestServer(router);
        activeServer = server;

        const res = await fetch(`${baseUrl}/api/executions/send-pitch-email`, {
            method: 'POST',
            headers: { 'content-type': 'application/json' },
            body: JSON.stringify({ approval_request_id: approvalId }),
        });
        const body = await res.json();

        assert.equal(res.status, 409);
        assert.equal(body.error.code, 'ACTION_IN_PROGRESS');
        assert.equal(emailCalls, 0);
        assert.equal(storedExternalAction.execution_status, 'pending');
        assert.equal(storedExternalAction.updated_at, winnerFreshTimestamp);
    });
});