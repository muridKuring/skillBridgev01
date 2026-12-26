import { Buffer } from 'node:buffer';
import { supabaseAdmin } from '../config/supabase.js';
import { AppError } from '../utils/AppError.js';

export const STORAGE_BUCKETS = Object.freeze({
    PRIVATE_EXPORTS: 'exported-assets',
    PUBLIC_PORTFOLIOS: 'published-portfolios',
});

function sanitizePathSegment(value, fallback = 'item') {
    const cleaned = String(value || '')
        .trim()
        .replace(/[^a-zA-Z0-9_-]/g, '');
    return cleaned.length > 0 ? cleaned : fallback;
}

export function buildAssetStoragePath({
    userId,
    assetId,
    versionNumber = 1,
    extension,
    timestamp = Date.now(),
}) {
    const safeUserId = sanitizePathSegment(userId, 'unknown-user');
    const safeAssetId = sanitizePathSegment(assetId, 'asset');
    const safeVersion = Math.max(1, Number(versionNumber) || 1);
    const safeExt = sanitizePathSegment(extension, 'bin').toLowerCase();

    return `${safeUserId}/${safeAssetId}-v${safeVersion}-${timestamp}.${safeExt}`;
}

/**
 * Membentuk nama file unduhan yang aman & konsisten (contoh: portofolio-v1.html, proposal-v2.pdf).
 * Hanya menerima nilai format terkontrol dan versi integer >= 1 untuk mencegah header injection.
 */
export function buildExportFilename({ format, assetType, versionNumber = 1 }) {
    const rawFormat = String(format || '').trim().toLowerCase();
    const ext =
        rawFormat === 'html' || rawFormat === 'htm'
            ? 'html'
            : rawFormat === 'pdf'
                ? 'pdf'
                : assetType === 'portfolio_html'
                    ? 'html'
                    : 'pdf';
    const baseName = ext === 'html' ? 'portofolio' : 'proposal';
    const parsedVersion = Number.parseInt(String(versionNumber ?? 1), 10);
    const safeVersion =
        Number.isFinite(parsedVersion) && parsedVersion >= 1 ? parsedVersion : 1;

    return `${baseName}-v${safeVersion}.${ext}`;
}

export function createStorageService({
    db = supabaseAdmin,
    privateBucket = STORAGE_BUCKETS.PRIVATE_EXPORTS,
    publicBucket = STORAGE_BUCKETS.PUBLIC_PORTFOLIOS,
    defaultSignedUrlTtlSeconds = 3600,
} = {}) {
    /**
    * Membuat Signed URL sementara untuk file di bucket privat (exported-assets).
    * Jika options.download diisi nama file, Supabase menyetel Content-Disposition: attachment.
    */
    async function createPrivateSignedUrl(
        storagePath,
        expiresInSeconds = defaultSignedUrlTtlSeconds,
        options = {}
    ) {
        if (!storagePath) {
            throw new AppError('Path berkas di storage wajib diisi', {
                statusCode: 400,
                code: 'STORAGE_PATH_REQUIRED',
            });
        }

        const downloadOption =
            typeof options?.download === 'string' && options.download.trim().length > 0
                ? options.download.trim()
                : options?.download === true
                    ? true
                    : undefined;

        const { data, error } =
            downloadOption !== undefined
                ? await db.storage
                    .from(privateBucket)
                    .createSignedUrl(storagePath, expiresInSeconds, {
                        download: downloadOption,
                    })
                : await db.storage
                    .from(privateBucket)
                    .createSignedUrl(storagePath, expiresInSeconds);

        if (error || !data?.signedUrl) {
            throw new AppError('Gagal membuat tautan unduhan sementara (Signed URL)', {
                statusCode: 500,
                code: 'SIGNED_URL_ERROR',
                details: error?.message ?? null,
            });
        }

        return {
            bucket: privateBucket,
            path: storagePath,
            signedUrl: data.signedUrl,
            expiresInSeconds,
            ...(typeof downloadOption === 'string'
                ? { filename: downloadOption }
                : {}),
        };
    }

    /**
    * Mengunggah buffer berkas (PDF atau HTML unduhan) ke bucket privat
    * dan langsung menghasilkan Signed URL untuk diunduh pengguna.
    */
    async function uploadPrivateExport({
        userId,
        assetId,
        versionNumber = 1,
        fileBuffer,
        extension,
        contentType,
        signedUrlTtlSeconds = defaultSignedUrlTtlSeconds,
        timestamp = Date.now(),
        downloadFilename,
    }) {
        if (!Buffer.isBuffer(fileBuffer) || fileBuffer.length === 0) {
            throw new AppError('Buffer berkas ekspor tidak boleh kosong', {
                statusCode: 400,
                code: 'INVALID_EXPORT_BUFFER',
            });
        }

        const storagePath = buildAssetStoragePath({
            userId,
            assetId,
            versionNumber,
            extension,
            timestamp,
        });

        const { error: uploadErr } = await db.storage
            .from(privateBucket)
            .upload(storagePath, fileBuffer, {
                contentType,
                upsert: true,
            });

        if (uploadErr) {
            throw new AppError('Gagal mengunggah berkas ekspor ke Supabase Storage', {
                statusCode: 500,
                code: 'STORAGE_UPLOAD_ERROR',
                details: uploadErr.message,
            });
        }

        const signedInfo = await createPrivateSignedUrl(
            storagePath,
            signedUrlTtlSeconds,
            downloadFilename ? { download: downloadFilename } : {}
        );

        return {
            bucket: privateBucket,
            path: storagePath,
            signedUrl: signedInfo.signedUrl,
            expiresInSeconds: signedUrlTtlSeconds,
            ...(signedInfo.filename ? { filename: signedInfo.filename } : {}),
        };
    }

    /**
    * Mengunggah halaman portofolio HTML ke bucket publik (published-portfolios)
    * dan mengembalikan URL publik permanen.
    */
    async function uploadPublicPortfolio({
        userId,
        assetId,
        versionNumber = 1,
        htmlContent,
        timestamp = Date.now(),
    }) {
        const htmlBuffer = Buffer.isBuffer(htmlContent)
            ? htmlContent
            : Buffer.from(String(htmlContent || ''), 'utf-8');

        if (htmlBuffer.length === 0) {
            throw new AppError('Konten HTML portofolio tidak boleh kosong', {
                statusCode: 400,
                code: 'EMPTY_PORTFOLIO_HTML',
            });
        }

        const storagePath = buildAssetStoragePath({
            userId,
            assetId,
            versionNumber,
            extension: 'html',
            timestamp,
        });

        const { error: uploadErr } = await db.storage
            .from(publicBucket)
            .upload(storagePath, htmlBuffer, {
                contentType: 'text/html; charset=utf-8',
                cacheControl: '3600',
                upsert: true,
            });

        if (uploadErr) {
            throw new AppError(
                'Gagal mempublikasikan halaman portofolio ke Supabase Storage',
                {
                    statusCode: 500,
                    code: 'PORTFOLIO_PUBLISH_STORAGE_ERROR',
                    details: uploadErr.message,
                }
            );
        }

        const { data: publicData } = db.storage
            .from(publicBucket)
            .getPublicUrl(storagePath);

        if (!publicData?.publicUrl) {
            throw new AppError('Gagal mendapatkan URL publik portofolio', {
                statusCode: 500,
                code: 'PORTFOLIO_PUBLIC_URL_ERROR',
            });
        }

        return {
            bucket: publicBucket,
            path: storagePath,
            publicUrl: publicData.publicUrl,
        };
    }

    return {
        createPrivateSignedUrl,
        uploadPrivateExport,
        uploadPublicPortfolio,
    };
}

export const storageService = createStorageService();