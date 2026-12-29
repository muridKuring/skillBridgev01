import { cn } from '../../utils/cn';

interface ChatBubbleProps {
  role: 'user' | 'agent';
  text?: string;
  typing?: boolean;
}

export default function ChatBubble({ role, text, typing = false }: ChatBubbleProps) {
  const isUser = role === 'user';
  return (
    <div className={cn('sb-rise flex', isUser ? 'justify-end' : 'justify-start')}>
      <div
        className={cn(
          'max-w-[92%] rounded-xl border-2 px-3.5 py-2.5 shadow-[2px_2px_0px_#0f172a] sm:max-w-[80%]',
          isUser
            ? 'border-slate-900 bg-[#FFF7CC]'
            : 'border-slate-900 bg-white',
        )}
      >
        <p className="text-[10px] font-bold tracking-wide text-slate-500">
          {isUser ? 'Kamu' : 'SkillBridge'}
        </p>
        {typing ? (
          <span role="status" aria-label="Agent sedang mengetik" className="mt-2 flex gap-1">
            {[0, 1, 2].map((i) => (
              <span
                key={i}
                className="h-2 w-2 animate-bounce rounded-full bg-slate-900"
                style={{ animationDelay: `${i * 150}ms` }}
              />
            ))}
          </span>
        ) : (
          <p className="mt-0.5 whitespace-pre-line text-sm text-slate-950">{text}</p>
        )}
      </div>
    </div>
  );
}