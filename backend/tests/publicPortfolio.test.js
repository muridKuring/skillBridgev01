import { describe, it, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import express from 'express';
import {
    createPublicPortfolioSlugRouter,
    createPublicRouter,
} from '../src/routes/publicRoutes.js';
import { createAssetService } from '../src/services/assetService.js';
import { createExecutionService } from '../src/services/executionService.js';

function startTestServer(router, slugRouter = null) {
    const app = express();
    app.use('/api/public', router);
    if (slugRouter) app.use('/portofolio', slugRouter);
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

describe('Public Portfolio Viewer & Sandbox Headers', () => {
    let activeServer = null;

    afterEach(() => {
        if (activeServer) {
            activeServer.close();
            activeServer = null;
        }
    });

    const assetId = '16509f58-1828-4dae-800a-6f8a4ce2f118';

    it('merender HTML UTF-8 lengkap dengan emoji dan header CSP sandbox untuk aset published', async () => {
        const publishedAsset = {
            id: assetId,
            title: 'Portofolio Layanan Web Katalog Kuliner UMKM',
            asset_type: 'portfolio_html',
            status: 'published',
            version_number: 1,
            content_body:
                '<!DOCTYPE html><html lang="id"><head><meta charset="UTF-8"><title>Demo</title></head><body><h1>⚡ Super Cepat 📲</h1></body></html>',
        };

        const mockDb = {
            from() {
                const builder = {
                    select() { return builder; },
                    eq() { return builder; },
                    maybeSingle() {
                        return Promise.resolve({ data: publishedAsset, error: null });
                    },
                };
                return builder;
            },
        };

        const router = createPublicRouter({
            assetSvc: createAssetService({ db: mockDb }),
        });
        const { server, baseUrl } = await startTestServer(router);
        activeServer = server;

        const response = await fetch(`${baseUrl}/api/public/portfolios/${assetId}`);
        const html = await response.text();

        assert.equal(response.status, 200);
        assert.ok(response.headers.get('content-type')?.includes('text/html'));
        assert.ok(response.headers.get('content-type')?.includes('utf-8'));
        assert.ok(response.headers.get('content-security-policy')?.includes('sandbox allow-scripts'));
        assert.equal(response.headers.get('x-content-type-options'), 'nosniff');
        assert.ok(html.includes('⚡ Super Cepat 📲'));
    });

    it('mengembalikan 404 jika portofolio tidak ditemukan atau belum berstatus published', async () => {
        const mockDb = {
            from() {
                const builder = {
                    select() { return builder; },
                    eq() { return builder; },
                    maybeSingle() {
                        return Promise.resolve({ data: null, error: null });
                    },
                };
                return builder;
            },
        };

        const router = createPublicRouter({
            assetSvc: createAssetService({ db: mockDb }),
        });
        const { server, baseUrl } = await startTestServer(router);
        activeServer = server;

        const response = await fetch(`${baseUrl}/api/public/portfolios/${assetId}`);
        const body = await response.json();

        assert.equal(response.status, 404);
        assert.equal(body.error.code, 'PUBLISHED_PORTFOLIO_NOT_FOUND');
    });

    it('mengembalikan 400 jika assetId bukan UUID yang valid', async () => {
        const router = createPublicRouter({ assetSvc: {} });
        const { server, baseUrl } = await startTestServer(router);
        activeServer = server;

        const response = await fetch(`${baseUrl}/api/public/portfolios/bukan-uuid`);
        assert.equal(response.status, 400);
    });

    it('menampilkan portofolio melalui URL pendek ber-slug nama pemilik', async () => {
        const publishedAsset = {
            id: assetId,
            title: 'Portofolio Achmad Hafidzar',
            asset_type: 'portfolio_html',
            status: 'published',
            version_number: 1,
            content_body: '<h1>Achmad Hafidzar</h1>',
        };
        let queriedSlug = null;
        const mockDb = {
            from() {
                const builder = {
                    select() { return builder; },
                    eq(column, value) {
                        if (column === 'public_slug') queriedSlug = value;
                        return builder;
                    },
                    maybeSingle() {
                        return Promise.resolve({ data: publishedAsset, error: null });
                    },
                };
                return builder;
            },
        };
        const assetSvc = createAssetService({ db: mockDb });
        const { server, baseUrl } = await startTestServer(
            createPublicRouter({ assetSvc }),
            createPublicPortfolioSlugRouter({ assetSvc })
        );
        activeServer = server;

        const response = await fetch(`${baseUrl}/portofolio/achmad-hafidzar-16509f581828`);
        const html = await response.text();

        assert.equal(response.status, 200);
        assert.equal(queriedSlug, 'achmad-hafidzar-16509f581828');
        assert.ok(html.includes('Achmad Hafidzar'));
    });

    it('executePublishPortfolio menyimpan viewerUrl sebagai public_url tanpa storage_public_url', async () => {
        const htmlAsset = {
            id: assetId,
            business_plan_id: '11111111-1111-4111-8111-111111111111',
            user_id: 'user-demo-123',
            asset_type: 'portfolio_html',
            title: 'Portofolio UMKM',
            version_number: 1,
            status: 'approved',
            content_body: '<h1>Portofolio</h1>',
        };

        let updatedAssetPayload = null;
        let finalizedActionPayload = null;

        const mockDb = {
            from(table) {
                const builder = {
                    select() { return builder; },
                    eq() { return builder; },
                    insert() { return builder; },
                    update(payload) {
                        if (table === 'business_assets') updatedAssetPayload = payload;
                        if (table === 'external_actions') finalizedActionPayload = payload;
                        return builder;
                    },
                    single() {
                        if (table === 'external_actions') {
                            return Promise.resolve({
                                data: { id: 'ext-1', ...(finalizedActionPayload || {}) },
                                error: null,
                            });
                        }
                        return Promise.resolve({
                            data: { ...htmlAsset, ...(updatedAssetPayload || {}) },
                            error: null,
                        });
                    },
                };
                return builder;
            },
        };

        const rawStorageUrl =
            'https://storage.supabase.co/storage/v1/object/public/published-portfolios/demo.html';

        const execSvc = createExecutionService({
            db: mockDb,
            storageSvc: {
                async uploadPublicPortfolio() {
                    return {
                        bucket: 'published-portfolios',
                        path: 'user-demo-123/demo.html',
                        publicUrl: rawStorageUrl,
                    };
                },
            },
        });

        const result = await execSvc.executePublishPortfolio({
            user: { id: 'user-demo-123', name: 'User Demo', is_demo: true },
            verifiedApproval: {
                approval: {
                    id: '33333333-3333-4333-8333-333333333333',
                    target_entity_type: 'business_asset',
                    target_entity_id: assetId,
                    action_type: 'publish_portfolio',
                },
                target: htmlAsset,
                previousFailedAction: null,
            },
            publicBaseUrl: 'http://localhost:5000',
        });

        const expectedViewerUrl = `http://localhost:5000/portofolio/user-demo-16509f581828`;
        assert.equal(result.published.public_url, expectedViewerUrl);
        assert.equal('storage_public_url' in result.published, false);
        assert.notEqual(result.published.public_url, rawStorageUrl);
        assert.equal(result.asset.file_url, expectedViewerUrl);
        assert.equal(finalizedActionPayload.published_url, expectedViewerUrl);
    });
});