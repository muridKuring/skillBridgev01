import { cn } from '../../utils/cn';
import Button from '../ui/Button';
import { CARD, riseStyle } from '../ui/Styles';

function RobotAvatar() {
  return (
    <svg viewBox="0 0 48 48" className="h-10 w-10 shrink-0 sm:h-14 sm:w-14" fill="none" aria-hidden="true">
      <path d="M24 4v6" stroke="#0f172a" strokeWidth="3" strokeLinecap="round" />
      <circle cx="24" cy="4.5" r="2.5" fill="#FF2D20" stroke="#0f172a" strokeWidth="2" />
      <rect x="6" y="11" width="36" height="30" rx="9" fill="#0A84FF" stroke="#0f172a" strokeWidth="3" />
      <rect x="12" y="19" width="24" height="14" rx="6" fill="#0f172a" />
      <circle cx="19.5" cy="25" r="2.2" fill="#fff" />
      <circle cx="28.5" cy="25" r="2.2" fill="#fff" />
      <path d="M20 29.5c2.5 2 5.5 2 8 0" stroke="#FFD600" strokeWidth="2" strokeLinecap="round" />
    </svg>
  );
}

interface AgentHeaderProps {
  working: boolean;
  onReset: () => void;
}

export default function AgentHeader({ working, onReset }: AgentHeaderProps) {
  return (
    <section
      className={cn(CARD, 'sb-rise flex flex-wrap items-center gap-3 bg-yellow-400 px-3 py-3 sm:gap-4 sm:px-5 sm:py-4')}
      style={riseStyle(0)}
    >
      <RobotAvatar />
      <div className="min-w-0 flex-1">
        <h2 className="text-xl font-extrabold tracking-tight text-slate-950 sm:text-3xl">
          Agen SkillBridge
        </h2>
      </div>
      <div className="flex w-full items-center justify-between gap-2 sm:w-auto sm:justify-end sm:gap-3">
        <span
          role="status"
          className="inline-flex shrink-0 items-center gap-2 rounded-full border-2 border-slate-900 bg-white px-2.5 py-1 text-[11px] font-bold text-slate-950 sm:px-3"
        >
          <span className="relative flex h-2.5 w-2.5">
            {working && <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-[#0A84FF] opacity-75" />}
            <span
              className={cn(
                'relative inline-flex h-2.5 w-2.5 rounded-full border border-slate-900',
                working ? 'bg-[#0A84FF]' : 'bg-green-400',
              )}
            />
          </span>
          {working ? 'Bekerja…' : 'Siaga'}
        </span>
        <Button
          className="whitespace-nowrap bg-blue-500 hover:bg-blue-600 hover:text-white"
          size="sm"
          disabled={working}
          onClick={onReset}
          aria-label="Mulai ulang sesi agen"
        >
          Mulai ulang
        </Button>
      </div>
    </section>
  );
}