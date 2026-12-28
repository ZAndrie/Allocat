interface AllocatLogoProps {
  size?: 'xs' | 'sm' | 'md' | 'lg' | 'xl';
  variant?: 'filled' | 'inverted' | 'mark';
  className?: string;
}

const SIZE_CLASSES: Record<NonNullable<AllocatLogoProps['size']>, string> = {
  xs: 'h-7 w-7',
  sm: 'h-8 w-8',
  md: 'h-9 w-9',
  lg: 'h-10 w-10',
  xl: 'h-12 w-12',
};

/**
 * Handcrafted architectural monogram logo for Allocat:
 * a classical high-contrast serif "A" (echoing Times New Roman)
 * crossed by a warm brass-gold allocation bar inside a Banknote Forest Green seal.
 */
export function AllocatLogo({
  size = 'md',
  variant = 'filled',
  className = '',
}: AllocatLogoProps) {
  const isInverted = variant === 'inverted';
  const isMarkOnly = variant === 'mark';

  const sealFill = isInverted ? '#FAF9F5' : '#14532D';
  const frameStroke = isInverted
    ? 'rgba(20, 83, 45, 0.24)'
    : 'rgba(223, 194, 125, 0.34)';
  const letterFill = isInverted || isMarkOnly ? '#14532D' : '#FAF9F5';
  const barFill = isInverted || isMarkOnly ? '#B48A3E' : '#DFC27D';

  return (
    <span
      className={`inline-flex shrink-0 items-center justify-center ${SIZE_CLASSES[size]} ${className}`}
      aria-hidden="true"
    >
      <svg
        viewBox="0 0 64 64"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className="h-full w-full"
      >
        {/* Heritage Banknote Seal Container */}
        {!isMarkOnly && (
          <>
            <rect width="64" height="64" rx="14" fill={sealFill} />
            <rect
              x="4.5"
              y="4.5"
              width="55"
              height="55"
              rx="10"
              stroke={frameStroke}
              strokeWidth="1"
            />
          </>
        )}

        {/* Horizontal Gold Allocation Bar — tucked cleanly behind the sculpted A legs */}
        <rect x="22.2" y="36.2" width="18.3" height="3.4" rx="0.7" fill={barFill} />

        {/* Classical High-Contrast Serif "A" (thin left upstroke, bold right stem, bracketed serifs) */}
        <path
          d="M 30.8 13.5 H 33.2 L 47.8 46.5 Q 48.3 47.3 51.0 47.4 V 49.6 H 37.4 V 47.4 Q 40.3 47.3 40.6 46.5 L 30.6 23.9 L 20.6 46.5 Q 20.9 47.3 24.0 47.4 V 49.6 H 13.0 V 47.4 Q 15.7 47.3 16.2 46.5 Z"
          fill={letterFill}
        />
      </svg>
    </span>
  );
}
