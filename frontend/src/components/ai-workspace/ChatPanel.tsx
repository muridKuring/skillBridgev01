import type { AgentMessage } from '../../types'; import ChatBubble from './ChatBubble';
export default function ChatPanel({messages}:{messages:AgentMessage[]}){return <div className="flex min-h-[260px] flex-col gap-3 p-4">{messages.map(m=><ChatBubble key={m.id} role={m.role} text={m.content}/>)}</div>}
