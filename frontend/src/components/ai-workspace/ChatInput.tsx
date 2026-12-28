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
    <div className="border-t border-slate-200 pt-4">
      <div className="mb-2.5">
        <p className="mb-2 text-xs font-semibold text-slate-600">Mulai cepat</p>
        <div className="-mx-1 flex gap-2 overflow-x-auto px-1 pb-1" aria-label="Contoh instruksi">
          {prompts.map((p) => (
            <button
              key={p}
              type="button"
              disabled={disabled}
              onClick={() => onSend(p)}
              className="shrink-0 cursor-pointer whitespace-nowrap rounded-full border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 transition-colors hover:border-blue-300 hover:bg-blue-50 hover:text-slate-950 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {p}
            </button>
          ))}
        </div>
      </div>

      <form onSubmit={submit} className="flex gap-3">
        <input
          value={value}
          onChange={(e) => setValue(e.target.value)}
          maxLength={300}
          autoComplete="off"
          aria-label="Instruksi untuk agen"
          placeholder={disabled ? 'Agen sedang menjawab…' : 'Tulis pesan untuk agen…'}
          className="min-w-0 flex-1 rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-950 placeholder:text-slate-500 focus:border-[#0A84FF] focus:outline-none focus:ring-2 focus:ring-[#0A84FF]/20"
        />
        <Button type="submit" variant="info" disabled={disabled || !value.trim()}>
          Kirim →
        </Button>
      </form>
    </div>
  );
}