import { AGENT_MESSAGES, AGENT_TASKS } from '../data/agentData';
export const agentService = { getMessages: () => Promise.resolve(AGENT_MESSAGES), getTasks: () => Promise.resolve(AGENT_TASKS) };
