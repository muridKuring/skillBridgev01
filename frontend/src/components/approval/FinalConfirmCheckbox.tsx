import Checkbox from '../ui/Checkbox';

export default function FinalConfirmCheckbox({
  checked,
  onChange,
}: {
  checked: boolean;
  onChange: (value: boolean) => void;
}) {
  return (
    <Checkbox
      checked={checked}
      label="Saya sudah meninjau aset ini."
      onChange={onChange}
    />
  );
}
