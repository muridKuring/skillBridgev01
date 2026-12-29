import type { ToolName } from '../constants/toolNames';

export type StepStatus = 'completed' | 'failed' | 'running' | 'waiting' | 'pending';
export type WorkflowKind =
  | 'skill_opportunity'
  | 'business_plan'
  | 'asset_generation'
  | 'asset_revision';

export type RerunWorkflowKind = Exclude<WorkflowKind, 'asset_revision'>;

export interface WorkflowConfirmation {
  kind: RerunWorkflowKind;
  note?: string;
  retryId?: string;
  rerun: boolean;
}

export type WorkflowRunResult =
  | { ok: true; message: string }
  | { ok: false; message: string };

export type ExternalStepState =
  | 'none'
  | 'superseded'
  | 'pending_decision'
  | 'ready_to_execute'
  | 'processing'
  | 'succeeded'
  | 'failed'
  | 'revision_requested'
  | 'rejected';

export interface ExternalActionStepInfo {
  state: ExternalStepState;
  timestamp: string | null;
  errorMessage: string | null;
}

export interface ExecutionStep {
  id: string;
  title: string;
  tool: ToolName | (string & {});
  status: StepStatus;
  label: string;
  modelUsed?: string | null;
  retryCount?: number;
  errorDetail?: string | null;
  createdAt?: string | null;
  approvalLevel?: number | string | null;
  summary?: string | null;
}

export interface ActivityLogRecord {
  id: string;
  user_id?: string;
  business_plan_id?: string | null;
  approval_request_id?: string | null;
  step_order?: number | null;
  tool_name: string;
  approval_level?: number | string | null;
  status: string;
  retry_count?: number | null;
  model_used?: string | null;
  input_summary?: unknown;
  output_summary?: unknown;
  error_detail?: string | null;
  created_at?: string | null;
}

export interface AgentWorkflowSummary {
  latestAnalysisId: string | null;
  opportunitiesCount: number;
  selectedOpportunityId: string | null;
  selectedOpportunityTitle: string | null;
  latestBusinessPlanId: string | null;
  latestBusinessPlanTitle: string | null;
  latestBusinessPlanVersion: number | null;
  hasAnyBusinessPlan?: boolean;
  assetsCount: number;
  assetsForActivePlanCount?: number;
  pendingApprovalsCount: number;
  readyToExecuteCount: number;
  exportAction: ExternalActionStepInfo;
  exportedFormats: ('pdf' | 'html')[];
  publishAction: ExternalActionStepInfo;
  emailAction: ExternalActionStepInfo;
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
  activeWorkflow?: WorkflowKind | null;
  logsLoaded?: boolean;
}

export type Effect =
  | { kind: 'step'; id: string; status: StepStatus; label: string }
  | { kind: 'task'; id: string; done: boolean };

export interface TimedEffect {
  delay: number;
  effect: Effect;
}
