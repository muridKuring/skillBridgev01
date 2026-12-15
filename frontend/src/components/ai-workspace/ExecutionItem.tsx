import type { AgentTask } from '../../types';
export default function ExecutionItem({task}:{task:AgentTask}){return <div className="flex items-center justify-between rounded-lg border-2 border-slate-900 p-3"><span className="text-sm font-bold">{task.title}</span><span className="text-xs">{task.status}</span></div>}
