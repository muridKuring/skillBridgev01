import { asyncHandler } from '../utils/asyncHandler.js';
import { assetService } from '../services/assetService.js';
import { pdfService } from '../services/pdfService.js';

// allow-forms diperlukan agar event submit form mailto: di portofolio dapat berjalan
// sementara form-action 'none' tetap memblokir pengiriman POST/GET ke server luar.
const PORTFOLIO_VIEWER_CSP = [
    'sandbox allow-scripts allow-forms allow-popups allow-popups-to-escape-sandbox',
    "connect-src 'none'",
    "form-action 'none'",
    "base-uri 'none'",
].join('; ');

export function createPublicController({
    assetSvc = assetService,
    pdfSvc = pdfService,
} = {}) {
    const viewPublishedPortfolio = asyncHandler(async (req, res) => {
        const { assetId } = req.validated?.params ?? req.params;
        const asset = await assetSvc.getPublishedPortfolioById(assetId);
        return sendPortfolio(res, asset, pdfSvc);
    });

    const viewPublishedPortfolioBySlug = asyncHandler(async (req, res) => {
        const { slug } = req.validated?.params ?? req.params;
        const asset = await assetSvc.getPublishedPortfolioBySlug(slug);
        return sendPortfolio(res, asset, pdfSvc);
    });

    return {
        viewPublishedPortfolio,
        viewPublishedPortfolioBySlug,
    };
}

function sendPortfolio(res, asset, pdfSvc) {
    const htmlString = pdfSvc
        .renderHtmlExportBuffer({ asset })
        .toString('utf-8');

    res.setHeader('Content-Type', 'text/html; charset=utf-8');
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Content-Security-Policy', PORTFOLIO_VIEWER_CSP);
    res.setHeader('Referrer-Policy', 'no-referrer');
    res.setHeader('Cache-Control', 'public, max-age=300');

    return res.status(200).send(htmlString);
}

export const {
    viewPublishedPortfolio,
    viewPublishedPortfolioBySlug,
} = createPublicController();