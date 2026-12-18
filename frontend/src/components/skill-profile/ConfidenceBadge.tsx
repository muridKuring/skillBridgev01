import Badge, { type BadgeTone } from '../ui/Badge';
import type { Confidence } from '../../types/skill';
import { cn } from '../../utils/cn';

const LEVEL: Record<Confidence, { tone: BadgeTone; bars: number }> = {
  Rendah: { tone: 'red', bars: 1 },
  Sedang: { tone: 'blue', bars: 2 },
  Tinggi: { tone: 'yellow', bars: 3 },
};
const BAR_HEIGHT = ['h-1.5', 'h-2.5', 'h-3.5'];

export default function ConfidenceBadge({ confidence }: { confidence: Confidence }) {
  const { tone, bars } = LEVEL[confidence];
  return (
    <Badge tone={tone} className="gap-2 px-3 py-1">
      <span aria-hidden="true" className="flex items-end gap-0.5">
        {BAR_HEIGHT.map((h, i) => (
          <span key={h} className={cn('w-1 rounded-sm bg-slate-950', h, i >= bars && 'opacity-25')} />
        ))}
      </span>
      Keyakinan: {confidence}
    </Badge>
  );
}