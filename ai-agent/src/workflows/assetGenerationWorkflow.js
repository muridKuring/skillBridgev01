import { WORKFLOW_STAGES, buildSystemPrompt } from '../prompts/systemPrompts.js';
import { runAgentOrchestrator } from '../orchestrator/geminiOrchestrator.js';
import { createTier1Tools } from '../tools/tier1Tools.js';

/**
* Workflow Tahap 3:
* Membaca rencana bisnis + paket layanan + profil/proyek sampel user ->
* membuat dan menyimpan 3 draf aset (portfolio_html, proposal_pdf, pitch_draft) ->
* berhenti di gerbang HITL (Approval Center).
*/
export async function runAssetGenerationWorkflow({
    businessPlan,
    servicePackages = [],
    checklistItems = [],
    skillProfile = null,
    toolContext,
    logger,
    apiKey,
    customNotes = '',
    generateContentFn,
    sleepFn,
    config = {},
}) {
    if (!businessPlan?.id) {
        throw new Error('businessPlan wajib disertakan untuk menjalankan assetGenerationWorkflow');
    }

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
        `Rencana Bisnis Acuan (WAJIB gunakan business_plan_id: "${businessPlan.id}"):`,
        `- Deskripsi Layanan: ${businessPlan.service_description}`,
        `- Target Klien: ${businessPlan.target_client}`,
        `- Ruang Lingkup Kerja: ${businessPlan.scope_of_work}`,
        `- Paket Layanan:\n${packageSummary || '  (Belum ada rincian paket)'}`,
        `- Langkah Kerja:\n${checklistSummary || '  (Belum ada rincian checklist)'}`,
    ];

    if (skillProfile?.skills?.length > 0) {
        const sampleProjects = skillProfile.skills.flatMap((s) =>
            (s.sample_projects || []).map((proj) => `${s.skill_name}: ${proj.title} (${proj.description || ''})`)
        );
        if (sampleProjects.length > 0) {
            contextLines.push(
                `- Proyek Sampel Nyata Pengguna (gunakan ini di portofolio, jangan mengarang proyek fiktif):\n  * ${sampleProjects.join('\n  * ')}`
            );
        }
    }

    if (customNotes?.trim()) {
        contextLines.push(`- Preferensi Gaya/Catatan Pengguna: ${customNotes.trim()}`);
    }

    const systemInstruction = buildSystemPrompt(
        WORKFLOW_STAGES.ASSET_GENERATION,
        { extraContext: contextLines.join('\n') }
    );

    const allowedToolNames = new Set([
        'get_user_skills',
        'save_business_asset',
    ]);
    const tools = createTier1Tools().filter((t) =>
        allowedToolNames.has(t.declaration.name)
    );

    const userPrompt = [
        `Buatkan dan simpan ketiga draf aset bisnis untuk rencana bisnis saya (business_plan_id: ${businessPlan.id}):`,
        '1) Halaman portofolio satu halaman lengkap (asset_type: "portfolio_html"),',
        '2) Naskah proposal penawaran terstruktur (asset_type: "proposal_pdf"), dan',
        '3) Draf pesan pitch penawaran untuk calon klien pertama (asset_type: "pitch_draft").',
        'Panggil save_business_asset untuk masing-masing aset agar semuanya tersimpan sebagai draf untuk saya tinjau di Approval Center.',
    ].join(' ');

    const result = await runAgentOrchestrator({
        systemInstruction,
        userPrompt,
        tools,
        toolContext,
        logger,
        apiKey,
        generateContentFn,
        sleepFn,
        config,
    });

    return {
        stage: WORKFLOW_STAGES.ASSET_GENERATION,
        nextActionRequired: 'REVIEW_IN_APPROVAL_CENTER',
        ...result,
    };
}