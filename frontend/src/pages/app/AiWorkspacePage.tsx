import { useState } from 'react';
import AgentHeader from '../../components/ai-workspace/AgentHeader';
import ChatPanel from '../../components/ai-workspace/ChatPanel';
import ChatInput from '../../components/ai-workspace/ChatInput';
import ContextCard from '../../components/ai-workspace/ContextCard';
import TaskList from '../../components/ai-workspace/TaskList';
import DashboardLayout from '../../components/layout/DashboardLayout';
import { AGENT_MESSAGES, AGENT_TASKS } from '../../data/agentData';
import type { AgentMessage } from '../../types';

export default function AiWorkspacePage(){const [messages,setMessages]=useState<AgentMessage[]>(AGENT_MESSAGES);const send=(text:string)=>setMessages(v=>[...v,{id:String(v.length+1),role:'user',content:text}]);return <DashboardLayout title="AI Workspace" subtitle="Bekerja bersama agent untuk membangun aset"><div className="grid gap-4 lg:grid-cols-[1fr_280px]"><section className="rounded-2xl border-2 border-slate-900 bg-white"><AgentHeader/><ChatPanel messages={messages}/><ChatInput onSend={send}/></section><aside className="space-y-4"><ContextCard/><TaskList tasks={AGENT_TASKS}/></aside></div></DashboardLayout>}