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
      <div className="-mx-1 mb-3 flex gap-2 overflow-x-auto px-1 pb-1" aria-label="Contoh instruksi">
        {prompts.map((p) => (
          <button
            key={p}
            type="button"
            disabled={disabled}
            onClick={() => onSend(p)}
            className="shrink-0 cursor-pointer whitespace-nowrap rounded-full border-2 border-dashed border-slate-400 px-3 py-1 text-xs font-bold text-slate-700 transition-colors hover:border-slate-900 hover:bg-[#FFF7CC] hover:text-slate-950 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {p}
          </button>
        ))}
      </div>

      <form onSubmit={submit} className="flex gap-3">
        <input
          value={value}
          onChange={(e) => setValue(e.target.value)}
          maxLength={300}
          autoComplete="off"
          aria-label="Instruksi untuk Agent"
          placeholder={disabled ? 'Agent sedang menjawab…' : 'Tulis instruksi untuk Agent...'}
          className="min-w-0 flex-1 rounded-lg border-2 border-slate-900 bg-[#FAF6EE] px-3.5 py-2.5 text-sm text-slate-950 placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-[#0A84FF]"
        />
        <Button type="submit" variant="info" disabled={disabled || !value.trim()}>
          Kirim →
        </Button>
      </form>
    </div>
  );
}