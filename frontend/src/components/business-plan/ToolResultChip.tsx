import { cn } from '../../utils/cn';

interface ToolResultChipProps {
  tool: string;
  status: 'running' | 'success';
}

/** Menunjukkan tool agen yang menghasilkan angka di halaman ini. */
export default function ToolResultChip({ tool, status }: ToolResultChipProps) {
  const running = status === 'running';
  return (
    <span
      role="status"
      className="inline-flex items-center gap-2 rounded-full border-2 border-slate-900 bg-white px-3 py-1 font-mono text-[11px] font-bold text-slate-950"
    >
      <span
        aria-hidden="true"
        className={cn(
          'h-2 w-2 rounded-full border border-slate-900',
          running ? 'animate-pulse bg-[#0A84FF]' : 'bg-green-400',
        )}
      />
      {tool} · {running ? 'Menghitung…' : 'Sukses'}
    </span>
  );
}