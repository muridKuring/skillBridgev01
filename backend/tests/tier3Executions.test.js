import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { createEmailService } from '../src/services/emailService.js';
import { createExecutionService } from '../src/services/executionService.js';
import { AppError } from '../src/utils/AppError.js';

describe('Tier 3 Executions: Publish Portfolio & Send Pitch Email (Tahap 5.3)', () => {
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

    it('emailService mengirim htmlContent + textContent ke Brevo API dengan header api-key', async () => {
        let capturedRequest = null;

        const mockFetch = async (url, options) => {
            capturedRequest = {
                url,
                method: options.method,
                headers: options.headers,
                body: JSON.parse(options.body),
            };
            return {
                ok: true,
                status: 201,
                json: async () => ({ messageId: '<20261216.999@smtp-relay.mailin.fr>' }),
            };
        };

        const emailSvc = createEmailService({
            fetchFn: mockFetch,
            apiKey: 'xkeysib-test-secret-key',
            senderAddress: 'sender@gmail.com',
            senderName: 'SkillBridge',
        });

        const result = await emailSvc.sendPitchEmail({
            toEmail: 'sender+demo@gmail.com',
            toName: 'Pemilik Kedai Kopi',
            subject: 'Penawaran Pembuatan Website Katalog',
            contentBody: 'Halo Kak,\n\nKami siap membantu pembuatan website katalog digital.',
            replyToEmail: 'raka@skillbridge.id',
            replyToName: 'Raka Pratama',
            isDemoMode: true,
            originalRecipientEmail: 'owner@kopilokal.id',
        });

        assert.equal(result.provider, 'brevo');
        assert.equal(result.sandboxSimulated, false);
        assert.equal(result.messageId, '<20261216.999@smtp-relay.mailin.fr>');
        assert.equal(capturedRequest.url, 'https://api.brevo.com/v3/smtp/email');
        assert.equal(capturedRequest.headers['api-key'], 'xkeysib-test-secret-key');
        assert.equal(capturedRequest.body.to[0].email, 'sender+demo@gmail.com');
        assert.ok(capturedRequest.body.htmlContent.includes('Mode Demo SkillBridge'));
        assert.ok(capturedRequest.body.textContent.includes('owner@kopilokal.id'));
    });

    it('executePublishPortfolio mengunggah HTML ke bucket arsip dan mengarahkan public_url ke viewer publik, mengubah status ke published, dan mencatat external_actions', async () => {
        const htmlAsset = {
            id: assetId,
            business_plan_id: planId,
            user_id: demoUser.id,
            asset_type: 'portfolio_html',
            title: 'Portofolio Web UMKM Raka',
            version_number: 1,
            status: 'approved',
            content_body: '<section><h1>Portofolio Raka</h1></section>',
            content_hash: 'a'.repeat(64),
        };

        const actionUpdates = [];
        const activityLogs = [];
        let assetUpdatePayload = null;

        const mockDb = {
            from(table) {
                let updatePayload = null;
                let insertedActivityLog = null;
                const builder = {
                    select() { return builder; },
                    eq() { return builder; },
                    insert(payload) {
                        if (table === 'agent_activity_logs') {
                            insertedActivityLog = {
                                id: `log-pub-${activityLogs.length + 1}`,
                                ...payload,
                            };
                            activityLogs.push(insertedActivityLog);
                        }
                        return builder;
                    },
                    update(payload) {
                        updatePayload = payload;
                        if (table === 'external_actions') {
                            actionUpdates.push(payload);
                        } else if (table === 'business_assets') {
                            assetUpdatePayload = payload;
                        }
                        return builder;
                    },
                    single() {
                        if (table === 'external_actions') {
                            return Promise.resolve({
                                data: {
                                    id: 'ext-pub-1',
                                    approval_request_id: approvalId,
                                    action_type: 'publish_portfolio',
                                    ...(updatePayload || { execution_status: 'pending' }),
                                },
                                error: null,
                            });
                        }
                        if (table === 'agent_activity_logs') {
                            return Promise.resolve({ data: insertedActivityLog, error: null });
                        }
                        return Promise.resolve({
                            data: { ...htmlAsset, ...assetUpdatePayload },
                            error: null,
                        });
                    },
                };
                return builder;
            },
        };

        const execSvc = createExecutionService({
            db: mockDb,
            storageSvc: {
                async uploadPublicPortfolio({ htmlContent }) {
                    assert.ok(htmlContent.toString('utf-8').includes('<!DOCTYPE html>'));
                    return {
                        bucket: 'published-portfolios',
                        path: `${demoUser.id}/${assetId}-v1-170000.html`,
                        publicUrl: `https://storage.supabase.co/object/public/published-portfolios/${demoUser.id}/${assetId}-v1-170000.html`,
                    };
                },
            },
        });

        const result = await execSvc.executePublishPortfolio({
            user: demoUser,
            verifiedApproval: {
                approval: {
                    id: approvalId,
                    target_entity_type: 'business_asset',
                    target_entity_id: assetId,
                    action_type: 'publish_portfolio',
                },
                target: htmlAsset,
                previousFailedAction: null,
            },
        });

        const expectedViewerUrl = `/portofolio/raka-pratama-222222222222`;

        assert.equal(result.asset.status, 'published');
        assert.equal(result.asset.file_url, expectedViewerUrl);
        assert.equal(assetUpdatePayload.public_slug, 'raka-pratama-222222222222');
        assert.equal(result.published.bucket, 'published-portfolios');
        assert.equal(result.published.storage_path, `${demoUser.id}/${assetId}-v1-170000.html`);
        assert.equal(result.published.public_url, expectedViewerUrl);
        assert.equal('storage_public_url' in result.published, false);
        assert.equal(actionUpdates.at(-1).published_url, expectedViewerUrl);
        assert.equal(actionUpdates.at(-1).execution_status, 'success');
        assert.equal(activityLogs.length, 1);
        assert.equal(activityLogs[0].tool_name, 'publish_portfolio');
        assert.equal(activityLogs[0].approval_level, 3);
        assert.equal(activityLogs[0].step_order, 7);
        assert.equal(activityLogs[0].status, 'success');
    });

    it('executeSendPitchEmail membelokkan penerima ke DEMO_TEST_EMAIL untuk akun demo dan mencatat ke external_actions', async () => {
        const pitchAsset = {
            id: assetId,
            business_plan_id: planId,
            user_id: demoUser.id,
            asset_type: 'pitch_draft',
            title: 'Penawaran Website Katalog UMKM',
            version_number: 1,
            status: 'approved',
            content_body: 'Halo Kak, kami membantu membuat website katalog produk Anda.',
            content_hash: 'b'.repeat(64),
        };

        let insertedActionPayload = null;
        const actionUpdates = [];
        const activityLogs = [];

        const mockDb = {
            from(table) {
                let updatePayload = null;
                let insertedActivityLog = null;
                const builder = {
                    select() { return builder; },
                    eq() { return builder; },
                    insert(payload) {
                        if (table === 'external_actions') {
                            insertedActionPayload = payload;
                        } else if (table === 'agent_activity_logs') {
                            insertedActivityLog = {
                                id: `log-mail-${activityLogs.length + 1}`,
                                ...payload,
                            };
                            activityLogs.push(insertedActivityLog);
                        }
                        return builder;
                    },
                    update(payload) {
                        updatePayload = payload;
                        if (table === 'external_actions') {
                            actionUpdates.push(payload);
                        }
                        return builder;
                    },
                    single() {
                        if (table === 'external_actions') {
                            return Promise.resolve({
                                data: {
                                    id: 'ext-mail-1',
                                    ...insertedActionPayload,
                                    ...(updatePayload || {}),
                                },
                                error: null,
                            });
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

        const execSvc = createExecutionService({
            db: mockDb,
            guardSvc: {
                async verifyEmailQuotaAndResolveRecipient({ requestedRecipientEmail }) {
                    assert.equal(requestedRecipientEmail, 'klien-asli@umkm.id');
                    return {
                        isDemoMode: true,
                        resolvedRecipientEmail: 'raka+demo@gmail.com',
                        originalRecipientEmail: 'klien-asli@umkm.id',
                        sentTodayCount: 1,
                        dailyLimit: 5,
                    };
                },
            },
            emailSvc: {
                async sendPitchEmail({ toEmail, isDemoMode }) {
                    assert.equal(toEmail, 'raka+demo@gmail.com');
                    assert.equal(isDemoMode, true);
                    return {
                        provider: 'brevo',
                        sandboxSimulated: false,
                        messageId: '<msg-demo-123@brevo.com>',
                        toEmail,
                    };
                },
            },
        });

        const result = await execSvc.executeSendPitchEmail({
            user: demoUser,
            verifiedApproval: {
                approval: {
                    id: approvalId,
                    target_entity_type: 'business_asset',
                    target_entity_id: assetId,
                    action_type: 'send_pitch_email',
                    payload_snapshot: {
                        action_metadata: {
                            recipient_email: 'klien-asli@umkm.id',
                            email_subject: 'Penawaran Pembuatan Website',
                        },
                    },
                },
                target: pitchAsset,
                previousFailedAction: null,
            },
        });

        assert.equal(insertedActionPayload.action_type, 'send_email');
        assert.equal(insertedActionPayload.recipient_email, 'raka+demo@gmail.com');
        assert.equal(result.delivery.is_demo_redirected, true);
        assert.equal(result.delivery.recipient_email, 'raka+demo@gmail.com');
        assert.equal(result.delivery.remaining_daily_quota, 3);
        assert.equal(actionUpdates.at(-1).execution_status, 'success');
        assert.equal(activityLogs.length, 1);
        assert.equal(activityLogs[0].tool_name, 'send_pitch_email');
        assert.equal(activityLogs[0].approval_level, 3);
        assert.equal(activityLogs[0].step_order, 8);
        assert.equal(activityLogs[0].status, 'success');
    });

    it('executeSendPitchEmail langsung menolak 429 tanpa memanggil Brevo jika kuota harian habis', async () => {
        let brevoCalled = false;

        const execSvc = createExecutionService({
            db: {},
            guardSvc: {
                async verifyEmailQuotaAndResolveRecipient() {
                    throw new AppError('Batas pengiriman email harian (5 email/hari) telah tercapai', {
                        statusCode: 429,
                        code: 'DAILY_EMAIL_LIMIT_EXCEEDED',
                    });
                },
            },
            emailSvc: {
                async sendPitchEmail() {
                    brevoCalled = true;
                },
            },
        });

        await assert.rejects(
            () =>
                execSvc.executeSendPitchEmail({
                    user: demoUser,
                    verifiedApproval: {
                        approval: {
                            id: approvalId,
                            target_entity_type: 'business_asset',
                            target_entity_id: assetId,
                            action_type: 'send_pitch_email',
                            payload_snapshot: {
                                action_metadata: { recipient_email: 'klien@umkm.id' },
                            },
                        },
                        target: {
                            id: assetId,
                            asset_type: 'pitch_draft',
                            content_body: 'Halo Kak',
                        },
                        previousFailedAction: null,
                    },
                }),
            (err) => {
                assert.equal(err.statusCode, 429);
                assert.equal(err.code, 'DAILY_EMAIL_LIMIT_EXCEEDED');
                return true;
            }
        );

        assert.equal(brevoCalled, false);
    });
});