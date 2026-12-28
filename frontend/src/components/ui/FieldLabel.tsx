/**
 * Consistent Required (*) and Optional indicators styled to match
 * Allocat's Charcoal Black (#18181B), Emerald Green (#059669), and Cool Gray (#F4F4F5) palette.
 */

export function RequiredMark() {
  return (
    <>
      <span
        className="ml-0.5 font-normal"
        style={{ color: 'var(--ws-accent, #059669)' }}
        aria-hidden="true"
      >
        *
      </span>
      <span className="sr-only"> (required)</span>
    </>
  );
}

export function OptionalTag() {
  return (
    <span
      style={{
        borderColor: 'var(--ws-border, #E4E4E7)',
        backgroundColor: 'var(--ws-surface-muted, #F4F4F5)',
        color: 'var(--ws-text-muted, #71717A)',
      }}
      className="ml-1.5 inline-flex items-center rounded border px-1.5 py-0.5 text-[10px] font-normal leading-none tracking-normal normal-case align-middle"
    >
      Optional
    </span>
  );
}
