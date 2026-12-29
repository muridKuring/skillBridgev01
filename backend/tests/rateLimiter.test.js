import { describe, it, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import express from 'express';
import {
    createRateLimiter,
    aiWorkflowRateLimiter,
    externalActionRateLimiter,
    pollingRateLimiter,
} from '../src/middlewares/rateLimiter.js';
import { errorHandler } from '../src/middlewares/errorHandler.js';

function createMockRes() {
    const headers = new Map();
    return {
        headers,
        set(name, value) {
            headers.set(name.toLowerCase(), String(value));
            return this;
        },
        getHeader(name) {
            return headers.get(name.toLowerCase());
        },
    };
}

function invokeLimiter(middleware, req) {
    const res = createMockRes();
    let capturedErr = 'NOT_CALLED';

    middleware(req, res, (err) => {
        capturedErr = err ?? null;
    });

    return { res, capturedErr };
}

function startTestServer(app) {
    return new Promise((resolve) => {
        const server = app.listen(0, '127.0.0.1', () => {
            const { port } = server.address();
            resolve({ server, baseUrl: `http://127.0.0.1:${port}` });
        });
    });
}

describe('rateLimiter Middleware (Sliding Window In-Memory)', () => {
    let activeServer = null;

    afterEach(() => {
        aiWorkflowRateLimiter.reset();
        externalActionRateLimiter.reset();
        pollingRateLimiter.reset();

        if (activeServer) {
            activeServer.closeAllConnections?.();
            activeServer.close();
            activeServer = null;
        }
    });

    it('melempar error konfigurasi jika windowMs atau limit tidak valid', () => {
        assert.throws(() => createRateLimiter({ windowMs: 0, regularLimit: 5 }));
        assert.throws(() => createRateLimiter({ windowMs: -1000, regularLimit: 5 }));
        assert.throws(() => createRateLimiter({ windowMs: 1000, regularLimit: 1.5 }));
        assert.throws(() =>
            createRateLimiter({ windowMs: 1000, regularLimit: 5, demoLimit: 0 })
        );
    });

    it('mengizinkan request hingga regularLimit lalu mengembalikan 429 + Retry-After presisi', () => {
        let fakeNow = 1_000_000;
        const limiter = createRateLimiter({
            bucket: 'test-ai',
            windowMs: 60_000,
            regularLimit: 2,
            demoLimit: 4,
            now: () => fakeNow,
            cleanupIntervalMs: 0,
        });
        const req = { user: { id: 'reg-1', is_demo: false }, ip: '127.0.0.1' };

        assert.equal(invokeLimiter(limiter, req).capturedErr, null);

        fakeNow += 20_000;
        assert.equal(invokeLimiter(limiter, req).capturedErr, null);

        fakeNow += 5_000;
        const blocked = invokeLimiter(limiter, req);
        assert.equal(blocked.capturedErr?.statusCode, 429);
        assert.equal(blocked.capturedErr?.code, 'RATE_LIMIT_EXCEEDED');
        assert.equal(blocked.res.getHeader('Retry-After'), '35');
        assert.deepEqual(blocked.capturedErr?.details, {
            bucket: 'test-ai',
            limit: 2,
            window_seconds: 60,
            retry_after_seconds: 35,
        });
    });

    it('membuka kembali slot satu per satu mengikuti sliding window (mencegah burst)', () => {
        let fakeNow = 1_000_000;
        const limiter = createRateLimiter({
            bucket: 'sliding-test',
            windowMs: 60_000,
            regularLimit: 2,
            now: () => fakeNow,
            cleanupIntervalMs: 0,
        });
        const req = { user: { id: 'reg-slide', is_demo: false } };

        // Slot 1 di t=1_000_000, Slot 2 di t=1_050_000
        assert.equal(invokeLimiter(limiter, req).capturedErr, null);
        fakeNow = 1_050_000;
        assert.equal(invokeLimiter(limiter, req).capturedErr, null);

        // 1 ms sebelum Slot 1 kedaluwarsa -> masih ditolak dengan Retry-After: 1
        fakeNow = 1_059_999;
        const almostExpired = invokeLimiter(limiter, req);
        assert.equal(almostExpired.capturedErr?.statusCode, 429);
        assert.equal(almostExpired.res.getHeader('Retry-After'), '1');

        // Tepat saat Slot 1 kedaluwarsa -> 1 slot terbuka, tapi Slot 2 masih aktif (sisa 50 detik)
        fakeNow = 1_060_000;
        assert.equal(invokeLimiter(limiter, req).capturedErr, null);

        const stillLimitedBySecondSlot = invokeLimiter(limiter, req);
        assert.equal(stillLimitedBySecondSlot.capturedErr?.statusCode, 429);
        assert.equal(stillLimitedBySecondSlot.res.getHeader('Retry-After'), '50');
    });

    it('menerapkan demoLimit lebih besar untuk akun is_demo', () => {
        const limiter = createRateLimiter({
            bucket: 'demo-check',
            windowMs: 60_000,
            regularLimit: 2,
            demoLimit: 4,
            cleanupIntervalMs: 0,
        });
        const demoReq = { user: { id: 'demo-1', is_demo: true } };

        for (let i = 0; i < 4; i += 1) {
            assert.equal(invokeLimiter(limiter, demoReq).capturedErr, null);
        }

        const blocked = invokeLimiter(limiter, demoReq);
        assert.equal(blocked.capturedErr?.statusCode, 429);
        assert.equal(blocked.capturedErr?.details?.limit, 4);
    });

    it('memisahkan kuota antar user dan antar bucket', () => {
        const bucketA = createRateLimiter({
            bucket: 'bucket-a',
            windowMs: 60_000,
            regularLimit: 1,
            cleanupIntervalMs: 0,
        });
        const bucketB = createRateLimiter({
            bucket: 'bucket-b',
            windowMs: 60_000,
            regularLimit: 1,
            cleanupIntervalMs: 0,
        });

        const userA = { user: { id: 'user-a', is_demo: false } };
        const userB = { user: { id: 'user-b', is_demo: false } };

        assert.equal(invokeLimiter(bucketA, userA).capturedErr, null);
        assert.equal(invokeLimiter(bucketA, userA).capturedErr?.statusCode, 429);

        // User berbeda di bucket yang sama tetap lolos
        assert.equal(invokeLimiter(bucketA, userB).capturedErr, null);
        // User sama di bucket berbeda tetap lolos
        assert.equal(invokeLimiter(bucketB, userA).capturedErr, null);
    });

    it('fallback ke req.ip jika req.user tidak ada', () => {
        const limiter = createRateLimiter({
            bucket: 'ip-fallback',
            windowMs: 60_000,
            regularLimit: 1,
            cleanupIntervalMs: 0,
        });

        assert.equal(invokeLimiter(limiter, { ip: '203.0.113.10' }).capturedErr, null);
        assert.equal(
            invokeLimiter(limiter, { ip: '203.0.113.10' }).capturedErr?.statusCode,
            429
        );
        assert.equal(invokeLimiter(limiter, { ip: '203.0.113.11' }).capturedErr, null);
    });

    it('mengosongkan counter saat reset() dipanggil', () => {
        const limiter = createRateLimiter({
            bucket: 'reset-test',
            windowMs: 60_000,
            regularLimit: 1,
            cleanupIntervalMs: 0,
        });
        const req = { user: { id: 'user-reset', is_demo: false } };

        assert.equal(invokeLimiter(limiter, req).capturedErr, null);
        assert.equal(invokeLimiter(limiter, req).capturedErr?.statusCode, 429);

        limiter.reset();
        assert.equal(invokeLimiter(limiter, req).capturedErr, null);
    });

    it('menjaga preset batas resmi (AI berat, aksi eksternal, dan polling)', () => {
        const cases = [
            {
                limiter: aiWorkflowRateLimiter,
                regularLimit: 5,
                demoLimit: 12,
                windowSeconds: 600,
            },
            {
                limiter: externalActionRateLimiter,
                regularLimit: 10,
                demoLimit: 20,
                windowSeconds: 300,
            },
            {
                limiter: pollingRateLimiter,
                regularLimit: 60,
                demoLimit: 120,
                windowSeconds: 60,
            },
        ];

        for (const c of cases) {
            const regReq = { user: { id: `preset-reg-${c.windowSeconds}`, is_demo: false } };
            for (let i = 0; i < c.regularLimit; i += 1) {
                assert.equal(invokeLimiter(c.limiter, regReq).capturedErr, null);
            }
            const regBlocked = invokeLimiter(c.limiter, regReq);
            assert.equal(regBlocked.capturedErr?.statusCode, 429);
            assert.equal(regBlocked.capturedErr?.details?.limit, c.regularLimit);
            assert.equal(regBlocked.capturedErr?.details?.window_seconds, c.windowSeconds);

            const demoReq = { user: { id: `preset-demo-${c.windowSeconds}`, is_demo: true } };
            for (let i = 0; i < c.demoLimit; i += 1) {
                assert.equal(invokeLimiter(c.limiter, demoReq).capturedErr, null);
            }
            const demoBlocked = invokeLimiter(c.limiter, demoReq);
            assert.equal(demoBlocked.capturedErr?.statusCode, 429);
            assert.equal(demoBlocked.capturedErr?.details?.limit, c.demoLimit);
            assert.equal(demoBlocked.capturedErr?.details?.window_seconds, c.windowSeconds);
        }
    });

    it('mempertahankan header Retry-After pada respons HTTP 429 melalui errorHandler', async () => {
        const app = express();
        const limiter = createRateLimiter({
            bucket: 'http-test',
            windowMs: 30_000,
            regularLimit: 1,
            cleanupIntervalMs: 0,
        });

        app.use((req, _res, next) => {
            req.user = { id: 'http-user-1', is_demo: false };
            next();
        });
        app.post('/limited', limiter, (_req, res) => {
            res.json({ success: true });
        });
        app.use(errorHandler);

        const { server, baseUrl } = await startTestServer(app);
        activeServer = server;

        const first = await fetch(`${baseUrl}/limited`, { method: 'POST' });
        assert.equal(first.status, 200);

        const second = await fetch(`${baseUrl}/limited`, { method: 'POST' });
        const body = await second.json();

        assert.equal(second.status, 429);
        assert.equal(body.success, false);
        assert.equal(body.error.code, 'RATE_LIMIT_EXCEEDED');
        assert.ok(Number(second.headers.get('retry-after')) >= 1);
    });
});