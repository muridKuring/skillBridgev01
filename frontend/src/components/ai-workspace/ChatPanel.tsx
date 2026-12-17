import { useEffect, useRef } from 'react';
import { QUICK_PROMPTS } from '../../data/agentData';
import type { ChatMessage, ExecutionStep } from '../../types/agent';
import { CARD, riseStyle } from '../ui/Styles';
import { cn } from '../../utils/cn';
import ChatBubble from './ChatBubble';
import ChatInput from './ChatInput';
import ExecutionProgress from './ExecutionProgress';

interface ChatPanelProps {
  messages: ChatMessage[];
  typing: boolean;
  steps: ExecutionStep[];
  onSend: (text: string) => void;
  onRetry: (id: string) => void;
}

export default function ChatPanel({ messages, typing, steps, onSend, onRetry }: ChatPanelProps) {
  const listRef = useRef<HTMLDivElement>(null);

  // Gulirkan daftar pesan (bukan halaman) ke pesan terbaru
  useEffect(() => {
    const el = listRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [messages.length, typing]);

  return (
    <section className={cn(CARD, 'sb-rise flex flex-col gap-4 p-4 sm:p-5')} style={riseStyle(1)} aria-label="Percakapan dengan agen">
      <div
        ref={listRef}
        role="log"
        aria-live="polite"
        className="flex max-h-72 flex-col gap-3 overflow-y-auto pr-1 sm:max-h-80"
      >
        {messages.map((m) => (
          <ChatBubble key={m.id} role={m.role} text={m.text} />
        ))}
        {typing && <ChatBubble role="agent" typing />}
      </div>

      <ExecutionProgress steps={steps} onRetry={onRetry} />
      <ChatInput disabled={typing} prompts={QUICK_PROMPTS} onSend={onSend} />
    </section>
  );
}