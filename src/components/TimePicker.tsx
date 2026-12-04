import { TimeField } from "./TimeField";

export function TimePicker({
  label,
  value,
  onChange,
  disabled = false,
  pickerBaseValue,
}: {
  label: string;
  value: string | null;
  onChange: (nextIso: string) => void;
  disabled?: boolean;
  pickerBaseValue?: string;
}) {
  return (
    <TimeField
      label={label}
      value={value}
      valueFormat="12h"
      variant="field"
      onChange={onChange}
      disabled={disabled}
      pickerBaseValue={pickerBaseValue}
    />
  );
}
