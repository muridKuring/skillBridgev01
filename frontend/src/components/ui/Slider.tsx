import { useId } from 'react';
import { cn } from '../../utils/cn';

const THUMB = 22;

interface SliderProps {
  label: string;
  value: number;
  min: number;
  max: number;
  onChange: (value: number) => void;
  unit?: string;
  className?: string;
  disabled?: boolean;
}

/** Slider bergaya neo-brutalism. Input range asli ada di atas (transparan) agar keyboard dan sentuhan tetap berfungsi. */
export default function Slider({
  label,
  value,
  min,
  max,
  onChange,
  unit,
  className,
  disabled = false,
}: SliderProps) {
  const id = useId();
  const clamp = (n: number) => Math.min(max, Math.max(min, Math.round(n)));
  const ratio = max > min ? (value - min) / (max - min) : 0;

  return (
    <div className={cn(className, disabled && 'opacity-60')}>
      <label htmlFor={id} className="mb-1.5 block text-xs font-bold text-slate-950">
        {label}
      </label>
      <div className="flex items-center gap-4">
        <div className="relative h-8 flex-1">
          <input
            id={id}
            type="range"
            min={min}
            max={max}
            step={1}
            value={value}
            disabled={disabled}
            onChange={(e) => {
              if (!disabled) onChange(clamp(Number(e.target.value)));
            }}
            aria-valuetext={unit ? `${value} ${unit}` : String(value)}
            className={cn(
              'peer absolute inset-0 z-10 h-full w-full opacity-0',
              disabled ? 'cursor-not-allowed' : 'cursor-pointer',
            )}
          />
          <div
            aria-hidden="true"
            className="absolute inset-x-0 top-1/2 h-3 -translate-y-1/2 overflow-hidden rounded-full border-2 border-slate-900 bg-white"
          >
            <div
              className="h-full bg-[#0A84FF]"
              style={{ width: `calc((100% - ${THUMB}px) * ${ratio} + ${THUMB / 2}px)` }}
            />
          </div>
          <div
            aria-hidden="true"
            className={cn(
              'pointer-events-none absolute top-1/2 h-[22px] w-[22px] -translate-y-1/2 rounded-full border-2 border-slate-900 bg-[#0A84FF] shadow-[2px_2px_0px_#0f172a] transition-transform',
              'peer-focus-visible:ring-2 peer-focus-visible:ring-[#0A84FF] peer-focus-visible:ring-offset-2',
              !disabled && 'peer-active:scale-110',
            )}
            style={{ left: `calc((100% - ${THUMB}px) * ${ratio})` }}
          />
        </div>

        <input
          type="number"
          inputMode="numeric"
          min={min}
          max={max}
          value={value}
          disabled={disabled}
          aria-label={`${label}, isi angka`}
          onChange={(e) => {
            if (!disabled && e.target.value !== '') {
              onChange(clamp(Number(e.target.value)));
            }
          }}
          className={cn(
            'w-16 shrink-0 rounded-lg border-2 border-slate-900 bg-[#FAF6EE] py-2 text-center text-sm font-bold text-slate-950 [appearance:textfield] focus:outline-none focus:ring-2 focus:ring-[#0A84FF] [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none',
            disabled && 'cursor-not-allowed',
          )}
        />
      </div>
    </div>
  );
}