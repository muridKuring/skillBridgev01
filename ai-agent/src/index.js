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
