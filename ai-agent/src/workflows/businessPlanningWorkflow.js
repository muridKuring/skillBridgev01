import { WORKFLOW_STAGES, buildSystemPrompt } from '../prompts/systemPrompts.js';
import { runAgentOrchestrator } from '../orchestrator/geminiOrchestrator.js';
import { createTier1Tools } from '../tools/tier1Tools.js';

/**
* Workflow Tahap 2:
* Membaca peluang terpilih + kapasitas jam & target penghasilan user ->
* menghitung rekomendasi tarif via calculate_service_pricing ->
* menyimpan draf business_plan, checklist, dan service_packages.
*/
export async function runBusinessPlanningWorkflow({
    selectedOpportunity,
    skillProfile,
    toolContext,
    logger,
    apiKey,
    customNotes = '',
    generateContentFn,
    sleepFn,
    config = {},
}) {
    if (!selectedOpportunity?.id) {
        throw new Error('selectedOpportunity wajib disertakan untuk menjalankan businessPlanningWorkflow');
    }

    const contextLines = [
        `Peluang terpilih yang wajib dijadikan dasar rencana:`,
        `- Opportunity ID: ${selectedOpportunity.id}`,
        `- Judul Peluang: ${selectedOpportunity.title}`,
        `- Masalah Klien: ${selectedOpportunity.client_problem}`,
        `- Target Klien: ${selectedOpportunity.target_client}`,
        `- Alasan Kecocokan: ${selectedOpportunity.fit_reason}`,
    ];

    if (skillProfile) {
        contextLines.push(
            `- Waktu Luang Pengguna: ${skillProfile.weekly_available_hours} jam/minggu`,
            `- Target Penghasilan Bulanan: Rp ${Number(skillProfile.income_target || 0).toLocaleString('id-ID')}`
        );
    }

    if (customNotes?.trim()) {
        contextLines.push(`- Catatan Khusus Pengguna: ${customNotes.trim()}`);
    }

    const systemInstruction = buildSystemPrompt(
        WORKFLOW_STAGES.BUSINESS_PLANNING,
        { extraContext: contextLines.join('\n') }
    );

    const allowedToolNames = new Set([
        'get_user_skills',
        'calculate_service_pricing',
        'save_business_plan',
    ]);
    const tools = createTier1Tools().filter((t) =>
        allowedToolNames.has(t.declaration.name)
    );

    const userPrompt = [
        `Susun rencana bisnis dan paket layanan lengkap untuk peluang "${selectedOpportunity.title}" (opportunity_id: ${selectedOpportunity.id}).`,
        'Gunakan calculate_service_pricing terlebih dahulu untuk menghitung rekomendasi harga yang realistis sesuai jam luang dan target penghasilan saya, lalu simpan hasilnya menggunakan save_business_plan.',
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
        stage: WORKFLOW_STAGES.BUSINESS_PLANNING,
        nextActionRequired: 'REVIEW_PLAN_OR_GENERATE_ASSETS',
        ...result,
    };
}