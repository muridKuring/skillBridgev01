import { wrapUntrustedExternalData } from '../prompts/systemPrompts.js';

const TAVILY_SEARCH_ENDPOINT = 'https://api.tavily.com/search';
const DEFAULT_TIMEOUT_MS = 10000;

/**
* Mengeksekusi pencarian data pasar melalui Tavily REST API.
* Jika API key belum diisi, kuota habis, atau jaringan gagal, fungsi ini tidak melempar
* error fatal melainkan mengembalikan fallback terstruktur berlabel ESTIMASI.
*/
export async function executeMarketSearch({
    query,
    maxResults = 5,
    tavilyApiKey,
    fetchFn = globalThis.fetch,
}) {
    const hasValidKey =
        typeof tavilyApiKey === 'string' &&
        tavilyApiKey.trim().length > 0 &&
        !tavilyApiKey.startsWith('placeholder');

    if (!hasValidKey) {
        const fallbackPayload = {
            status: 'ESTIMASI_ONLY',
            reason: 'TAVILY_API_KEY belum dikonfigurasi dengan kunci aktif.',
            instruction:
                'Gunakan pengetahuan umum yang realistis untuk pasar Indonesia dan WAJIB beri label [ESTIMASI] pada seluruh angka harga atau ukuran pasar.',
        };

        return {
            query,
            is_estimate_fallback: true,
            sources: [],
            wrapped_context: wrapUntrustedExternalData(fallbackPayload, 'tavily_fallback'),
        };
    }

    try {
        const response = await fetchFn(TAVILY_SEARCH_ENDPOINT, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                Authorization: `Bearer ${tavilyApiKey}`,
            },
            body: JSON.stringify({
                api_key: tavilyApiKey,
                query,
                search_depth: 'basic',
                max_results: Math.min(Math.max(Number(maxResults) || 5, 1), 8),
                include_answer: true,
            }),
            signal: AbortSignal.timeout(DEFAULT_TIMEOUT_MS),
        });

        if (!response.ok) {
            throw new Error(`Tavily HTTP ${response.status}: ${response.statusText}`);
        }

        const data = await response.json();
        const rawResults = Array.isArray(data?.results) ? data.results : [];

        const sources = rawResults
            .filter((item) => item && typeof item.url === 'string' && item.url.startsWith('http'))
            .map((item) => ({
                title: String(item.title || 'Sumber Pasar').trim(),
                url: item.url.trim(),
                snippet: String(item.content || '').trim().slice(0, 500),
            }));

        if (sources.length === 0) {
            const emptyFallback = {
                status: 'ESTIMASI_ONLY',
                reason: 'Pencarian tidak menemukan sumber URL yang relevan.',
                instruction:
                    'Wajib tandai seluruh angka harga atau tren dengan label [ESTIMASI] dan jelaskan asumsinya.',
            };

            return {
                query,
                is_estimate_fallback: true,
                sources: [],
                wrapped_context: wrapUntrustedExternalData(emptyFallback, 'tavily_empty_fallback'),
            };
        }

        const untrustedPayload = {
            query,
            summary_answer: typeof data?.answer === 'string' ? data.answer : null,
            results: sources,
        };

        return {
            query,
            is_estimate_fallback: false,
            sources,
            wrapped_context: wrapUntrustedExternalData(untrustedPayload, 'tavily_search'),
        };
    } catch (error) {
        const errorFallback = {
            status: 'ESTIMASI_ONLY',
            reason: `Gagal menghubungi layanan riset pasar: ${error?.message || 'Unknown error'}`,
            instruction:
                'Layanan riset web sedang tidak tersedia. Gunakan rentang harga yang masuk akal untuk pemula di Indonesia dan WAJIB beri label [ESTIMASI].',
        };

        return {
            query,
            is_estimate_fallback: true,
            sources: [],
            wrapped_context: wrapUntrustedExternalData(errorFallback, 'tavily_error_fallback'),
        };
    }
}