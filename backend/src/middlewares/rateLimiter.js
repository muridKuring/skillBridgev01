import { AppError } from '../utils/AppError.js';

/**
* Factory function untuk rate limiter in-memory berbasis Sliding Window Log.
* Membaca identitas dari req.user (hasil requireAuth) tanpa query DB tambahan,
* dan fallback ke req.ip jika dipasang di route publik.
*/
export function createRateLimiter({
    windowMs,
    regularLimit,
    demoLimit = regularLimit,
    bucket = 'default',
    message,
    now = () => Date.now(),
    cleanupIntervalMs = 5 * 60 * 1000,
} = {}) {
    if (!Number.isFinite(windowMs) || windowMs <= 0) {
        throw new Error('rateLimiter: windowMs harus berupa angka positif');
    }
    if (!Number.isInteger(regularLimit) || regularLimit <= 0) {
        throw new Error('rateLimiter: regularLimit harus berupa bilangan bulat positif');
    }
    if (!Number.isInteger(demoLimit) || demoLimit <= 0) {
        throw new Error('rateLimiter: demoLimit harus berupa bilangan bulat positif');
    }

    /** @type {Map<string, number[]>} */
    const store = new Map();

    const pruneStaleEntries = () => {
        const cutoff = now() - windowMs;
        for (const [key, timestamps] of store.entries()) {
            const active = timestamps.filter((ts) => ts > cutoff);
            if (active.length === 0) {
                store.delete(key);
            } else {
                store.set(key, active);
            }
        }
    };

    let cleanupTimer = null;
    if (cleanupIntervalMs > 0) {
        cleanupTimer = setInterval(pruneStaleEntries, cleanupIntervalMs);
        // Agar timer pembersih tidak menghalangi Node.js/test runner keluar dengan bersih
        cleanupTimer.unref?.();
    }

    const middleware = (req, res, next) => {
        const currentTime = now();
        const cutoff = currentTime - windowMs;
        const isDemo = Boolean(req.user?.is_demo);
        const maxRequests = isDemo ? demoLimit : regularLimit;

        const identity = req.user?.id
            ? `user:${req.user.id}`
            : `ip:${req.ip || 'unknown'}`;
        const key = `${bucket}:${identity}`;

        const timestamps = store.get(key) || [];
        const active = timestamps.filter((ts) => ts > cutoff);

        if (active.length >= maxRequests) {
            const oldestInWindow = active[0];
            const retryAfterMs = Math.max(1, oldestInWindow + windowMs - currentTime);
            const retryAfterSeconds = Math.ceil(retryAfterMs / 1000);

            // Simpan hasil filter terbaru agar memori tetap ringkas
            store.set(key, active);

            res.set('Retry-After', String(retryAfterSeconds));

            const errorMessage =
                message ||
                `Terlalu banyak permintaan. Silakan tunggu ${retryAfterSeconds} detik sebelum mencoba lagi.`;

            return next(
                new AppError(errorMessage, {
                    statusCode: 429,
                    code: 'RATE_LIMIT_EXCEEDED',
                    details: {
                        bucket,
                        limit: maxRequests,
                        window_seconds: Math.round(windowMs / 1000),
                        retry_after_seconds: retryAfterSeconds,
                    },
                })
            );
        }

        active.push(currentTime);
        store.set(key, active);

        return next();
    };

    /** Reset seluruh counter (berguna untuk isolasi unit test). */
    middleware.reset = () => {
        store.clear();
    };

    /** Hentikan timer cleanup secara eksplisit bila diperlukan. */
    middleware.stopCleanup = () => {
        if (cleanupTimer) {
            clearInterval(cleanupTimer);
            cleanupTimer = null;
        }
    };

    return middleware;
}

// 1. Eksekusi AI Berat: POST /api/agent/workflows/* & revisi AI F1
export const aiWorkflowRateLimiter = createRateLimiter({
    bucket: 'ai-workflow',
    windowMs: 10 * 60 * 1000, // 10 menit
    regularLimit: 5,
    demoLimit: 12,
});

// 2. Aksi Eksternal: POST /api/executions/* (export, publish, kirim email)
export const externalActionRateLimiter = createRateLimiter({
    bucket: 'external-action',
    windowMs: 5 * 60 * 1000, // 5 menit
    regularLimit: 10,
    demoLimit: 20,
});

// 3. Endpoint Baca / Polling: GET /api/executions/ (dan polling lainnya)
export const pollingRateLimiter = createRateLimiter({
    bucket: 'polling',
    windowMs: 60 * 1000, // 1 menit
    regularLimit: 60,
    demoLimit: 120,
});