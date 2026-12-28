import { Check } from 'lucide-react';

interface CustomCheckboxProps {
  checked: boolean;
  onChange: (checked: boolean) => void;
  disabled?: boolean;
  ariaLabel?: string;
}

export function CustomCheckbox({
  checked,
  onChange,
  disabled = false,
  ariaLabel,
}: CustomCheckboxProps) {
  return (
    <button
      type="button"
      role="checkbox"
      aria-checked={checked}
      aria-label={ariaLabel}
      disabled={disabled}
      onClick={() => !disabled && onChange(!checked)}
      style={{
        backgroundColor: checked ? 'var(--ws-accent, #059669)' : 'var(--ws-surface, #ffffff)',
        borderColor: checked ? 'var(--ws-accent, #059669)' : 'var(--ws-border, #d4d4d8)',
        color: '#ffffff',
      }}
      className="inline-flex h-4.5 w-4.5 shrink-0 items-center justify-center rounded-md border transition cursor-pointer disabled:opacity-50"
    >
      {checked && <Check className="h-3 w-3 stroke-[3]" />}
    </button>
  );
}

interface CustomSwitchProps {
  checked: boolean;
  onChange: (checked: boolean) => void;
  disabled?: boolean;
  ariaLabel?: string;
}

export function CustomSwitch({
  checked,
  onChange,
  disabled = false,
  ariaLabel,
}: CustomSwitchProps) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={ariaLabel}
      disabled={disabled}
      onClick={() => !disabled && onChange(!checked)}
      style={{
        backgroundColor: checked
          ? 'var(--ws-accent, #059669)'
          : 'var(--ws-border, #d4d4d8)',
      }}
      className="relative inline-flex h-5.5 w-9.5 shrink-0 items-center rounded-full p-0.5 transition-colors cursor-pointer disabled:opacity-50"
    >
      <span
        className={`block h-4.5 w-4.5 rounded-full bg-white shadow-xs transition-transform ${
          checked ? 'translate-x-4' : 'translate-x-0'
        }`}
      />
    </button>
  );
}
