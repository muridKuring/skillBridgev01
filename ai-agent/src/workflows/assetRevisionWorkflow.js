import {
    WORKFLOW_STAGES,
    buildPortfolioContextLines,
    buildSystemPrompt,
} from '../prompts/systemPrompts.js';
import { runAgentOrchestrator } from '../orchestrator/geminiOrchestrator.js';
import { createTier1Tools } from '../tools/tier1Tools.js';

const ALLOWED_ASSET_TYPES = new Set([
    'portfolio_html',
    'proposal_pdf',
    'pitch_draft',
]);

const ASSET_TYPE_LABELS = Object.freeze({
    portfolio_html:
        'Halaman Portofolio HTML terstruktur (kirim objek content_json sesuai skema; HTML + CSS dirender otomatis oleh server)',
    proposal_pdf: 'Naskah Proposal Penawaran (terstruktur siap diekspor ke PDF)',
    pitch_draft: 'Draf Pesan/Email Pitch Penawaran',
});

function escapeBoundaryTag(rawText, tagName) {
    const closingRe = new RegExp(`<\\s*\\/\\s*${tagName}\\s*>`, 'gi');
    const openingRe = new RegExp(`<\\s*${tagName}\\b[^>]*>`, 'gi');

    return String(rawText)
        .replace(closingRe, `[ESCAPED_CLOSING_${tagName.toUpperCase()}]`)
        .replace(openingRe, `[ESCAPED_OPENING_${tagName.toUpperCase()}]`);
}

function isPlainObject(value) {
    return Boolean(value) && typeof value === 'object' && !Array.isArray(value);
}

function createScopedRevisionToolContext(toolContext, sourceAsset) {
    if (!toolContext) return toolContext;

    const originalSaveBusinessAsset = toolContext.saveBusinessAsset;
    let savedCount = 0;

    return {
        ...toolContext,
        async saveBusinessAsset(targetUserId, payload) {
            if (typeof originalSaveBusinessAsset !== 'function') {
                throw new Error('toolContext.saveBusinessAsset belum tersedia');
            }

            if (payload?.business_plan_id !== sourceAsset.business_plan_id) {
                throw new Error(
                    `business_plan_id tidak sesuai dengan aset sumber (diharapkan "${sourceAsset.business_plan_id}")`
                );
            }

            if (payload?.asset_type !== sourceAsset.asset_type) {
                throw new Error(
                    `asset_type tidak sesuai dengan aset sumber (diharapkan "${sourceAsset.asset_type}")`
                );
            }

            if (savedCount >= 1) {
                throw new Error(
                    'save_business_asset hanya boleh dipanggil 1 kali dalam satu proses revisi aset'
                );
            }

            savedCount += 1;
            try {
                return await originalSaveBusinessAsset.call(
                    toolContext,
                    targetUserId,
                    payload
                );
            } catch (err) {
                savedCount -= 1;
                throw err;
            }
        },
    };
}

/**
* Workflow Revisi Aset (F1 ↔ F2):
* - Untuk portfolio_html yang sudah punya content_json -> kirim <previous_portfolio_json>
*   dan minta AI memperbarui content_json (lebih hemat token & menjaga foto/kontak tidak hilang).
* - Untuk portfolio_html legacy (content_json null) -> kirim <previous_asset_draft>
*   dan minta AI memigrasikan fakta validnya ke content_json terstruktur.
* - Untuk proposal_pdf & pitch_draft -> tetap kirim <previous_asset_draft> (content_body).
*/
export async function runAssetRevisionWorkflow({
    sourceAsset,
    revisionNotes,
    businessPlan,
    servicePackages = [],
    checklistItems = [],
    skillProfile = null,
    ownerName = '',
    toolContext,
    logger,
    apiKey,
    generateContentFn,
    sleepFn,
    config = {},
}) {
    if (!sourceAsset?.id || !sourceAsset?.asset_type || !sourceAsset?.business_plan_id) {
        throw new Error(
            'sourceAsset (id, asset_type, business_plan_id) wajib disertakan untuk menjalankan assetRevisionWorkflow'
        );
    }

    if (!ALLOWED_ASSET_TYPES.has(sourceAsset.asset_type)) {
        throw new Error(`asset_type tidak didukung untuk revisi AI: ${sourceAsset.asset_type}`);
    }

    const isPortfolio = sourceAsset.asset_type === 'portfolio_html';
    const hasStructuredJson = isPortfolio && isPlainObject(sourceAsset.content_json);
    const hasContentBody =
        typeof sourceAsset.content_body === 'string' && sourceAsset.content_body.trim().length > 0;

    if (!hasStructuredJson && !hasContentBody) {
        throw new Error('sourceAsset wajib memiliki content_body atau content_json sebelumnya');
    }

    if (!businessPlan?.id) {
        throw new Error('businessPlan wajib disertakan untuk menjalankan assetRevisionWorkflow');
    }

    if (businessPlan.id !== sourceAsset.business_plan_id) {
        throw new Error('businessPlan.id harus sama dengan sourceAsset.business_plan_id');
    }

    const trimmedNotes = typeof revisionNotes === 'string' ? revisionNotes.trim() : '';
    if (trimmedNotes.length < 5 || trimmedNotes.length > 1000) {
        throw new Error('revisionNotes wajib diisi antara 5 hingga 1000 karakter');
    }

    const currentVersion = Number(sourceAsset.version_number) || 1;
    const assetTitle = sourceAsset.title || sourceAsset.asset_type;

    const packageSummary = servicePackages
        .map(
            (p) =>
                `  * ${p.tier_name}: ${p.currency || 'IDR'} ${Number(p.price_amount).toLocaleString('id-ID')} (${p.estimated_hours} jam) - Deliverables: ${JSON.stringify(p.deliverables)}`
        )
        .join('\n');

    const checklistSummary = checklistItems
        .map((c, idx) => `  ${idx + 1}. ${c.title}`)
        .join('\n');

    const contextLines = [
        `Aset Sumber yang Direvisi:`,
        `- asset_id: "${sourceAsset.id}"`,
        `- WAJIB gunakan business_plan_id: "${businessPlan.id}"`,
        `- WAJIB gunakan asset_type: "${sourceAsset.asset_type}" (${ASSET_TYPE_LABELS[sourceAsset.asset_type]})`,
        `- Judul Sebelumnya: "${assetTitle}" (versi v${currentVersion})`,
        ``,
        `Rencana Bisnis Acuan:`,
        `- Deskripsi Layanan: ${businessPlan.service_description}`,
        `- Target Klien: ${businessPlan.target_client}`,
        `- Ruang Lingkup Kerja: ${businessPlan.scope_of_work}`,
        `- Paket Layanan:\n${packageSummary || '  (Belum ada rincian paket)'}`,
        `- Langkah Kerja:\n${checklistSummary || '  (Belum ada rincian checklist)'}`,
        ...buildPortfolioContextLines({ skillProfile, ownerName }),
    ];

    const systemInstruction = buildSystemPrompt(
        WORKFLOW_STAGES.ASSET_REVISION,
        { extraContext: contextLines.join('\n') }
    );

    const allowedToolNames = new Set([
        'get_user_skills',
        'save_business_asset',
    ]);
    const tools = createTier1Tools().filter((t) =>
        allowedToolNames.has(t.declaration.name)
    );

    const safeRevisionNotes = escapeBoundaryTag(trimmedNotes, 'user_revision_notes');
    let previousDraftBlock;
    let saveInstruction;

    if (hasStructuredJson) {
        const safePortfolioJson = escapeBoundaryTag(
            JSON.stringify(sourceAsset.content_json, null, 2),
            'previous_portfolio_json'
        );
        previousDraftBlock = [
            `<previous_portfolio_json version="${currentVersion}">`,
            safePortfolioJson,
            '</previous_portfolio_json>',
        ].join('\n');
        saveInstruction = `Panggil save_business_asset tepat 1 kali dengan business_plan_id: "${businessPlan.id}", asset_type: "portfolio_html", title yang konsisten, dan content_json hasil revisi lengkap (pertahankan field lama yang tidak diminta berubah; jangan tulis HTML mentah di content_body).`;
    } else if (isPortfolio) {
        const safeSourceContent = escapeBoundaryTag(
            sourceAsset.content_body,
            'previous_asset_draft'
        );
        previousDraftBlock = [
            `<previous_asset_draft asset_type="portfolio_html" version="${currentVersion}">`,
            safeSourceContent,
            '</previous_asset_draft>',
        ].join('\n');
        saveInstruction = `Panggil save_business_asset tepat 1 kali dengan business_plan_id: "${businessPlan.id}", asset_type: "portfolio_html", title yang konsisten, dan content_json hasil revisi lengkap (konversi fakta valid dari draf HTML lama menjadi content_json terstruktur; gunakan "" atau [] jika URL/email/kontak tidak tersedia).`;
    } else {
        const safeSourceContent = escapeBoundaryTag(
            sourceAsset.content_body,
            'previous_asset_draft'
        );
        previousDraftBlock = [
            `<previous_asset_draft asset_type="${sourceAsset.asset_type}" version="${currentVersion}">`,
            safeSourceContent,
            '</previous_asset_draft>',
        ].join('\n');
        saveInstruction = `Panggil save_business_asset tepat 1 kali dengan business_plan_id: "${businessPlan.id}", asset_type: "${sourceAsset.asset_type}", title yang konsisten, dan content_body hasil revisi utuh agar tersimpan sebagai draf baru untuk saya tinjau di Approval Center.`;
    }

    const userPrompt = [
        `Revisi draf aset "${assetTitle}" (asset_type: "${sourceAsset.asset_type}", versi v${currentVersion}) menjadi 1 versi baru yang lengkap sesuai catatan revisi berikut.`,
        '',
        '<user_revision_notes>',
        safeRevisionNotes,
        '</user_revision_notes>',
        '',
        previousDraftBlock,
        '',
        saveInstruction,
    ].join('\n');

    const scopedToolContext = createScopedRevisionToolContext(toolContext, sourceAsset);

    const result = await runAgentOrchestrator({
        systemInstruction,
        userPrompt,
        tools,
        toolContext: scopedToolContext,
        logger,
        apiKey,
        generateContentFn,
        sleepFn,
        config,
    });

    return {
        stage: WORKFLOW_STAGES.ASSET_REVISION,
        nextActionRequired: 'REVIEW_IN_APPROVAL_CENTER',
        ...result,
    };
}