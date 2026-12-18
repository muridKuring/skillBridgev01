import type { ToolName } from '../constants/toolNames';

export type StepStatus = 'completed' | 'failed' | 'running' | 'waiting' | 'pending';

export interface ExecutionStep {
  id: string;
  title: string;
  tool: ToolName;
  status: StepStatus;
  label: string;
}

export interface AgentTask {
  id: string;
  label: string;
  done: boolean;
}

export interface ChatMessage {
  id: string;
  role: 'user' | 'agent';
  text: string;
}

export interface AgentSession {
  messages: ChatMessage[];
  steps: ExecutionStep[];
  tasks: AgentTask[];
  typing: boolean;
}

export type Effect =
  | { kind: 'step'; id: string; status: StepStatus; label: string }
  | { kind: 'task'; id: string; done: boolean };

export interface TimedEffect {
  delay: number;
  effect: Effect;
}