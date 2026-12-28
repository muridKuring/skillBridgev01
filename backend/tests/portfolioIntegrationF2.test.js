import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
    buildBusinessAssetHashPayload,
    computeCanonicalHash,
    createSupabaseToolContext,
} from '../src/services/agentToolAdapter.js';
import { createAssetService } from '../src/services/assetService.js';
import { createPublicController } from '../src/controllers/publicController.js';
import { pdfService } from '../src/services/pdfService.js';
import { renderPortfolioHtml } from '../src/services/portfolioRenderer.js';
import {
    createActivityLogger,
    runAssetGenerationWorkflow,
    runAssetRevisionWorkflow,
} from '@skillbridge/ai-agent';
import { createTier1Tools } from '../../ai-agent/src/tools/tier1Tools.js';

const PLAN_ID = '11111111-1111-4111-8111-111111111111';
const USER_ID = '22222222-2222-4222-8222-222222222222';
const ASSET_ID = '33333333-3333-4333-8333-333333333333';

const baseContentJson = {
    name: 'Aidil',
    role: 'Web Developer',
    photo: '',
    email: 'aidil@example.com',
    headline: 'Jasa landing page UMKM',
    about: 'Berfokus pada kecepatan dan kejelasan konversi.',
    contacts: [{ label: 'Email', url: 'mailto:aidil@example.com' }],
    projects: [
        {
            title: 'Katalog Kopi',
            role: 'Frontend',
            year: '2026',
            image: '',
            link: 'https://kopi.example.com',
            description: 'Landing page responsif.',
        },
    ],
    services: [{ name: 'Landing Page', detail: '1 halaman', price: 'Rp750.000' }],
    skills: ['React', 'Tailwind CSS'],
};

describe('Integrasi F2 (pdfService, CSP, assetService, agentToolAdapter, AI Workflows)', () => {
    it('pdfService tidak membungkus ulang <!doctype html> dan meng-escape judul fallback', () => {
        const fullDoc = renderPortfolioHtml(baseContentJson);
        const outFull = pdfService.renderHtmlExportBuffer({
            asset: { title: 'Portofolio Aidil', content_body: fullDoc },
        }).toString('utf-8');
        assert.equal(outFull.match(/<!doctype html>/gi)?.length, 1);

        const outFragment = pdfService.renderHtmlExportBuffer({
            asset: { title: '<script>alert(1)</script>', content_body: '<h1>Halo</h1>' },
        }).toString('utf-8');
        assert.match(outFragment, /<title>&lt;script&gt;alert\(1\)&lt;\/script&gt;<\/title>/);
    });

    it('publicController menyertakan allow-forms sekaligus form-action none di PORTFOLIO_VIEWER_CSP', async () => {
        const headers = {};
        let body = '';
        const ctrl = createPublicController({
            assetSvc: {
                getPublishedPortfolioById: async () => ({
                    id: ASSET_ID,
                    title: 'Portofolio Publik',
                    content_body: renderPortfolioHtml(baseContentJson),
                }),
            },
            pdfSvc: pdfService,
        });

        const req = { validated: { params: { assetId: ASSET_ID } }, params: { assetId: ASSET_ID } };
        const res = {
            setHeader: (k, v) => { headers[k] = v; },
            status: () => res,
            send: (val) => { body = val; return res; },
        };

        await new Promise((resolve, reject) => {
            ctrl.viewPublishedPortfolio(req, res, (err) => (err ? reject(err) : resolve()));
            setImmediate(resolve);
        });

        assert.match(headers['Content-Security-Policy'], /allow-forms/);
        assert.match(headers['Content-Security-Policy'], /form-action 'none'/);
        assert.match(headers['Content-Security-Policy'], /connect-src 'none'/);
        assert.match(headers['Content-Security-Policy'], /base-uri 'none'/);
        assert.match(body, /<!doctype html>/i);
    });

    it('assetService.updateAsset me-render ulang HTML & content_hash saat content_json diubah, serta menolak non-portfolio', async () => {
        let capturedUpdate = null;
        const mockDb = {
            from: () => ({
                select: () => ({
                    eq: () => ({
                        eq: () => ({
                            maybeSingle: async () => ({
                                data: {
                                    id: ASSET_ID,
                                    user_id: USER_ID,
                                    business_plan_id: PLAN_ID,
                                    asset_type: 'portfolio_html',
                                    title: 'Portofolio (v1)',
                                    status: 'draft',
                                    content_body: '<p>lama</p>',
                                },
                                error: null,
                            }),
                        }),
                    }),
                }),
                update: (payload) => {
                    capturedUpdate = payload;
                    return {
                        eq: () => ({
                            eq: () => ({
                                select: () => ({
                                    single: async () => ({ data: { id: ASSET_ID, ...payload }, error: null }),
                                }),
                            }),
                        }),
                    };
                },
            }),
        };

        const svc = createAssetService({ db: mockDb });
        await svc.updateAsset(USER_ID, ASSET_ID, { content_json: baseContentJson });

        const expectedHtml = renderPortfolioHtml(baseContentJson, { title: 'Portofolio (v1)' });
        const expectedHash = computeCanonicalHash(
            buildBusinessAssetHashPayload({
                business_plan_id: PLAN_ID,
                asset_type: 'portfolio_html',
                title: 'Portofolio (v1)',
                content_body: expectedHtml,
            })
        );
        assert.equal(capturedUpdate.content_body, expectedHtml);
        assert.equal(capturedUpdate.content_hash, expectedHash);
        assert.deepEqual(capturedUpdate.content_json, baseContentJson);

        const mockProposalDb = {
            from: () => ({
                select: () => ({
                    eq: () => ({
                        eq: () => ({
                            maybeSingle: async () => ({
                                data: {
                                    id: ASSET_ID,
                                    user_id: USER_ID,
                                    business_plan_id: PLAN_ID,
                                    asset_type: 'proposal_pdf',
                                    title: 'Proposal (v1)',
                                    status: 'draft',
                                    content_body: 'Isi proposal',
                                },
                                error: null,
                            }),
                        }),
                    }),
                }),
            }),
        };
        const propSvc = createAssetService({ db: mockProposalDb });
        await assert.rejects(
            () => propSvc.updateAsset(USER_ID, ASSET_ID, { content_json: baseContentJson }),
            (err) => err.statusCode === 400 && err.code === 'CONTENT_JSON_NOT_SUPPORTED'
        );
    });

    it('agentToolAdapter.saveBusinessAsset memvalidasi, merender HTML dari content_json, dan menghitung hash identik', async () => {
        let insertedRow = null;
        const mockDb = {
            from: (table) => {
                if (table === 'business_plans') {
                    return {
                        select: () => ({
                            eq: () => ({
                                eq: () => ({
                                    maybeSingle: async () => ({ data: { id: PLAN_ID, user_id: USER_ID }, error: null }),
                                }),
                            }),
                        }),
                    };
                }
                return {
                    select: () => ({
                        eq: () => ({
                            eq: () => ({
                                eq: () => ({
                                    order: async () => ({ data: [{ id: 'old', version_number: 1 }], error: null }),
                                }),
                            }),
                        }),
                    }),
                    update: () => ({
                        eq: () => ({
                            eq: () => ({
                                eq: async () => ({ error: null }),
                            }),
                        }),
                    }),
                    insert: (row) => {
                        insertedRow = row;
                        return {
                            select: () => ({
                                single: async () => ({ data: { id: 'new-id', ...row }, error: null }),
                            }),
                        };
                    },
                };
            },
        };

        const ctx = createSupabaseToolContext({ userId: USER_ID, dbClient: mockDb });
        await ctx.saveBusinessAsset(USER_ID, {
            business_plan_id: PLAN_ID,
            asset_type: 'portfolio_html',
            title: 'Portofolio UMKM (v1)',
            content_json: baseContentJson,
        });

        assert.equal(insertedRow.title, 'Portofolio UMKM (v2)');
        assert.equal(insertedRow.version_number, 2);
        assert.deepEqual(insertedRow.content_json, baseContentJson);
        const expectedHtml = renderPortfolioHtml(baseContentJson, { title: 'Portofolio UMKM (v2)' });
        assert.equal(insertedRow.content_body, expectedHtml);
        assert.equal(
            insertedRow.content_hash,
            computeCanonicalHash(
                buildBusinessAssetHashPayload({
                    business_plan_id: PLAN_ID,
                    asset_type: 'portfolio_html',
                    title: 'Portofolio UMKM (v2)',
                    content_body: expectedHtml,
                })
            )
        );
    });

    it('tier1Tools save_business_asset menerima content_json untuk portfolio_html dan menolak pada proposal_pdf', async () => {
        const saveTool = createTier1Tools().find((t) => t.declaration.name === 'save_business_asset');
        let calledWith = null;
        const mockCtx = {
            userId: USER_ID,
            saveBusinessAsset: async (_u, payload) => {
                calledWith = payload;
                return { id: 'ok' };
            },
        };

        await saveTool.handler(
            {
                business_plan_id: PLAN_ID,
                asset_type: 'portfolio_html',
                title: 'Portofolio Aidil',
                content_json: baseContentJson,
            },
            mockCtx
        );
        assert.equal(calledWith.content_json.name, 'Aidil');

        await assert.rejects(() =>
            saveTool.handler(
                {
                    business_plan_id: PLAN_ID,
                    asset_type: 'proposal_pdf',
                    title: 'Proposal',
                    content_body: 'Isi proposal cukup panjang untuk validasi.',
                    content_json: baseContentJson,
                },
                mockCtx
            )
        );
    });

    it('assetGenerationWorkflow & assetRevisionWorkflow menyertakan profil publik dan tag <previous_portfolio_json>', async () => {
        const logger = createActivityLogger({ userId: USER_ID });
        const capturedPrompts = [];
        const mockGenerate = async (params) => {
            const firstContent = Array.isArray(params.contents) ? params.contents[0] : params.contents;
            const userText =
                typeof firstContent === 'string'
                    ? firstContent
                    : firstContent?.parts?.[0]?.text ?? '';

            capturedPrompts.push({
                system: params.config?.systemInstruction ?? '',
                user: userText,
            });

            return {
                text: 'Selesai',
                functionCalls: [],
            };
        };

        const profile = {
            owner_name: 'Aidil',
            public_email: 'aidil@example.com',
            photo_url: 'https://cdn.example.com/aidil.webp',
            public_contacts: [{ label: 'GitHub', url: 'https://github.com/nuraidils' }],
            skills: [
                {
                    skill_name: 'React',
                    sample_projects: [
                        { title: 'Web Kopi', description: 'Katalog', role: 'Frontend', year: '2026', link: 'https://kopi.example.com' },
                    ],
                },
            ],
        };

        await runAssetGenerationWorkflow({
            businessPlan: {
                id: PLAN_ID,
                service_description: 'Jasa landing page',
                target_client: 'UMKM',
                scope_of_work: '1 halaman',
            },
            skillProfile: profile,
            toolContext: { userId: USER_ID, saveBusinessAsset: async () => ({}) },
            logger,
            apiKey: 'dummy',
            generateContentFn: mockGenerate,
            sleepFn: async () => {},
        });

        assert.match(capturedPrompts[0].system, /aidil@example\.com/);
        assert.match(capturedPrompts[0].system, /https:\/\/cdn\.example\.com\/aidil\.webp/);
        assert.match(capturedPrompts[0].system, /Peran: Frontend \| Tahun: 2026/);
        assert.match(capturedPrompts[0].user, /content_json/);

        await runAssetRevisionWorkflow({
            sourceAsset: {
                id: ASSET_ID,
                business_plan_id: PLAN_ID,
                asset_type: 'portfolio_html',
                title: 'Portofolio (v1)',
                version_number: 1,
                content_body: '<!doctype html><html></html>',
                content_json: baseContentJson,
            },
            revisionNotes: 'Ubah headline agar lebih fokus ke toko makanan lokal.',
            businessPlan: {
                id: PLAN_ID,
                service_description: 'Jasa landing page',
                target_client: 'UMKM',
                scope_of_work: '1 halaman',
            },
            skillProfile: profile,
            toolContext: { userId: USER_ID, saveBusinessAsset: async () => ({}) },
            logger,
            apiKey: 'dummy',
            generateContentFn: mockGenerate,
            sleepFn: async () => {},
        });

        assert.match(capturedPrompts[1].user, /<previous_portfolio_json version="1">/);
        assert.match(capturedPrompts[1].user, /content_json/);

        await runAssetRevisionWorkflow({
            sourceAsset: {
                id: ASSET_ID,
                business_plan_id: PLAN_ID,
                asset_type: 'portfolio_html',
                title: 'Portofolio Lama (v1)',
                version_number: 1,
                content_body: '<!doctype html><html><body><h1>Lama</h1></body></html>',
                content_json: null,
            },
            revisionNotes: 'Migrasikan ke format baru dan rapikan bio.',
            businessPlan: {
                id: PLAN_ID,
                service_description: 'Jasa landing page',
                target_client: 'UMKM',
                scope_of_work: '1 halaman',
            },
            skillProfile: profile,
            toolContext: { userId: USER_ID, saveBusinessAsset: async () => ({}) },
            logger,
            apiKey: 'dummy',
            generateContentFn: mockGenerate,
            sleepFn: async () => {},
        });

        assert.match(capturedPrompts[2].user, /<previous_asset_draft asset_type="portfolio_html" version="1">/);
        assert.match(capturedPrompts[2].user, /konversi fakta valid/);
    });
});