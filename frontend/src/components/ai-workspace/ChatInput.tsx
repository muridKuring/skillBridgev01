import { useState, type FormEvent } from 'react';
import Button from '../ui/Button';

interface ChatInputProps {
  disabled: boolean;
  prompts: string[];
  onSend: (text: string) => void;
}

export default function ChatInput({ disabled, prompts, onSend }: ChatInputProps) {
  const [value, setValue] = useState('');

  const submit = (e: FormEvent) => {
    e.preventDefault();
    const text = value.trim();
    if (!text || disabled) return;
    onSend(text);
    setValue('');
  };

  return (
    <div className="border-t-2 border-slate-900 pt-4">
      <div className="mb-2.5">
        <p className="mb-2 text-xs font-extrabold text-slate-800">Mulai cepat</p>
        <div className="-mx-1 flex gap-2 overflow-x-auto px-1 pb-1" aria-label="Contoh instruksi">
          {prompts.map((p) => (
            <button
              key={p}
              type="button"
              disabled={disabled}
              onClick={() => onSend(p)}
              className="shrink-0 cursor-pointer whitespace-nowrap rounded-full border-2 border-slate-900 bg-white px-3 py-1.5 text-xs font-bold text-slate-800 shadow-[2px_2px_0px_#0f172a] transition-all hover:-translate-y-0.5 hover:bg-[#FFF7CC] hover:shadow-[3px_3px_0px_#0f172a] active:translate-y-0 active:shadow-none disabled:cursor-not-allowed disabled:opacity-50 disabled:shadow-none"
            >
              {p}
            </button>
          ))}
        </div>
      </div>

      <form onSubmit={submit} className="flex flex-col gap-2.5 sm:flex-row sm:gap-3">
        <input
          value={value}
          onChange={(e) => setValue(e.target.value)}
          maxLength={300}
          autoComplete="off"
          aria-label="Instruksi untuk agen"
          placeholder={disabled ? 'Agen sedang menjawab…' : 'Tulis pesan untuk agen…'}
          className="min-h-11 min-w-0 flex-1 rounded-lg border-2 border-slate-900 bg-[#FAF6EE] px-3.5 py-2.5 text-sm text-slate-950 placeholder:text-slate-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#0A84FF] focus:ring-offset-2"
        />
        <Button
          type="submit"
          variant="info"
          className="w-full sm:w-auto"
          disabled={disabled || !value.trim()}
        >
          Kirim →
        </Button>
      </form>
    </div>
  );
}