import { AppError } from '../utils/AppError.js';

/**
* Store bersama untuk melacak slot concurrency aktif per user
* serta kunci eksklusif (selalu maks 1) per aset/workflow.
*/
export function createConcurrencyStore() {
    /** @type {Map<string, number>} */
    const userCounts = new Map();
    /** @type {Set<string>} */
    const resourceLocks = new Set();

    return {
        userCounts,
        resourceLocks,
        reset() {
            userCounts.clear();
            resourceLocks.clear();
        },
    };
}

// Store default singleton untuk seluruh route backend saat runtime
export const defaultConcurrencyStore = createConcurrencyStore();

/**
* Factory function middleware penjaga concurrency.
* Wajib dipasang SETELAH requireAuth dan validateRequest agar:
* 1) req.user.id & req.user.is_demo sudah tersedia
* 2) Payload tidak valid tidak menghabiskan slot proses aktif
*/
export function createConcurrencyGuard({
    store = defaultConcurrencyStore,
    regularLimit = 1,
    demoLimit = 2,
    getLockKey = null,
    busyMessage = 'Proses lain sedang berjalan, tunggu sebentar',
    resourceBusyMessage = 'Proses pada aset atau alur kerja ini sedang berjalan, tunggu sebentar',
} = {}) {
    return (req, res, next) => {
        const userId = req.user?.id;
        if (!userId) {
            return next(
                new AppError(
                    'Identitas pengguna tidak ditemukan pada request. Pastikan requireAuth dipasang sebelum concurrencyGuard',
                    {
                        statusCode: 500,
                        code: 'AUTH_CONTEXT_MISSING',
                    }
                )
            );
        }

        const userKey = `user:${userId}`;
        const isDemo = Boolean(req.user.is_demo);
        const maxConcurrent = isDemo ? demoLimit : regularLimit;

        // 1. Hitung lockKey spesifik aset/workflow (opsional, selalu dikunci 1)
        let rawLockKey = null;
        if (typeof getLockKey === 'function') {
            try {
                rawLockKey = getLockKey(req);
            } catch (err) {
                return next(err);
            }
        }
        const fullLockKey = rawLockKey ? `${userKey}::${rawLockKey}` : null;

        // 2. Cek kunci eksklusif per aset/workflow terlebih dahulu (tanpa await -> atomik)
        if (fullLockKey && store.resourceLocks.has(fullLockKey)) {
            return next(
                new AppError(resourceBusyMessage, {
                    statusCode: 409,
                    code: 'RESOURCE_BUSY',
                })
            );
        }

        // 3. Cek total slot aktif per user
        const currentCount = store.userCounts.get(userKey) || 0;
        if (currentCount >= maxConcurrent) {
            return next(
                new AppError(busyMessage, {
                    statusCode: 409,
                    code: 'CONCURRENCY_LIMIT_EXCEEDED',
                    details: {
                        active_requests: currentCount,
                        max_concurrent: maxConcurrent,
                    },
                })
            );
        }

        // 4. Akuisisi slot & kunci
        store.userCounts.set(userKey, currentCount + 1);
        if (fullLockKey) {
            store.resourceLocks.add(fullLockKey);
        }

        // 5. Pastikan slot pasti dilepas tepat satu kali ketika HTTP response selesai/putus/error
        let released = false;
        const release = () => {
            if (released) return;
            released = true;

            const remaining = (store.userCounts.get(userKey) || 1) - 1;
            if (remaining <= 0) {
                store.userCounts.delete(userKey);
            } else {
                store.userCounts.set(userKey, remaining);
            }

            if (fullLockKey) {
                store.resourceLocks.delete(fullLockKey);
            }

            res.off('finish', release);
            res.off('close', release);
            res.off('error', release);
        };

        res.on('finish', release);
        res.on('close', release);
        res.on('error', release);

        try {
            return next();
        } catch (err) {
            release();
            return next(err);
        }
    };
}