import type { ReactNode } from 'react';

/**
 * Consistent Required (*), Optional, and inline FieldHint indicators styled to match
 * Allocat's Charcoal Black (#18181B), Emerald Green (#059669), and Cool Gray (#F4F4F5) palette.
 */

export function RequiredMark() {
  return (
    <>
      <span className="ml-0.5 font-normal text-[#059669]" aria-hidden="true">
        *
      </span>
      <span className="sr-only"> (required)</span>
    </>
  );
}

export function OptionalTag() {
  return (
    <span className="ml-1.5 inline-flex items-center rounded border border-[#E4E4E7] bg-[#F4F4F5] px-1.5 py-0.5 text-[10px] font-normal leading-none tracking-normal normal-case text-[#71717A] align-middle">
      Optional
    </span>
  );
}

export function FieldHint({
  children,
  className = '',
}: {
  children: ReactNode;
  className?: string;
}) {
  return (
    <span className={`text-xs italic font-normal normal-case tracking-normal text-[#059669] ${className}`}>
      {children}
    </span>
  );
}
