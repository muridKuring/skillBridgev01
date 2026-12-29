import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { Buffer } from 'node:buffer';
import { createPdfService } from '../src/services/pdfService.js';
import { createExecutionService } from '../src/services/executionService.js';
import { AppError } from '../src/utils/AppError.js';

describe('PDF Service & Tier 2 Asset Export Execution (Tahap 5.2)', () => {
    const user = {
        id: 'user-demo-123',
        name: 'Raka Pratama',
        email: 'raka@skillbridge.id',
        is_demo: true,
        daily_email_limit: 5,
    };
    const planId = '11111111-1111-4111-8111-111111111111';
    const assetId = '22222222-2222-4222-8222-222222222222';
    const approvalId = '33333333-3333-4333-8333-333333333333';

    it('renderProposalPdfBuffer merender Buffer PDF valid dengan header %PDF- menggunakan pdfkit', async () => {
        const pdfSvc = createPdfService();
        const buffer = await pdfSvc.renderProposalPdfBuffer({
            asset: {
                id: assetId,
                title: 'Proposal Website Katalog UMKM Kedai Kopi',
                version_number: 1,
                content_hash: 'abcdef1234567890'.repeat(4),
                content_body: [
                    '# Ringkasan Penawaran',
                    'Kami membantu bisnis Anda memiliki katalog digital modern yang terhubung langsung ke WhatsApp.',
                    '## Ruang Lingkup Pekerjaan',
                    '- Desain landing page responsif mobile-first',
                    '- Integrasi tombol pemesanan langsung ke WhatsApp',
                    '- Optimasi kecepatan akses dan SEO dasar',
                ].join('\n'),
            },
            businessPlan: {
                target_client: 'Pemilik Kedai Kopi Lokal',
                service_packages: [
                    {
                        tier_name: 'Paket Standar',
                        deliverables: ['1 Halaman Web', 'Integrasi WA'],
                        estimated_hours: 6,
                        price_amount: 450000,
                        currency: 'IDR',
                        is_estimate: true,
                    },
                ],
            },
            userProfile: user,
        });

        assert.ok(Buffer.isBuffer(buffer));
        assert.ok(buffer.length > 800, 'Ukuran buffer PDF harus memadai');
        assert.equal(buffer.subarray(0, 5).toString('ascii'), '%PDF-');
    });

    it('executeExportAssetFile mengekspor proposal_pdf ke bucket privat dan mencatat external_actions success', async () => {
        const proposalAsset = {
            id: assetId,
            business_plan_id: planId,
            user_id: user.id,
            asset_type: 'proposal_pdf',
            title: 'Proposal Jasa Landing Page',
            version_number: 1,
            status: 'approved',
            content_body: '# Proposal\nPenawaran pembuatan website.',
            content_hash: 'a'.repeat(64),
        };

        const actionUpdates = [];
        let assetUpdatePayload = null;

        const mockDb = {
            from(table) {
                let mode = 'select';
                let updatePayload = null;
                const builder = {
                    select() { return builder; },
                    eq() { return builder; },
                    insert() {
                        mode = 'insert';
                        return builder;
                    },
                    update(payload) {
                        mode = 'update';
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
                                    id: 'ext-log-1',
                                    approval_request_id: approvalId,
                                    action_type: 'export_file',
                                    ...(updatePayload || { execution_status: 'pending' }),
                                },
                                error: null,
                            });
                        }
                        return Promise.resolve({
                            data: { ...proposalAsset, ...assetUpdatePayload },
                            error: null,
                        });
                    },
                };
                return builder;
            },
        };

        const execSvc = createExecutionService({
            db: mockDb,
            pdfSvc: createPdfService(),
            storageSvc: {
                async uploadPrivateExport({ fileBuffer, extension }) {
                    assert.ok(Buffer.isBuffer(fileBuffer));
                    assert.equal(extension, 'pdf');
                    return {
                        bucket: 'exported-assets',
                        path: `${user.id}/${assetId}-v1-170000.pdf`,
                        signedUrl: 'https://storage.supabase.co/sign/exported-assets/file.pdf?token=xyz',
                        expiresInSeconds: 3600,
                    };
                },
            },
            planSvc: {
                getPlanById: async () => ({
                    id: planId,
                    target_client: 'UMKM Lokal',
                    service_packages: [],
                }),
            },
        });

        const result = await execSvc.executeExportAssetFile({
            user,
            verifiedApproval: {
                approval: {
                    id: approvalId,
                    target_entity_type: 'business_asset',
                    target_entity_id: assetId,
                    action_type: 'export_asset_file',
                },
                target: proposalAsset,
                previousFailedAction: null,
            },
        });

        assert.equal(result.download.format, 'pdf');
        assert.ok(result.download.signed_url.includes('token=xyz'));
        assert.equal(result.asset.status, 'finalized');
        assert.equal(result.asset.file_url, `${user.id}/${assetId}-v1-170000.pdf`);
        assert.equal(actionUpdates.at(-1).execution_status, 'success');
    });

    it('mencatat execution_status=failed saat storage gagal dan mengizinkan retry pada eksekusi berikutnya', async () => {
        const htmlAsset = {
            id: assetId,
            business_plan_id: planId,
            user_id: user.id,
            asset_type: 'portfolio_html',
            title: 'Portofolio Web',
            version_number: 1,
            status: 'approved',
            content_body: '<h1>Halo Dunia</h1>',
            content_hash: 'b'.repeat(64),
        };

        const actionUpdates = [];

        const mockDb = {
            from(table) {
                let updatePayload = null;
                const builder = {
                    select() { return builder; },
                    eq() { return builder; },
                    insert() { return builder; },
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
                                    id: 'ext-log-retry',
                                    approval_request_id: approvalId,
                                    ...(updatePayload || { execution_status: 'pending' }),
                                },
                                error: null,
                            });
                        }
                        return Promise.resolve({
                            data: { ...htmlAsset, ...updatePayload },
                            error: null,
                        });
                    },
                    maybeSingle() {
                        return builder.single();
                    },
                };
                return builder;
            },
        };

        // Percobaan 1: Storage gagal -> status tercatat 'failed'
        const failingExecSvc = createExecutionService({
            db: mockDb,
            storageSvc: {
                async uploadPrivateExport() {
                    throw new AppError('Koneksi storage terputus sementara', {
                        statusCode: 500,
                        code: 'STORAGE_UPLOAD_ERROR',
                    });
                },
            },
        });

        await assert.rejects(
            () =>
                failingExecSvc.executeExportAssetFile({
                    user,
                    verifiedApproval: {
                        approval: {
                            id: approvalId,
                            target_entity_type: 'business_asset',
                            target_entity_id: assetId,
                            action_type: 'export_asset_file',
                        },
                        target: htmlAsset,
                        previousFailedAction: null,
                    },
                }),
            (err) => {
                assert.equal(err.code, 'STORAGE_UPLOAD_ERROR');
                return true;
            }
        );

        assert.equal(actionUpdates.at(-1).execution_status, 'failed');
        assert.equal(
            actionUpdates.at(-1).error_message,
            'Koneksi storage terputus sementara'
        );

        // Percobaan 2 (Retry): previousFailedAction diteruskan -> berubah menjadi 'success'
        const retryExecSvc = createExecutionService({
            db: mockDb,
            storageSvc: {
                async uploadPrivateExport() {
                    return {
                        bucket: 'exported-assets',
                        path: `${user.id}/${assetId}-v1-170001.html`,
                        signedUrl: 'https://storage.supabase.co/sign/exported-assets/file.html?token=ok',
                        expiresInSeconds: 3600,
                    };
                },
            },
        });

        const retryResult = await retryExecSvc.executeExportAssetFile({
            user,
            verifiedApproval: {
                approval: {
                    id: approvalId,
                    target_entity_type: 'business_asset',
                    target_entity_id: assetId,
                    action_type: 'export_asset_file',
                },
                target: htmlAsset,
                previousFailedAction: {
                    id: 'ext-log-retry',
                    execution_status: 'failed',
                },
            },
        });

        assert.equal(retryResult.download.format, 'html');
        assert.equal(actionUpdates.at(-1).execution_status, 'success');
    });
});