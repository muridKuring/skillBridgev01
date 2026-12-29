export {
    STEP_STATUS,
    APPROVAL_LEVELS,
    sanitizeLogPayload,
    createActivityLogger,
} from './orchestrator/activityLogger.js';

export {
    DEFAULT_ORCHESTRATOR_CONFIG,
    isRetryableError,
    createGeminiClient,
    runAgentOrchestrator,
} from './orchestrator/geminiOrchestrator.js';

export {
    WORKFLOW_STAGES,
    BASE_SYSTEM_INSTRUCTION,
    STAGE_INSTRUCTIONS,
    buildSystemPrompt,
    wrapUntrustedExternalData,
} from './prompts/systemPrompts.js';

export { executeMarketSearch } from './tools/marketResearchTool.js';
export { calculatePricingBreakdown } from './tools/pricingTool.js';
export { createTier1Tools } from './tools/tier1Tools.js';

export { runSkillAndOpportunityWorkflow } from './workflows/skillOpportunityWorkflow.js';
export { runBusinessPlanningWorkflow } from './workflows/businessPlanningWorkflow.js';
export { runAssetGenerationWorkflow } from './workflows/assetGenerationWorkflow.js';
export { runAssetRevisionWorkflow } from './workflows/assetRevisionWorkflow.js';

export const AGENT_INFO = {
    name: '@skillbridge/ai-agent',
    version: '0.1.0',
    status: 'initialized',
};

export function checkAgentHealth() {
    return {
        ...AGENT_INFO,
        timestamp: new Date().toISOString(),
    };
}
