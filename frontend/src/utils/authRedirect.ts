const GUEST_PATHS = new Set(['/login', '/daftar', '/register']);

function normalizePathname(raw: string): string {
    const cleaned = raw.replace(/\/+$/, '');
    return cleaned || '/';
}

function validateInternalPath(candidate: string, fallback: string): string {
    const trimmed = candidate.trim();
    if (!trimmed.startsWith('/') || trimmed.startsWith('//') || trimmed.includes('\\')) {
        return fallback;
    }
    const pathOnly = trimmed.split(/[?#]/, 1)[0] ?? '';
    if (!pathOnly || GUEST_PATHS.has(normalizePathname(pathOnly))) {
        return fallback;
    }
    return trimmed;
}

/**
* Membaca lokasi tujuan pasca login dari location.state.from secara aman.
* Hanya mengizinkan path internal aplikasi non-guest.
*/
export function getSafeRedirectTarget(
    state: unknown,
    fallback = '/dashboard',
): string {
    if (!state || typeof state !== 'object' || !('from' in state)) {
        return fallback;
    }

    const from = (state as { from?: unknown }).from;
    if (typeof from === 'string') {
        return validateInternalPath(from, fallback);
    }

    if (from && typeof from === 'object') {
        const loc = from as {
            pathname?: unknown;
            search?: unknown;
            hash?: unknown;
        };
        if (typeof loc.pathname !== 'string') {
            return fallback;
        }
        const search =
            typeof loc.search === 'string' && loc.search.startsWith('?')
                ? loc.search
                : '';
        const hash =
            typeof loc.hash === 'string' && loc.hash.startsWith('#')
                ? loc.hash
                : '';
        return validateInternalPath(`${loc.pathname}${search}${hash}`, fallback);
    }

    return fallback;
}