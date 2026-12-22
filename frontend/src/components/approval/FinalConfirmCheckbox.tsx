import Checkbox from '../ui/Checkbox';

interface FinalConfirmCheckboxProps {
  checked: boolean;
  label?: string;
  helperNote?: string;
  onChange: (checked: boolean) => void;
  onPreview: () => void;
}

/** Konfirmasi wajib sebelum menyetujui aksi Tingkat 3 yang tidak bisa ditarik kembali. */
export default function FinalConfirmCheckbox({
  checked,
  label = 'Konfirmasi akhir: saya sudah memeriksa pratinjau penuh',
  helperNote,
  onChange,
  onPreview,
}: FinalConfirmCheckboxProps) {
  return (
    <div className="space-y-1.5">
      <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
        <Checkbox
          checked={checked}
          onChange={onChange}
          label={label}
          className="text-xs font-bold sm:text-sm"
        />
        <span className="text-xs text-slate-600">(Wajib)</span>
        <button
          type="button"
          onClick={onPreview}
          className="cursor-pointer text-xs font-extrabold text-slate-950 underline underline-offset-4 hover:text-[#0A84FF]"
        >
          Buka pratinjau
        </button>
      </div>
      {helperNote && (
        <p className="rounded-lg border border-slate-900 bg-[#FFF7CC] px-3 py-1.5 text-xs font-semibold text-slate-900">
          {helperNote}
        </p>
      )}
    </div>
  );
}