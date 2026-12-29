import { describe, it, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { EventEmitter } from 'node:events';
import express from 'express';
import {
    createConcurrencyGuard,
    createConcurrencyStore,
} from '../src/middlewares/concurrencyGuard.js';
import { errorHandler } from '../src/middlewares/errorHandler.js';
import { AppError } from '../src/utils/AppError.js';

function invokeGuard(middleware, req) {
    const res = new EventEmitter();
    let capturedErr = 'NOT_CALLED';

    middleware(req, res, (err) => {
        capturedErr = err ?? null;
    });

    return { res, capturedErr };
}

function assertNoListenersLeft(res) {
    assert.equal(res.listenerCount('finish'), 0);
    assert.equal(res.listenerCount('close'), 0);
    assert.equal(res.listenerCount('error'), 0);
}

function startTestServer(app) {
    return new Promise((resolve) => {
        const server = app.listen(0, '127.0.0.1', () => {
            const { port } = server.address();
            resolve({ server, baseUrl: `http://127.0.0.1:${port}` });
        });
    });
}

describe('concurrencyGuard Middleware', () => {
    let activeServer = null;

    afterEach(() => {
        if (activeServer) {
            activeServer.closeAllConnections?.();
            activeServer.close();
            activeServer = null;
        }
    });

    it('menolak dengan 500 AUTH_CONTEXT_MISSING jika req.user.id tidak tersedia', () => {
        const store = createConcurrencyStore();
        const guard = createConcurrencyGuard({ store });

        const { res, capturedErr } = invokeGuard(guard, {});
        assert.equal(capturedErr?.statusCode, 500);
        assert.equal(capturedErr?.code, 'AUTH_CONTEXT_MISSING');
        assertNoListenersLeft(res);
    });

    it('membatasi akun reguler maksimal 1 request aktif lalu melepas slot saat finish', () => {
        const store = createConcurrencyStore();
        const guard = createConcurrencyGuard({ store });
        const req = { user: { id: 'reg-1', is_demo: false } };

        const first = invokeGuard(guard, req);
        assert.equal(first.capturedErr, null);
        assert.equal(store.userCounts.get('user:reg-1'), 1);

        const second = invokeGuard(guard, req);
        assert.equal(second.capturedErr?.statusCode, 409);
        assert.equal(second.capturedErr?.code, 'CONCURRENCY_LIMIT_EXCEEDED');
        assert.equal(
            second.capturedErr?.message,
            'Proses lain sedang berjalan, tunggu sebentar'
        );
        assert.deepEqual(second.capturedErr?.details, {
            active_requests: 1,
            max_concurrent: 1,
        });
        assertNoListenersLeft(second.res);

        first.res.emit('finish');
        assert.equal(store.userCounts.has('user:reg-1'), false);
        assertNoListenersLeft(first.res);

        const third = invokeGuard(guard, req);
        assert.equal(third.capturedErr, null);
        third.res.emit('finish');
    });

    it('mengizinkan akun demo maksimal 2 request paralel untuk aset/workflow berbeda', () => {
        const store = createConcurrencyStore();
        const guard = createConcurrencyGuard({
            store,
            getLockKey: (req) => req.lockKey,
        });

        const first = invokeGuard(guard, {
            user: { id: 'demo-1', is_demo: true },
            lockKey: 'workflow:skill-opportunity',
        });
        const second = invokeGuard(guard, {
            user: { id: 'demo-1', is_demo: true },
            lockKey: 'workflow:business-plan',
        });

        assert.equal(first.capturedErr, null);
        assert.equal(second.capturedErr, null);
        assert.equal(store.userCounts.get('user:demo-1'), 2);

        const third = invokeGuard(guard, {
            user: { id: 'demo-1', is_demo: true },
            lockKey: 'workflow:business-assets',
        });
        assert.equal(third.capturedErr?.statusCode, 409);
        assert.equal(third.capturedErr?.code, 'CONCURRENCY_LIMIT_EXCEEDED');
        assert.deepEqual(third.capturedErr?.details, {
            active_requests: 2,
            max_concurrent: 2,
        });

        first.res.emit('finish');
        assert.equal(store.userCounts.get('user:demo-1'), 1);

        const fourth = invokeGuard(guard, {
            user: { id: 'demo-1', is_demo: true },
            lockKey: 'workflow:business-assets',
        });
        assert.equal(fourth.capturedErr, null);

        second.res.emit('finish');
        fourth.res.emit('finish');
        assert.equal(store.userCounts.size, 0);
        assert.equal(store.resourceLocks.size, 0);
    });

    it('mengunci 1 proses per aset/workflow yang sama (RESOURCE_BUSY) meski akun demo', () => {
        const store = createConcurrencyStore();
        const guard = createConcurrencyGuard({
            store,
            getLockKey: (req) => `asset-revision:${req.assetId}`,
        });

        const first = invokeGuard(guard, {
            user: { id: 'demo-lock', is_demo: true },
            assetId: 'asset-111',
        });
        assert.equal(first.capturedErr, null);

        // Aset sama ditolak 409 RESOURCE_BUSY meski total slot demo masih 1/2
        const sameAsset = invokeGuard(guard, {
            user: { id: 'demo-lock', is_demo: true },
            assetId: 'asset-111',
        });
        assert.equal(sameAsset.capturedErr?.statusCode, 409);
        assert.equal(sameAsset.capturedErr?.code, 'RESOURCE_BUSY');

        // Aset berbeda tetap diizinkan (slot demo menjadi 2/2)
        const otherAsset = invokeGuard(guard, {
            user: { id: 'demo-lock', is_demo: true },
            assetId: 'asset-222',
        });
        assert.equal(otherAsset.capturedErr, null);

        // Setelah asset-111 selesai, kuncinya langsung terbuka lagi
        first.res.emit('finish');
        const retryFirstAsset = invokeGuard(guard, {
            user: { id: 'demo-lock', is_demo: true },
            assetId: 'asset-111',
        });
        assert.equal(retryFirstAsset.capturedErr, null);

        otherAsset.res.emit('finish');
        retryFirstAsset.res.emit('finish');
        assert.equal(store.userCounts.size, 0);
        assert.equal(store.resourceLocks.size, 0);
    });

    it('melepas slot tepat satu kali meski close, error, dan finish terpicu beruntun', () => {
        const store = createConcurrencyStore();
        const guard = createConcurrencyGuard({ store });
        const req = { user: { id: 'demo-idempotent', is_demo: true } };

        const first = invokeGuard(guard, req);
        const second = invokeGuard(guard, req);
        assert.equal(store.userCounts.get('user:demo-idempotent'), 2);

        // 1. Koneksi putus ('close') lebih dulu -> slot lepas 1x & semua listener dibersihkan
        first.res.emit('close');
        first.res.emit('finish');
        assertNoListenersLeft(first.res);

        // Karena listener 'error' sudah dilepas, EventEmitter melempar objek Error tersebut kembali
        assert.throws(
            () => first.res.emit('error', new Error('Socket error after close')),
            { message: 'Socket error after close' }
        );

        // Slot request kedua TIDAK boleh ikut terkurangi
        assert.equal(store.userCounts.get('user:demo-idempotent'), 1);

        // 2. Uji juga saat 'error' terpicu PERTAMA kali ketika listener masih terpasang
        second.res.emit('error', new Error('Socket error mid-flight'));
        second.res.emit('close');
        second.res.emit('finish');
        assert.equal(store.userCounts.size, 0);
        assertNoListenersLeft(second.res);
    });

    it('melepas slot dan meneruskan error jika next() melempar error sinkron', () => {
        const store = createConcurrencyStore();
        const guard = createConcurrencyGuard({
            store,
            getLockKey: () => 'workflow:sync-boom',
        });
        const req = { user: { id: 'reg-sync', is_demo: false } };
        const res = new EventEmitter();

        let calls = 0;
        let forwardedErr = null;

        guard(req, res, (err) => {
            calls += 1;
            if (!err) {
                throw new Error('Boom sync');
            }
            forwardedErr = err;
        });

        assert.equal(calls, 2);
        assert.equal(forwardedErr?.message, 'Boom sync');
        assert.equal(store.userCounts.size, 0);
        assert.equal(store.resourceLocks.size, 0);
        assertNoListenersLeft(res);
    });

    it('meneruskan error dari getLockKey tanpa mengotori store', () => {
        const store = createConcurrencyStore();
        const guard = createConcurrencyGuard({
            store,
            getLockKey: () => {
                throw new Error('Lock key gagal');
            },
        });

        const { res, capturedErr } = invokeGuard(guard, {
            user: { id: 'reg-key-err', is_demo: false },
        });

        assert.equal(capturedErr?.message, 'Lock key gagal');
        assert.equal(store.userCounts.size, 0);
        assert.equal(store.resourceLocks.size, 0);
        assertNoListenersLeft(res);
    });

    it('membagikan store lintas middleware (simulasi agentRoutes + executionRoutes)', () => {
        const sharedStore = createConcurrencyStore();
        const aiGuard = createConcurrencyGuard({
            store: sharedStore,
            getLockKey: () => 'workflow:business-plan',
        });
        const execGuard = createConcurrencyGuard({ store: sharedStore });

        // Akun reguler: sedang jalan AI -> aksi eksternal harus tertahan 409
        const regReq = { user: { id: 'shared-reg', is_demo: false } };
        const regAi = invokeGuard(aiGuard, regReq);
        assert.equal(regAi.capturedErr, null);
        const regExec = invokeGuard(execGuard, regReq);
        assert.equal(regExec.capturedErr?.statusCode, 409);
        assert.equal(regExec.capturedErr?.code, 'CONCURRENCY_LIMIT_EXCEEDED');
        regAi.res.emit('finish');

        // Akun demo: 1 AI + 1 eksekusi eksternal boleh paralel, request ke-3 ditolak 409
        const demoReq = { user: { id: 'shared-demo', is_demo: true } };
        const demoAi = invokeGuard(aiGuard, demoReq);
        const demoExec = invokeGuard(execGuard, demoReq);
        assert.equal(demoAi.capturedErr, null);
        assert.equal(demoExec.capturedErr, null);

        const demoThird = invokeGuard(execGuard, demoReq);
        assert.equal(demoThird.capturedErr?.statusCode, 409);
        assert.equal(demoThird.capturedErr?.code, 'CONCURRENCY_LIMIT_EXCEEDED');

        sharedStore.reset();
        assert.equal(sharedStore.userCounts.size, 0);
        assert.equal(sharedStore.resourceLocks.size, 0);
    });

    it('melepas slot otomatis di HTTP nyata saat proses AI gagal async (timeout/error)', async () => {
        const store = createConcurrencyStore();
        const guard = createConcurrencyGuard({
            store,
            getLockKey: () => 'workflow:business-assets',
        });

        let resolveStarted;
        const started = new Promise((resolve) => {
            resolveStarted = resolve;
        });
        let rejectFirst;
        const pendingAiJob = new Promise((_, reject) => {
            rejectFirst = reject;
        });
        let attempt = 0;

        const app = express();
        app.use((req, _res, next) => {
            req.user = { id: 'http-reg-1', is_demo: false };
            next();
        });
        app.post('/simulate-ai', guard, (_req, res, next) => {
            attempt += 1;
            if (attempt === 1) {
                resolveStarted();
                pendingAiJob.catch(next);
                return;
            }
            return res.json({ success: true, attempt });
        });
        app.use(errorHandler);

        const { server, baseUrl } = await startTestServer(app);
        activeServer = server;

        // 1. Request pertama masuk dan menahan slot
        const req1Promise = fetch(`${baseUrl}/simulate-ai`, { method: 'POST' });
        await started;

        // 2. Request kedua masuk saat slot masih terpakai -> wajib 409
        const req2 = await fetch(`${baseUrl}/simulate-ai`, { method: 'POST' });
        assert.equal(req2.status, 409);

        // 3. Simulasikan Gemini API timeout (error diteruskan ke errorHandler -> finish -> release)
        rejectFirst(
            new AppError('Gemini API timeout', {
                statusCode: 504,
                code: 'AI_TIMEOUT',
            })
        );
        const req1 = await req1Promise;
        assert.equal(req1.status, 504);

        // 4. Request ketiga wajib lolos (akun tidak pernah terkunci selamanya)
        const req3 = await fetch(`${baseUrl}/simulate-ai`, { method: 'POST' });
        const req3Body = await req3.json();
        assert.equal(req3.status, 200);
        assert.equal(req3Body.attempt, 2);
        assert.equal(store.userCounts.size, 0);
        assert.equal(store.resourceLocks.size, 0);
    });
});