import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { Buffer } from 'node:buffer';
import {
    STORAGE_BUCKETS,
    buildAssetStoragePath,
    createStorageService,
} from '../src/services/storageService.js';

describe('Supabase Storage Service (Tahap 5.1)', () => {
    it('buildAssetStoragePath membersihkan karakter berbahaya dan menyusun path terstruktur', () => {
        const path = buildAssetStoragePath({
            userId: '../user-123/',
            assetId: 'asset_999',
            versionNumber: 2,
            extension: 'PDF',
            timestamp: 1700000000,
        });

        assert.equal(path, 'user-123/asset_999-v2-1700000000.pdf');
        assert.ok(!path.includes('..'));
    });

    it('uploadPrivateExport mengunggah buffer ke exported-assets dan menghasilkan Signed URL', async () => {
        const calls = [];

        const mockDb = {
            storage: {
                from(bucket) {
                    return {
                        async upload(path, buffer, options) {
                            calls.push({ op: 'upload', bucket, path, size: buffer.length, options });
                            return { data: { path }, error: null };
                        },
                        async createSignedUrl(path, ttl) {
                            calls.push({ op: 'sign', bucket, path, ttl });
                            return {
                                data: { signedUrl: `https://storage.example.com/sign/${bucket}/${path}?token=abc` },
                                error: null,
                            };
                        },
                    };
                },
            },
        };

        const service = createStorageService({ db: mockDb });
        const result = await service.uploadPrivateExport({
            userId: 'user-demo',
            assetId: 'asset-pdf-1',
            versionNumber: 1,
            fileBuffer: Buffer.from('%PDF-1.4 dummy content'),
            extension: 'pdf',
            contentType: 'application/pdf',
            signedUrlTtlSeconds: 1800,
            timestamp: 1700000001,
        });

        assert.equal(result.bucket, STORAGE_BUCKETS.PRIVATE_EXPORTS);
        assert.equal(result.path, 'user-demo/asset-pdf-1-v1-1700000001.pdf');
        assert.equal(result.expiresInSeconds, 1800);
        assert.ok(result.signedUrl.includes('token=abc'));
        assert.equal(calls.length, 2);
        assert.equal(calls[0].options.contentType, 'application/pdf');
        assert.equal(calls[0].options.upsert, true);
    });

    it('uploadPublicPortfolio mengunggah HTML ke published-portfolios dan mengembalikan Public URL', async () => {
        let uploadedOptions = null;

        const mockDb = {
            storage: {
                from(bucket) {
                    assert.equal(bucket, STORAGE_BUCKETS.PUBLIC_PORTFOLIOS);
                    return {
                        async upload(path, _buffer, options) {
                            uploadedOptions = options;
                            return { data: { path }, error: null };
                        },
                        getPublicUrl(path) {
                            return {
                                data: {
                                publicUrl: `https://storage.example.com/object/public/${bucket}/${path}`,
                                },
                            };
                        },
                    };
                },
            },
        };

        const service = createStorageService({ db: mockDb });
        const result = await service.uploadPublicPortfolio({
            userId: 'user-demo',
            assetId: 'asset-html-1',
            versionNumber: 3,
            htmlContent: '<!DOCTYPE html><html><body><h1>Portofolio Raka</h1></body></html>',
            timestamp: 1700000002,
        });

        assert.equal(result.bucket, STORAGE_BUCKETS.PUBLIC_PORTFOLIOS);
        assert.equal(result.path, 'user-demo/asset-html-1-v3-1700000002.html');
        assert.equal(
            result.publicUrl,
            'https://storage.example.com/object/public/published-portfolios/user-demo/asset-html-1-v3-1700000002.html'
        );
        assert.equal(uploadedOptions.contentType, 'text/html; charset=utf-8');
    });

    it('melempar AppError 500 jika Supabase Storage gagal saat upload', async () => {
        const failingDb = {
            storage: {
                from() {
                    return {
                        async upload() {
                            return { data: null, error: { message: 'Bucket not found' } };
                        },
                    };
                },
            },
        };

        const service = createStorageService({ db: failingDb });

        await assert.rejects(
            () =>
                service.uploadPublicPortfolio({
                    userId: 'user-demo',
                    assetId: 'asset-html-1',
                    htmlContent: '<html></html>',
                }),
            (err) => {
                assert.equal(err.statusCode, 500);
                assert.equal(err.code, 'PORTFOLIO_PUBLISH_STORAGE_ERROR');
                return true;
            }
        );
    });
});