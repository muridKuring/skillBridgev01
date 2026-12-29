import { describe, it, before, after, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import express from 'express';
import { createAgentRouter } from '../src/routes/agentRoutes.js';
import { aiWorkflowRateLimiter } from '../src/middlewares/rateLimiter.js';
import { createConcurrencyStore } from '../src/middlewares/concurrencyGuard.js';
import { agentWorkflowService } from '../src/services/agentWorkflowService.js';

const VALID_ASSET_ID = '22222222-2222-4222-8222-222222222222';
const NEW_ASSET_ID = '33333333-3333-4333-8333-333333333333';
const VALID_PLAN_ID = '11111111-1111-4111-8111-111111111111';

/**
* Helper sementara untuk men-stub method pada singleton agentWorkflowService
* dan selalu mengembalikan method aslinya di blok finally (bahkan jika test gagal).
*/
async function withStubbedMethods(target, stubs, fn) {
    const originals = new Map();
    for (const [key, impl] of Object.entries(stubs)) {
        originals.set(key, target[key]);
        target[key] = impl;
    }
    try {
        return await fn();
    } finally {
        for (const [key, orig] of originals.entries()) {
            target[key] = orig;
        }
    }
}

/**
* Auth tiruan berbasis header agar satu server test bisa menyimulasikan
* akun reguler maupun akun demo (is_demo: true) tanpa menyentuh Supabase.
*/
function mockAuthMiddleware(req, res, next) {
    const userId = req.get('x-test-user-id');
    if (!userId) {
        return res.status(401).json({
            success: false,
            error: { code: 'UNAUTHORIZED', message: 'Header user test wajib diisi' },
        });
    }
    req.user = {
        id: userId,
        is_demo: req.get('x-test-is-demo') === 'true',
    };
    return next();
}

describe('HTTP Route Tests — POST /api/agent/workflows/asset-revision (Hari 2)', () => {
    let server;
    let baseUrl;
    let concurrencyStore;

    async function postJson(path, body, { userId, isDemo = false }) {
        const res = await fetch(`${baseUrl}${path}`, {
            method: 'POST',
            headers: {
                'content-type': 'application/json',
                'x-test-user-id': userId,
                'x-test-is-demo': String(isDemo),
            },
            body: JSON.stringify(body),
        });
        const json = await res.json().catch(() => null);
        return { status: res.status, headers: res.headers, body: json };
    }

    before(async () => {
        concurrencyStore = createConcurrencyStore();

        const app = express();
        app.use(express.json());
        app.use(
            '/api/agent',
            createAgentRouter({
                authMiddleware: mockAuthMiddleware,
                workflowRateLimiter: aiWorkflowRateLimiter,
                concurrencyStore,
            })
        );

        // Error handler minimal agar tidak bergantung pada bentuk export errorHandler.js.
        // Opsional: ganti dengan middleware errorHandler asli jika ingin ikut menguji format global.
        app.use((err, _req, res, _next) => {
            const statusCode = err.statusCode || 500;
            res.status(statusCode).json({
                success: false,
                error: {
                    code: err.code || 'INTERNAL_ERROR',
                    message: err.message,
                    details: err.details,
                },
            });
        });

        await new Promise((resolve) => {
            server = app.listen(0, '127.0.0.1', resolve);
        });
        const { port } = server.address();
        baseUrl = `http://127.0.0.1:${port}`;
    });

    afterEach(() => {
        aiWorkflowRateLimiter.reset();
    });

    after(async () => {
        server.closeAllConnections?.();
        await new Promise((resolve) => server.close(resolve));
        aiWorkflowRateLimiter.stopCleanup();
    });

    it('menolak payload tidak valid dengan 400 tanpa memanggil triggerAssetRevision', async () => {
        let called = 0;

        await withStubbedMethods(
            agentWorkflowService,
            {
                triggerAssetRevision: async () => {
                    called += 1;
                    return {};
                },
            },
            async () => {
                const user = { userId: 'regular-validation-user', isDemo: false };
                const invalidBodies = [
                    {},
                    {
                        asset_id: 'bukan-uuid-valid',
                        revision_notes: 'Buat kalimat pembuka lebih santai.',
                    },
                    {
                        asset_id: VALID_ASSET_ID,
                        revision_notes: '   abc   ',
                    },
                    {
                        asset_id: VALID_ASSET_ID,
                        revision_notes: 'a'.repeat(1001),
                    },
                ];

                for (const payload of invalidBodies) {
                    const res = await postJson(
                        '/api/agent/workflows/asset-revision',
                        payload,
                        user
                    );
                    assert.equal(res.status, 400);
                }
            }
        );

        assert.equal(called, 0);
    });

    it('Opsi Lock A: business-assets dan asset-revision berbagi lock 409 RESOURCE_BUSY pada akun demo, sedangkan workflow lain tetap berjalan paralel', async () => {
        const demoUser = { userId: 'demo-lock-user', isDemo: true };
        let revisionCalls = 0;
        let capturedRevisionArgs = null;

        // Pola gate deterministik (tanpa setTimeout) agar tidak flaky
        let markFirstStarted;
        const firstStarted = new Promise((resolve) => {
            markFirstStarted = resolve;
        });
        let releaseFirst;
        const firstGate = new Promise((resolve) => {
            releaseFirst = resolve;
        });

        await withStubbedMethods(
            agentWorkflowService,
            {
                triggerAssetGeneration: async () => {
                    markFirstStarted();
                    await firstGate;
                    return { business_plan_id: VALID_PLAN_ID, assets: [] };
                },
                triggerBusinessPlanning: async () => {
                    return { business_plan: { id: VALID_PLAN_ID } };
                },
                triggerAssetRevision: async (userId, args) => {
                    revisionCalls += 1;
                    capturedRevisionArgs = { userId, ...args };
                    return {
                        business_plan_id: VALID_PLAN_ID,
                        previous_asset_id: VALID_ASSET_ID,
                        asset: { id: NEW_ASSET_ID, version_number: 2, status: 'draft' },
                    };
                },
            },
            async () => {
                // 1. Jalankan business-assets dan tahan di tengah proses (slot 1 terpakai)
                const genPromise = postJson(
                    '/api/agent/workflows/business-assets',
                    {},
                    demoUser
                );
                await firstStarted;

                // 2. asset-revision saat business-assets masih berjalan -> wajib 409 RESOURCE_BUSY
                const blockedRev = await postJson(
                    '/api/agent/workflows/asset-revision',
                    {
                        asset_id: VALID_ASSET_ID,
                        revision_notes: 'Ringkas bagian pembuka.',
                    },
                    demoUser
                );
                assert.equal(blockedRev.status, 409);
                const blockedCode =
                    blockedRev.body?.error?.code ?? blockedRev.body?.code;
                assert.equal(blockedCode, 'RESOURCE_BUSY');
                assert.equal(revisionCalls, 0);

                // 3. Workflow berbeda (business-plan) pada akun demo tetap lolos (slot 2 tersedia)
                const parallelPlan = await postJson(
                    '/api/agent/workflows/business-plan',
                    {},
                    demoUser
                );
                assert.equal(parallelPlan.status, 200);

                // 4. Selesaikan business-assets agar lock 'workflow:business-assets' dilepas
                releaseFirst();
                const genRes = await genPromise;
                assert.equal(genRes.status, 200);

                // 5. Setelah lock bebas, asset-revision berhasil 200 dan menerima input yang sudah di-trim
                const okRev = await postJson(
                    '/api/agent/workflows/asset-revision',
                    {
                        asset_id: VALID_ASSET_ID,
                        revision_notes: '   Ringkas bagian pembuka agar lebih ramah.   ',
                    },
                    demoUser
                );
                assert.equal(okRev.status, 200);
                assert.equal(okRev.body?.success, true);
                assert.equal(okRev.body?.data?.asset?.version_number, 2);
                assert.deepEqual(capturedRevisionArgs, {
                    userId: demoUser.userId,
                    assetId: VALID_ASSET_ID,
                    revisionNotes: 'Ringkas bagian pembuka agar lebih ramah.',
                });
            }
        );

        assert.equal(revisionCalls, 1);
    });

    it('mengembalikan 429 dan header Retry-After pada request ke-6 akun reguler (kuota 5 req / 10 menit)', async () => {
        const regularUser = { userId: 'regular-ratelimit-user', isDemo: false };
        let called = 0;

        await withStubbedMethods(
            agentWorkflowService,
            {
                triggerAssetRevision: async () => {
                    called += 1;
                    return {
                        business_plan_id: VALID_PLAN_ID,
                        previous_asset_id: VALID_ASSET_ID,
                        asset: { id: NEW_ASSET_ID, version_number: 2, status: 'draft' },
                    };
                },
            },
            async () => {
                const payload = {
                    asset_id: VALID_ASSET_ID,
                    revision_notes: 'Tambahkan CTA WhatsApp yang lebih jelas.',
                };

                // Kirim berurutan agar tidak bertabrakan dengan concurrency guard reguler (maks 1)
                for (let i = 1; i <= 5; i += 1) {
                    const res = await postJson(
                        '/api/agent/workflows/asset-revision',
                        payload,
                        regularUser
                    );
                    assert.equal(res.status, 200, `Request ke-${i} seharusnya 200`);
                }

                const limitedRes = await postJson(
                    '/api/agent/workflows/asset-revision',
                    payload,
                    regularUser
                );
                assert.equal(limitedRes.status, 429);

                const retryAfter = limitedRes.headers.get('retry-after');
                assert.ok(retryAfter, 'Header Retry-After wajib ada pada respons 429');
                assert.ok(Number(retryAfter) > 0, 'Nilai Retry-After harus > 0');
            }
        );

        assert.equal(called, 5);
    });
});