import { useEffect, useId, useRef, useState } from 'react';
import { Check, ChevronDown } from 'lucide-react';

export interface SelectOption {
  value: string;
  label: string;
  hint?: string;
  disabled?: boolean;
}

interface CustomSelectProps {
  value: string;
  onChange: (value: string) => void;
  options: SelectOption[];
  placeholder?: string;
  disabled?: boolean;
  className?: string;
  buttonClassName?: string;
  size?: 'sm' | 'md';
  id?: string;
  ariaLabel?: string;
}

export function CustomSelect({
  value,
  onChange,
  options,
  placeholder = 'Select an option',
  disabled = false,
  className = '',
  buttonClassName = '',
  size = 'md',
  id,
  ariaLabel,
}: CustomSelectProps) {
  const [open, setOpen] = useState(false);
  const [highlightedIndex, setHighlightedIndex] = useState(-1);
  const [openUpward, setOpenUpward] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const listboxId = useId();

  const selectedOption = options.find((opt) => opt.value === value);

  useEffect(() => {
    if (!open) return;

    const handlePointerDown = (e: MouseEvent) => {
      if (rootRef.current && !rootRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setOpen(false);
      }
    };

    document.addEventListener('mousedown', handlePointerDown);
    document.addEventListener('keydown', handleKey);
    return () => {
      document.removeEventListener('mousedown', handlePointerDown);
      document.removeEventListener('keydown', handleKey);
    };
  }, [open]);

  const toggleOpen = () => {
    if (disabled) return;
    if (!open && rootRef.current) {
      const rect = rootRef.current.getBoundingClientRect();
      const spaceBelow = window.innerHeight - rect.bottom;
      setOpenUpward(spaceBelow < 240 && rect.top > spaceBelow);
      const currentIdx = options.findIndex((o) => o.value === value);
      setHighlightedIndex(currentIdx >= 0 ? currentIdx : 0);
    }
    setOpen((prev) => !prev);
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLButtonElement>) => {
    if (disabled) return;
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      if (!open) {
        toggleOpen();
        return;
      }
      const dir = e.key === 'ArrowDown' ? 1 : -1;
      let next = highlightedIndex + dir;
      if (next < 0) next = options.length - 1;
      if (next >= options.length) next = 0;
      setHighlightedIndex(next);
    } else if (e.key === 'Enter' || e.key === ' ') {
      if (open && highlightedIndex >= 0 && options[highlightedIndex]) {
        e.preventDefault();
        const opt = options[highlightedIndex];
        if (!opt.disabled) {
          onChange(opt.value);
          setOpen(false);
        }
      }
    }
  };

  const sizePadding = size === 'sm' ? 'px-3 py-2 text-xs' : 'px-3.5 py-2.5 text-sm';

  return (
    <div ref={rootRef} className={`relative w-full ${className}`}>
      <button
        id={id}
        type="button"
        disabled={disabled}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={listboxId}
        aria-label={ariaLabel}
        onClick={toggleOpen}
        onKeyDown={handleKeyDown}
        style={{
          backgroundColor: 'var(--ws-surface, #ffffff)',
          color: selectedOption ? 'var(--ws-text, #18181b)' : 'var(--ws-text-muted, #71717a)',
          borderColor: open ? 'var(--ws-accent, #059669)' : 'var(--ws-border, #e4e4e7)',
          boxShadow: open ? '0 0 0 2px var(--ws-accent-soft, rgba(16,185,129,0.14))' : undefined,
        }}
        className={`w-full flex items-center justify-between gap-2 rounded-xl border text-left transition cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed ${sizePadding} ${buttonClassName}`}
      >
        <span className="truncate font-medium">
          {selectedOption ? selectedOption.label : placeholder}
        </span>
        <ChevronDown
          className={`h-4 w-4 shrink-0 transition-transform duration-150 ${open ? 'rotate-180' : ''}`}
          style={{ color: 'var(--ws-text-muted, #71717a)' }}
        />
      </button>

      {open && (
        <ul
          id={listboxId}
          role="listbox"
          style={{
            backgroundColor: 'var(--ws-surface, #ffffff)',
            borderColor: 'var(--ws-border, #e4e4e7)',
            color: 'var(--ws-text, #18181b)',
          }}
          className={`absolute left-0 right-0 z-50 max-h-60 overflow-y-auto rounded-xl border p-1 shadow-xl ${
            openUpward ? 'bottom-full mb-1.5' : 'top-full mt-1.5'
          }`}
        >
          {options.length === 0 ? (
            <li
              className="px-3 py-2 text-xs"
              style={{ color: 'var(--ws-text-muted, #71717a)' }}
            >
              No options available
            </li>
          ) : (
            options.map((opt, idx) => {
              const isSelected = opt.value === value;
              const isHighlighted = idx === highlightedIndex;
              return (
                <li key={opt.value} role="option" aria-selected={isSelected}>
                  <button
                    type="button"
                    disabled={opt.disabled}
                    onMouseEnter={() => setHighlightedIndex(idx)}
                    onClick={() => {
                      if (opt.disabled) return;
                      onChange(opt.value);
                      setOpen(false);
                    }}
                    style={{
                      backgroundColor: isSelected
                        ? 'var(--ws-accent-soft, #ecfdf5)'
                        : isHighlighted
                        ? 'var(--ws-surface-muted, #f4f4f5)'
                        : 'transparent',
                      color: opt.disabled
                        ? 'var(--ws-text-muted, #a1a1aa)'
                        : 'var(--ws-text, #18181b)',
                    }}
                    className="w-full flex items-center justify-between gap-2 rounded-lg px-3 py-2 text-left text-xs transition cursor-pointer disabled:cursor-not-allowed"
                  >
                    <span className="min-w-0">
                      <span className={`block truncate ${isSelected ? 'font-bold' : 'font-medium'}`}>
                        {opt.label}
                      </span>
                      {opt.hint && (
                        <span
                          className="block truncate text-[11px]"
                          style={{ color: 'var(--ws-text-muted, #71717a)' }}
                        >
                          {opt.hint}
                        </span>
                      )}
                    </span>
                    {isSelected && (
                      <Check
                        className="h-3.5 w-3.5 shrink-0"
                        style={{ color: 'var(--ws-accent, #059669)' }}
                      />
                    )}
                  </button>
                </li>
              );
            })
          )}
        </ul>
      )}
    </div>
  );
}
