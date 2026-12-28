/**
 * Consistent Required (*) and Optional indicators used across all Allocat forms.
 * Keeps visual hierarchy clear and calm without cluttered badges.
 */

export function RequiredMark() {
  return (
    <>
      <span className="ml-0.5 font-semibold text-rose-600" aria-hidden="true">
        *
      </span>
      <span className="sr-only"> (required)</span>
    </>
  );
}

export function OptionalTag() {
  return (
    <span className="ml-1.5 inline-flex items-center rounded border border-[#E4E4E7] bg-[#F4F4F5] px-1.5 py-0.5 text-[10px] font-medium leading-none tracking-normal normal-case text-[#71717A] align-middle">
      Optional
    </span>
  );
}

export function FieldLegend({ className = '' }: { className?: string }) {
  return (
    <p className={`text-xs text-[#71717A] ${className}`}>
      Fields marked <span className="font-semibold text-rose-600">*</span> are required.
    </p>
  );
}
