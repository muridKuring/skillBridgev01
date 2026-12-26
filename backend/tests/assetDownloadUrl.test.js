import { describe, it, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import express from 'express';
import { createAssetService } from '../src/services/assetService.js';
import { createAssetRouter } from '../src/routes/assetRoutes.js';
import { buildExportFilename } from '../src/services/storageService.js';

function startTestServer(router) {
    const app = express();
    app.use('/api/assets', router);
    app.use((err, _req, res, _next) => {
        res.status(err.statusCode || 500).json({
            success: false,
            error: {
                code: err.code || 'INTERNAL_SERVER_ERROR',
                message: err.message,
            },
        });
    });

    return new Promise((resolve) => {
        const server = app.listen(0, '127.0.0.1', () => {
            const { port } = server.address();
            resolve({ server, baseUrl: `http://127.0.0.1:${port}` });
        });
    });
}

function createMockDb({ asset = null, exportAction = null } = {}) {
    return {
        from(table) {
            const builder = {
                select() { return builder; },
                eq() { return builder; },
                not() { return builder; },
                order() { return builder; },
                limit() { return builder; },
                maybeSingle() {
                    if (table === 'business_assets') {
                        return Promise.resolve({ data: asset, error: null });
                    }
                    if (table === 'external_actions') {
                        return Promise.resolve({ data: exportAction, error: null });
                    }
                    return Promise.resolve({ data: null, error: null });
                },
            };
            return builder;
        },
    };
}

describe('GET /api/assets/:assetId/download-url & getAssetDownloadUrl', () => {
    let activeServer = null;

    afterEach(() => {
        if (activeServer) {
            activeServer.close();
            activeServer = null;
        }
    });

    const userId = '00000000-0000-4000-a000-000000000001';
    const assetId = 'ae04a3b9-9ecd-4000-a000-000000000010';
    const pdfPath = `${userId}/${assetId}-v1-1797491690304.pdf`;
    const htmlPath = `${userId}/${assetId}-v1-1797491690999.html`;

    it('mengembalikan Signed URL segar untuk proposal_pdf yang memiliki file_url privat valid', async () => {
        let signedPathArg = null;
        let signedOptionsArg = null;
        const assetSvc = createAssetService({
            db: createMockDb({
                asset: {
                    id: assetId,
                    user_id: userId,
                    asset_type: 'proposal_pdf',
                    title: 'Proposal Katalog UMKM',
                    version_number: 2,
                    file_url: pdfPath,
                },
            }),
            storageSvc: {
                async createPrivateSignedUrl(path, _expiresIn, options) {
                    signedPathArg = path;
                    signedOptionsArg = options;
                    return {
                        bucket: 'exported-assets',
                        path,
                        signedUrl: 'https://example.supabase.co/signed/proposal.pdf?token=abc&download=proposal-v2.pdf',
                        expiresInSeconds: 3600,
                        filename: options?.download,
                    };
                },
            },
        });

        const result = await assetSvc.getAssetDownloadUrl(userId, assetId);

        assert.equal(signedPathArg, pdfPath);
        assert.deepEqual(signedOptionsArg, { download: 'proposal-v2.pdf' });
        assert.equal(result.asset_id, assetId);
        assert.equal(result.format, 'pdf');
        assert.equal(result.filename, 'proposal-v2.pdf');
        assert.equal(result.bucket, 'exported-assets');
        assert.equal(result.storage_path, pdfPath);
        assert.equal(result.expires_in_seconds, 3600);
        assert.ok(result.signed_url.includes('token=abc'));
    });

    it('fallback ke external_actions.exported_file_url jika file_url portfolio_html sudah tertimpa URL viewer publik', async () => {
        let signedPathArg = null;
        let signedOptionsArg = null;
        const assetSvc = createAssetService({
            db: createMockDb({
                asset: {
                    id: assetId,
                    user_id: userId,
                    asset_type: 'portfolio_html',
                    title: 'Portofolio UMKM',
                    version_number: 1,
                    file_url: `http://localhost:5000/api/public/portfolios/${assetId}`,
                },
                exportAction: {
                    id: 'ext-export-1',
                    exported_file_url: htmlPath,
                    executed_at: '2026-12-18T10:00:00.000Z',
                },
            }),
            storageSvc: {
                async createPrivateSignedUrl(path, _expiresIn, options) {
                    signedPathArg = path;
                    signedOptionsArg = options;
                    return {
                        bucket: 'exported-assets',
                        path,
                        signedUrl: 'https://example.supabase.co/signed/portfolio.html?token=xyz&download=portofolio-v1.html',
                        expiresInSeconds: 3600,
                        filename: options?.download,
                    };
                },
            },
        });

        const result = await assetSvc.getAssetDownloadUrl(userId, assetId);

        assert.equal(signedPathArg, htmlPath);
        assert.deepEqual(signedOptionsArg, { download: 'portofolio-v1.html' });
        assert.equal(result.format, 'html');
        assert.equal(result.filename, 'portofolio-v1.html');
        assert.equal(result.storage_path, htmlPath);
    });

    it('menolak aset bertipe pitch_draft dengan 400 UNSUPPORTED_EXPORT_ASSET_TYPE', async () => {
        const assetSvc = createAssetService({
            db: createMockDb({
                asset: {
                    id: assetId,
                    user_id: userId,
                    asset_type: 'pitch_draft',
                    title: 'Pitch Email',
                    version_number: 1,
                    file_url: null,
                },
            }),
            storageSvc: { async createPrivateSignedUrl() {} },
        });

        await assert.rejects(
            () => assetSvc.getAssetDownloadUrl(userId, assetId),
            (err) =>
                err.statusCode === 400 && err.code === 'UNSUPPORTED_EXPORT_ASSET_TYPE'
        );
    });

    it('menolak aset yang belum pernah diekspor dengan 404 EXPORTED_FILE_NOT_FOUND', async () => {
        const assetSvc = createAssetService({
            db: createMockDb({
                asset: {
                    id: assetId,
                    user_id: userId,
                    asset_type: 'proposal_pdf',
                    title: 'Proposal Belum Ekspor',
                    version_number: 1,
                    file_url: null,
                },
                exportAction: null,
            }),
            storageSvc: { async createPrivateSignedUrl() {} },
        });

        await assert.rejects(
            () => assetSvc.getAssetDownloadUrl(userId, assetId),
            (err) => err.statusCode === 404 && err.code === 'EXPORTED_FILE_NOT_FOUND'
        );
    });

    it('menolak path lintas user atau path traversal tanpa memanggil createPrivateSignedUrl', async () => {
        let called = false;
        const assetSvc = createAssetService({
            db: createMockDb({
                asset: {
                    id: assetId,
                    user_id: userId,
                    asset_type: 'proposal_pdf',
                    title: 'Proposal Path Asing',
                    version_number: 1,
                    file_url: 'other-user-id/secret-v1.pdf',
                },
                exportAction: {
                    id: 'ext-traversal',
                    exported_file_url: `${userId}/../other-user/secret.pdf`,
                    executed_at: '2026-12-18T10:00:00.000Z',
                },
            }),
            storageSvc: {
                async createPrivateSignedUrl() {
                    called = true;
                },
            },
        });

        await assert.rejects(
            () => assetSvc.getAssetDownloadUrl(userId, assetId),
            (err) => err.statusCode === 404 && err.code === 'EXPORTED_FILE_NOT_FOUND'
        );
        assert.equal(called, false);
    });

    it('menolak aset yang tidak ditemukan atau bukan milik user dengan 404 BUSINESS_ASSET_NOT_FOUND', async () => {
        const assetSvc = createAssetService({
            db: createMockDb({ asset: null }),
            storageSvc: { async createPrivateSignedUrl() {} },
        });

        await assert.rejects(
            () => assetSvc.getAssetDownloadUrl(userId, assetId),
            (err) => err.statusCode === 404 && err.code === 'BUSINESS_ASSET_NOT_FOUND'
        );
    });

    it('route mengembalikan 200 dengan Cache-Control: no-store untuk UUID valid', async () => {
        const router = createAssetRouter({
            authMiddleware(req, _res, next) {
                req.user = { id: userId };
                next();
            },
            assetSvc: {
                async getAssetDownloadUrl(reqUserId, reqAssetId) {
                    return {
                        asset_id: reqAssetId,
                        title: 'Proposal Demo',
                        asset_type: 'proposal_pdf',
                        version_number: 1,
                        format: 'pdf',
                        bucket: 'exported-assets',
                        storage_path: `${reqUserId}/demo.pdf`,
                        signed_url: 'https://example.supabase.co/signed/demo.pdf?token=ok',
                        expires_in_seconds: 3600,
                    };
                },
            },
        });

        const { server, baseUrl } = await startTestServer(router);
        activeServer = server;

        const response = await fetch(`${baseUrl}/api/assets/${assetId}/download-url`);
        const body = await response.json();

        assert.equal(response.status, 200);
        assert.equal(response.headers.get('cache-control'), 'no-store');
        assert.equal(body.success, true);
        assert.equal(body.data.format, 'pdf');
        assert.ok(body.data.signed_url.includes('token=ok'));
    });

    it('route mengembalikan 400 jika assetId bukan UUID valid', async () => {
        const router = createAssetRouter({
            authMiddleware(req, _res, next) {
                req.user = { id: userId };
                next();
            },
            assetSvc: {},
        });

        const { server, baseUrl } = await startTestServer(router);
        activeServer = server;

        const response = await fetch(`${baseUrl}/api/assets/bukan-uuid/download-url`);
        assert.equal(response.status, 400);
    });

    it('buildExportFilename menghasilkan nama aman untuk html/pdf dan fallback versi invalid', () => {
        assert.equal(
            buildExportFilename({ format: 'html', assetType: 'portfolio_html', versionNumber: 3 }),
            'portofolio-v3.html'
        );
        assert.equal(
            buildExportFilename({ format: 'pdf', assetType: 'proposal_pdf', versionNumber: 2 }),
            'proposal-v2.pdf'
        );
        assert.equal(
            buildExportFilename({ format: '', assetType: 'portfolio_html', versionNumber: -5 }),
            'portofolio-v1.html'
        );
        assert.equal(
            buildExportFilename({ format: 'htm', assetType: 'portfolio_html', versionNumber: '4' }),
            'portofolio-v4.html'
        );
    });
});