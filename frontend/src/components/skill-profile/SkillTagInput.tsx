import { useId, useRef, useState, type KeyboardEvent } from 'react';
import { cn } from '../../utils/cn';

interface SkillTagInputProps {
  label: string;
  value: string[];
  onChange: (next: string[]) => void;
  suggestions: string[];
  max?: number;
  error?: string;
}

export default function SkillTagInput({ label, value, onChange, suggestions, max = 6, error }: SkillTagInputProps) {
  const id = useId();
  const inputRef = useRef<HTMLInputElement>(null);
  const [text, setText] = useState('');
  const full = value.length >= max;
  const has = (s: string) => value.some((v) => v.toLowerCase() === s.toLowerCase());

  const add = (raw: string) => {
    const v = raw.trim().replace(/\s+/g, ' ').slice(0, 30);
    setText('');
    if (!v || full || has(v)) return;
    onChange([...value, v]);
  };
  const remove = (s: string) => onChange(value.filter((x) => x !== s));

  const onKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter' || e.key === ',') {
      e.preventDefault();
      add(text);
    } else if (e.key === 'Backspace' && !text && value.length) {
      remove(value[value.length - 1]);
    }
  };

  const available = suggestions.filter((s) => !has(s)).slice(0, 6);

  return (
    <div>
      <div className="mb-1.5 flex items-center justify-between">
        <label htmlFor={id} className="text-xs font-bold text-slate-900">
          {label}
        </label>
        <span className="text-[11px] font-bold text-slate-500">
          {value.length}/{max}
        </span>
      </div>

      <div
        onClick={() => inputRef.current?.focus()}
        className={cn(
          'flex min-h-[3rem] cursor-text flex-wrap items-center gap-2 rounded-lg border-2 bg-[#FAF6EE] p-2.5',
          'focus-within:ring-2 focus-within:ring-[#0A84FF]',
          error ? 'border-red-600' : 'border-slate-900',
        )}
      >
        <ul className="contents" aria-label="Skill terpilih">
          {value.map((s) => (
            <li
              key={s}
              className="flex items-center gap-1 rounded-full border-2 border-slate-900 bg-white py-0.5 pl-3 pr-1 text-xs font-bold text-slate-950"
            >
              {s}
              <button
                type="button"
                onClick={() => remove(s)}
                aria-label={`Hapus ${s}`}
                className="flex h-5 w-5 cursor-pointer items-center justify-center rounded-full text-sm leading-none hover:bg-[#FF2D20]"
              >
                ×
              </button>
            </li>
          ))}
        </ul>
        <input
          ref={inputRef}
          id={id}
          value={text}
          disabled={full}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={onKeyDown}
          onBlur={() => add(text)}
          aria-invalid={!!error || undefined}
          aria-describedby={`${id}-help`}
          placeholder={full ? 'Batas skill tercapai' : value.length ? 'Tambah skill…' : 'Ketik skill, lalu tekan Enter'}
          className="min-w-[8rem] flex-1 bg-transparent text-sm text-slate-950 outline-none placeholder:text-slate-500"
        />
      </div>

      <p id={`${id}-help`} className={cn('mt-1.5 text-xs', error ? 'font-bold text-red-700' : 'text-slate-600')}>
        {error ?? 'Tekan Enter atau koma untuk menambah. Backspace menghapus yang terakhir.'}
      </p>

      {available.length > 0 && !full && (
        <div className="mt-2 flex flex-wrap items-center gap-1.5">
          <span className="text-[11px] font-bold text-slate-500">Saran:</span>
          {available.map((s) => (
            <button
              key={s}
              type="button"
              onClick={() => add(s)}
              className="cursor-pointer rounded-full border-2 border-dashed border-slate-400 px-2.5 py-0.5 text-[11px] font-bold text-slate-700 transition-colors hover:border-slate-900 hover:bg-[#FFF7CC] hover:text-slate-950"
            >
              + {s}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}