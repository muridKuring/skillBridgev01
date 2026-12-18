import { supabase } from '../lib/supabase';
import { getApiErrorMessage } from '../constants/labels';

const rawBaseUrl = import.meta.env.VITE_API_URL?.trim() || 'http://localhost:5000/api';
export const API_BASE_URL = rawBaseUrl.replace(/\/+$/, '');

export class ApiError extends Error {
    readonly status: number;
    readonly code: string;
    readonly details: unknown;

    constructor(params: {
        status: number;
        code: string;
        message: string;
        details?: unknown;
    }) {
        super(params.message);
        this.name = 'ApiError';
        this.status = params.status;
        this.code = params.code;
        this.details = params.details ?? null;
    }
}

export interface ApiRequestOptions {
    method?: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';
    body?: unknown;
    params?: Record<string, string | number | boolean | null | undefined>;
    headers?: Record<string, string>;
    accessToken?: string;
    auth?: boolean;
    signal?: AbortSignal;
}

interface ApiEnvelope<T> {
    success?: boolean;
    data?: T;
    message?: string;
    error?: {
        code?: string;
        message?: string;
        details?: unknown;
    };
}

function buildUrl(
    path: string,
    params?: ApiRequestOptions['params'],
): string {
    const normalizedPath = path.startsWith('/') ? path : `/${path}`;
    const url = new URL(`${API_BASE_URL}${normalizedPath}`);

    if (params) {
        for (const [key, value] of Object.entries(params)) {
            if (value !== undefined && value !== null && value !== '') {
                url.searchParams.set(key, String(value));
            }
        }
    }

    return url.toString();
}

function statusFallbackCode(status: number): string {
    if (status === 401) return 'UNAUTHORIZED';
    if (status === 403) return 'FORBIDDEN';
    if (status === 404) return 'NOT_FOUND';
    if (status === 429) return 'DAILY_EMAIL_LIMIT_EXCEEDED';
    if (status >= 400 && status < 500) return 'VALIDATION_ERROR';
    return 'INTERNAL_SERVER_ERROR';
}

export async function apiRequest<T>(
    path: string,
    options: ApiRequestOptions = {},
): Promise<T> {
    const {
        method = 'GET',
        body,
        params,
        headers = {},
        accessToken,
        auth = true,
        signal,
    } = options;

    const requestHeaders = new Headers(headers);
    requestHeaders.set('Accept', 'application/json');

    if (auth) {
        let token = accessToken;
        if (!token) {
            const { data } = await supabase.auth.getSession();
            token = data.session?.access_token;
        }
        if (token) {
            requestHeaders.set('Authorization', `Bearer ${token}`);
        }
    }

    let serializedBody: BodyInit | undefined;
    if (body !== undefined) {
        requestHeaders.set('Content-Type', 'application/json');
        serializedBody = JSON.stringify(body);
    }

    let response: Response;
    try {
        response = await fetch(buildUrl(path, params), {
            method,
            headers: requestHeaders,
            body: serializedBody,
            signal,
        });
    } catch (err) {
        if (err instanceof DOMException && err.name === 'AbortError') {
            throw err;
        }
        throw new ApiError({
            status: 0,
            code: 'NETWORK_ERROR',
            message: getApiErrorMessage('NETWORK_ERROR'),
            details: err instanceof Error ? err.message : err,
        });
    }

    if (response.status === 204) {
        return undefined as T;
    }

    const payload: ApiEnvelope<T> | null = await response
        .json()
        .then((data) => data as ApiEnvelope<T>)
        .catch(() => null);

    if (!response.ok) {
        const code = payload?.error?.code || statusFallbackCode(response.status);
        throw new ApiError({
            status: response.status,
            code,
            message: getApiErrorMessage(code, payload?.error?.message),
            details: payload?.error?.details ?? null,
        });
    }

    if (payload && typeof payload === 'object' && 'data' in payload) {
        return payload.data as T;
    }

    return payload as T;
}

export const api = {
    get: <T>(path: string, options?: Omit<ApiRequestOptions, 'method' | 'body'>) =>
        apiRequest<T>(path, { ...options, method: 'GET' }),
    post: <T>(
        path: string,
        body?: unknown,
        options?: Omit<ApiRequestOptions, 'method' | 'body'>,
    ) => apiRequest<T>(path, { ...options, method: 'POST', body }),
    put: <T>(
        path: string,
        body?: unknown,
        options?: Omit<ApiRequestOptions, 'method' | 'body'>,
    ) => apiRequest<T>(path, { ...options, method: 'PUT', body }),
    patch: <T>(
        path: string,
        body?: unknown,
        options?: Omit<ApiRequestOptions, 'method' | 'body'>,
    ) => apiRequest<T>(path, { ...options, method: 'PATCH', body }),
    delete: <T>(
        path: string,
        options?: Omit<ApiRequestOptions, 'method' | 'body'>,
    ) => apiRequest<T>(path, { ...options, method: 'DELETE' }),
};