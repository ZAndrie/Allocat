interface GoogleAuthButtonProps {
  label?: string;
  busy?: boolean;
  disabled?: boolean;
  onClick: () => void;
}

/**
 * Editorial "Continue with Google" pill button styled to match Allocat's auth forms.
 */
export function GoogleAuthButton({
  label = 'Continue with Google',
  busy = false,
  disabled = false,
  onClick,
}: GoogleAuthButtonProps) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled || busy}
      className="w-full inline-flex items-center justify-center gap-2.5 rounded-full border border-[#D4D4D8] bg-white px-6 py-3 text-[15px] font-medium text-[#18181B] hover:border-[#18181B]/45 hover:bg-[#FAFAFA] transition cursor-pointer disabled:opacity-50"
    >
      <svg
        aria-hidden="true"
        viewBox="0 0 24 24"
        className="h-4.5 w-4.5 shrink-0"
      >
        <path
          fill="#4285F4"
          d="M23.49 12.27c0-.79-.07-1.54-.2-2.27H12v4.3h6.44a5.51 5.51 0 0 1-2.39 3.62v3h3.87c2.26-2.08 3.57-5.15 3.57-8.65z"
        />
        <path
          fill="#34A853"
          d="M12 24c3.24 0 5.95-1.07 7.93-2.91l-3.87-3c-1.07.72-2.44 1.15-4.06 1.15-3.12 0-5.77-2.11-6.71-4.95H1.29v3.1A12 12 0 0 0 12 24z"
        />
        <path
          fill="#FBBC05"
          d="M5.29 14.29A7.18 7.18 0 0 1 4.91 12c0-.79.14-1.56.38-2.29V6.61H1.29a12 12 0 0 0 0 10.78l4-3.1z"
        />
        <path
          fill="#EA4335"
          d="M12 4.76c1.76 0 3.34.61 4.59 1.8l3.44-3.44C17.94 1.18 15.24 0 12 0A12 12 0 0 0 1.29 6.61l4 3.1C6.23 6.87 8.88 4.76 12 4.76z"
        />
      </svg>
      <span>{busy ? 'Connecting Google...' : label}</span>
    </button>
  );
}
