import type { AgentTask } from '../../types'; import ExecutionItem from './ExecutionItem';
export default function TaskList({tasks}:{tasks:AgentTask[]}){return <div className="space-y-2">{tasks.map(t=><ExecutionItem key={t.id} task={t}/>)}</div>}
