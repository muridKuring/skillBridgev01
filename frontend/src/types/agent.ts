export interface AgentMessage { id: string; role: 'agent' | 'user'; content: string }
export interface AgentTask { id: string; title: string; status: 'pending' | 'running' | 'done'; }
