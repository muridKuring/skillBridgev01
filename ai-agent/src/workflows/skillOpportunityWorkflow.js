import { WORKFLOW_STAGES, buildSystemPrompt } from '../prompts/systemPrompts.js';
import { runAgentOrchestrator } from '../orchestrator/geminiOrchestrator.js';
import { createTier1Tools } from '../tools/tier1Tools.js';

/**
* Workflow Tahap 1:
* Mengambil profil skill -> menganalisis kekuatan & irisan skill -> meriset pasar ->
* mengusulkan 3-5 peluang bisnis -> berhenti menunggu user memilih 1 peluang.
*/
export async function runSkillAndOpportunityWorkflow({
    toolContext,
    logger,
    apiKey,
    userGoalNote = '',
    generateContentFn,
    sleepFn,
    config = {},
}) {
    const extraContext = userGoalNote?.trim()
        ? `Catatan tambahan tujuan pengguna untuk sesi ini: "${userGoalNote.trim()}"`
        : '';

    const systemInstruction = buildSystemPrompt(
        WORKFLOW_STAGES.SKILL_AND_OPPORTUNITY,
        { extraContext }
    );

    // Tahap ini hanya memerlukan 4 tool pertama (get_user_skills, save_skill_analysis, search_market_data, save_opportunity)
    const allowedToolNames = new Set([
        'get_user_skills',
        'save_skill_analysis',
        'search_market_data',
        'save_opportunity',
    ]);
    const tools = createTier1Tools().filter((t) =>
        allowedToolNames.has(t.declaration.name)
    );

    const userPrompt = [
        'Mulai analisis profil keterampilan saya dan temukan 3 sampai 5 ide peluang layanan digital yang paling realistis untuk saya tawarkan.',
        'Pastikan kamu memanggil get_user_skills terlebih dahulu, menyimpan analisis melalui save_skill_analysis, melakukan riset pasar dengan search_market_data, lalu menyimpan 3-5 peluang melalui save_opportunity.',
        'Setelah tersimpan, berikan ringkasan singkat dan minta saya memilih 1 peluang.',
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
        stage: WORKFLOW_STAGES.SKILL_AND_OPPORTUNITY,
        nextActionRequired: 'SELECT_OPPORTUNITY',
        ...result,
    };
}