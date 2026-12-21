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

    it('mengeksekusi POST /api/executions/send-pitch-email secara penuh (200 OK) setelah lulus Approval Guard, lalu menolak pengulangan kedua dengan 409', async () => {
        const pitchAsset = {
            id: assetId,
            business_plan_id: planId,
            user_id: demoUser.id,
            asset_type: 'pitch_draft',
            title: 'Penawaran Website Katalog UMKM',
            version_number: 1,
            status: 'approved',
            content_body: 'Halo Kak, kami membantu membuat website katalog produk.',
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

        // State in-memory untuk mensimulasikan siklus hidup external_actions & agent_activity_logs di database
        let storedExternalAction = null;
        const storedActivityLogs = [];

        const mockDb = {
            from(table) {
                let mode = 'select';
                let updatePayload = null;
                let insertedActivityLog = null;
                const builder = {
                    select() { return builder; },
                    eq() { return builder; },
                    gte() {
                        return Promise.resolve({
                            count: storedExternalAction?.execution_status === 'success' ? 1 : 0,
                            error: null,
                        });
                    },
                    insert(payload) {
                        mode = 'insert';
                        if (table === 'external_actions') {
                            storedExternalAction = {
                                id: 'ext-e2e-1',
                                ...payload,
                            };
                        } else if (table === 'agent_activity_logs') {
                            insertedActivityLog = {
                                id: `log-e2e-${storedActivityLogs.length + 1}`,
                                ...payload,
                            };
                            storedActivityLogs.push(insertedActivityLog);
                        }
                        return builder;
                    },
                    update(payload) {
                        mode = 'update';
                        updatePayload = payload;
                        if (table === 'external_actions' && storedExternalAction) {
                            storedExternalAction = { ...storedExternalAction, ...payload };
                        }
                        return builder;
                    },
                    maybeSingle() {
                        if (table === 'approval_requests') {
                            return Promise.resolve({ data: approvedRequest, error: null });
                        }
                        if (table === 'external_actions') {
                            return Promise.resolve({ data: storedExternalAction, error: null });
                        }
                        return Promise.resolve({ data: null, error: null });
                    },
                    single() {
                        if (table === 'external_actions') {
                            return Promise.resolve({ data: storedExternalAction, error: null });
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

        const assetSvc = { getAssetById: async () => pitchAsset };
        const guard = createApprovalGuard({
            db: mockDb,
            assetSvc,
            demoTestEmail: 'raka+demo@gmail.com',
        });

        const execSvc = createExecutionService({
            db: mockDb,
            guardSvc: guard,
            emailSvc: {
                async sendPitchEmail({ toEmail, subject }) {
                    return {
                        provider: 'brevo',
                        sandboxSimulated: false,
                        messageId: '<e2e-msg-001@brevo.com>',
                        toEmail,
                        subject,
                    };
                },
            },
        });

        const router = createExecutionRouter({
            authMiddleware: mockAuth,
            guard,
            execSvc,
        });

        const { server, baseUrl } = await startTestServer(router);
        activeServer = server;

        // 1. Eksekusi pertama -> 200 OK & recipient dibelokkan ke raka+demo@gmail.com
        const firstRes = await fetch(`${baseUrl}/api/executions/send-pitch-email`, {
            method: 'POST',
            headers: { 'content-type': 'application/json' },
            body: JSON.stringify({ approval_request_id: approvalId }),
        });
        const firstBody = await firstRes.json();

        assert.equal(firstRes.status, 200);
        assert.equal(firstBody.success, true);
        assert.equal(firstBody.data.delivery.recipient_email, 'raka+demo@gmail.com');
        assert.equal(firstBody.data.delivery.is_demo_redirected, true);
        assert.equal(firstBody.data.external_action.execution_status, 'success');

        // 2. Eksekusi kedua (double-click / replay attack) -> 409 DUPLICATE_EXTERNAL_ACTION
        const secondRes = await fetch(`${baseUrl}/api/executions/send-pitch-email`, {
            method: 'POST',
            headers: { 'content-type': 'application/json' },
            body: JSON.stringify({ approval_request_id: approvalId }),
        });
        const secondBody = await secondRes.json();

        assert.equal(secondRes.status, 409);
        assert.equal(secondBody.success, false);
        assert.equal(secondBody.error.code, 'DUPLICATE_EXTERNAL_ACTION');

        // 3. Pastikan log eksekusi tercatat sekali di agent_activity_logs (tidak terduplikasi saat 409)
        assert.equal(storedActivityLogs.length, 1);
        assert.equal(storedActivityLogs[0].tool_name, 'send_pitch_email');
        assert.equal(storedActivityLogs[0].approval_level, 3);
        assert.equal(storedActivityLogs[0].step_order, 8);
        assert.equal(storedActivityLogs[0].status, 'success');
        assert.equal(storedActivityLogs[0].approval_request_id, approvalId);
        assert.equal(storedActivityLogs[0].business_plan_id, planId);
    });
});