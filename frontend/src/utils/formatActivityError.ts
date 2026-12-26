const MAX_ERROR_PREVIEW = 300;

function truncateErrorText(text: string): string {
    const normalized = text.replace(/\s+/g, ' ').trim();
    if (!normalized) return '';
    return normalized.length > MAX_ERROR_PREVIEW
        ? `${normalized.slice(0, MAX_ERROR_PREVIEW - 1)}…`
        : normalized;
}

function parsePositiveStatusCode(code: unknown): number | null {
    if (code === null || code === undefined || code === '') return null;
    const parsed = Number(code);
    return Number.isFinite(parsed) && parsed > 0 ? parsed : null;
}

function mapStructuredError(params: {
    code?: unknown;
    status?: unknown;
    message?: unknown;
}): string {
    const numericCode = parsePositiveStatusCode(params.code);
    const upperStatus =
        typeof params.status === 'string' ? params.status.trim().toUpperCase() : '';
    const cleanMsg =
        typeof params.message === 'string' ? truncateErrorText(params.message) : '';
    const combined = `${upperStatus} ${cleanMsg}`.toLowerCase();

    if (
        numericCode === 401 ||
        numericCode === 403 ||
        upperStatus === 'UNAUTHENTICATED' ||
        upperStatus === 'PERMISSION_DENIED' ||
        /api\s*key|unauthenticated|permission denied/.test(combined)
    ) {
        return 'Autentikasi ke layanan AI ditolak. Periksa konfigurasi API key di server.';
    }

    if (
        numericCode === 429 ||
        upperStatus === 'RESOURCE_EXHAUSTED' ||
        /quota|rate limit|resource exhausted|too many requests/.test(combined)
    ) {
        return 'Batas kuota atau laju permintaan AI tercapai sementara (429). Silakan tunggu sebentar lalu coba lagi.';
    }

    if (
        numericCode === 503 ||
        upperStatus === 'UNAVAILABLE' ||
        /overloaded|high demand|temporarily unavailable|service unavailable/.test(combined)
    ) {
        return 'Layanan AI sedang sibuk sementara (503). Silakan coba beberapa saat lagi.';
    }

    if (
        numericCode === 504 ||
        upperStatus === 'DEADLINE_EXCEEDED' ||
        /timeout|timed out|deadline exceeded/.test(combined)
    ) {
        return 'Waktu tunggu ke layanan AI habis (504). Silakan coba lagi.';
    }

    if (numericCode === 404 || upperStatus === 'NOT_FOUND') {
        return 'Model atau layanan AI tidak ditemukan (404).';
    }

    if (numericCode === 500 || upperStatus === 'INTERNAL') {
        return 'Terjadi gangguan internal pada layanan AI (500). Silakan coba beberapa saat lagi.';
    }

    if (numericCode === 400 || upperStatus === 'INVALID_ARGUMENT') {
        return cleanMsg
            ? `Permintaan ke layanan AI tidak valid (400): ${cleanMsg}`
            : 'Permintaan ke layanan AI tidak valid (400).';
    }

    if (cleanMsg) {
        return numericCode ? `Gagal (${numericCode}): ${cleanMsg}` : cleanMsg;
    }

    if (numericCode || upperStatus) {
        const tag = [numericCode, upperStatus].filter(Boolean).join(' ');
        return `Terjadi gangguan pada layanan AI (${tag}). Silakan coba lagi.`;
    }

    return 'Terjadi gangguan saat menjalankan langkah agen. Silakan coba lagi.';
}

function tryParseJson(candidate: string): unknown {
    try {
        return JSON.parse(candidate) as unknown;
    } catch {
        return null;
    }
}

function parseStructuredErrorValue(parsed: unknown, depth = 0): string | null {
    if (depth > 2 || parsed === null || parsed === undefined) return null;

    if (Array.isArray(parsed)) {
        const issues = parsed
            .filter(
                (item): item is Record<string, unknown> =>
                    item !== null &&
                    typeof item === 'object' &&
                    typeof (item as Record<string, unknown>).message === 'string',
            )
            .map((item) => {
                const path =
                    Array.isArray(item.path) && item.path.length > 0
                        ? item.path.map(String).join('.')
                        : '';
                const msg = truncateErrorText(String(item.message));
                return path ? `${path}: ${msg}` : msg;
            })
            .filter(Boolean);

        if (issues.length === 0) return null;
        return truncateErrorText(`Validasi data tidak sesuai: ${issues.join('; ')}`);
    }

    if (typeof parsed !== 'object') return null;

    const root = parsed as Record<string, unknown>;
    const inner =
        root.error && typeof root.error === 'object' && !Array.isArray(root.error)
            ? (root.error as Record<string, unknown>)
            : root;

    const hasErrorShape =
        Boolean(root.error) ||
        'message' in inner ||
        'status' in inner ||
        'code' in inner ||
        'detail' in inner ||
        'error_description' in inner;

    if (!hasErrorShape) return null;

    const rawMessage =
        typeof inner.message === 'string'
            ? inner.message
            : typeof root.error === 'string'
                ? root.error
                : typeof inner.detail === 'string'
                    ? inner.detail
                    : typeof inner.error_description === 'string'
                        ? inner.error_description
                        : '';

    const trimmedMsg = rawMessage.trim();
    if (trimmedMsg.startsWith('{') || trimmedMsg.startsWith('[')) {
        const nested = tryParseJson(trimmedMsg);
        if (nested !== null) {
            const unwrapped = parseStructuredErrorValue(nested, depth + 1);
            if (unwrapped) return unwrapped;
        }
    }

    return mapStructuredError({
        code: inner.code ?? root.code ?? root.statusCode,
        status: inner.status ?? root.status,
        message: rawMessage,
    });
}

/**
* Mengubah error_detail mentah dari server (termasuk JSON Gemini API atau ZodError)
* menjadi pesan Bahasa Indonesia yang aman dan mudah dibaca di UI.
*/
export function formatActivityError(
    raw: string | null | undefined,
): string | null {
    if (!raw) return null;
    const trimmed = raw.trim();
    if (!trimmed) return null;

    if (trimmed.startsWith('{') || trimmed.startsWith('[')) {
        const parsed = tryParseJson(trimmed);
        if (parsed !== null) {
            return (
                parseStructuredErrorValue(parsed) ??
                'Terjadi gangguan saat menjalankan langkah agen. Silakan coba lagi.'
            );
        }
    }

    const firstBrace = trimmed.indexOf('{');
    const lastBrace = trimmed.lastIndexOf('}');
    if (firstBrace !== -1 && lastBrace > firstBrace) {
        const parsed = tryParseJson(trimmed.slice(firstBrace, lastBrace + 1));
        if (parsed !== null) {
            const formatted = parseStructuredErrorValue(parsed);
            if (formatted) return formatted;
        }
    }

    const firstBracket = trimmed.indexOf('[');
    const lastBracket = trimmed.lastIndexOf(']');
    if (firstBracket !== -1 && lastBracket > firstBracket) {
        const parsed = tryParseJson(trimmed.slice(firstBracket, lastBracket + 1));
        if (parsed !== null) {
            const formatted = parseStructuredErrorValue(parsed);
            if (formatted) return formatted;
        }
    }

    if (trimmed.startsWith('{') || /\{\s*"error"\s*:/.test(trimmed)) {
        const codeMatch = trimmed.match(/"code"\s*:\s*(\d{3})/);
        const statusMatch = trimmed.match(/"status"\s*:\s*"([A-Z_]+)"/);
        const messageMatch = trimmed.match(/"message"\s*:\s*"((?:\\.|[^"\\])*)"/);
        if (codeMatch || statusMatch || messageMatch) {
            return mapStructuredError({
                code: codeMatch ? Number(codeMatch[1]) : undefined,
                status: statusMatch ? statusMatch[1] : undefined,
                message: messageMatch ? messageMatch[1].replace(/\\"/g, '"') : '',
            });
        }
    }

    return truncateErrorText(trimmed);
}