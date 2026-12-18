import Checkbox from '../ui/Checkbox';

interface FinalConfirmCheckboxProps {
  checked: boolean;
  onChange: (checked: boolean) => void;
  onPreview: () => void;
}

/** Konfirmasi wajib sebelum aksi yang tidak bisa ditarik. */
export default function FinalConfirmCheckbox({ checked, onChange, onPreview }: FinalConfirmCheckboxProps) {
  return (
    <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
      <Checkbox
        checked={checked}
        onChange={onChange}
        label="Konfirmasi akhir: saya sudah memeriksa pratinjau penuh"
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
  );
}