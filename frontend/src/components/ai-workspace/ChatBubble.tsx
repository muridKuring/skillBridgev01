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
          'max-w-[90%] rounded-xl border px-3.5 py-2.5 sm:max-w-[80%]',
          isUser
            ? 'border-blue-200 bg-blue-50'
            : 'border-slate-200 bg-white shadow-sm',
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