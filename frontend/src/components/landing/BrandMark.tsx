import { useId } from 'react';
import type { CurrencyCode } from '../../core';
import { getCurrencySymbol } from '../../core';

interface BrandMarkProps {
  size?: 'sm' | 'md' | 'lg';
  currencyCode?: CurrencyCode;
  className?: string;
}

const SIZE_MAP = {
  sm: 'h-8 w-8 rounded-lg',
  md: 'h-9 w-9 rounded-xl',
  lg: 'h-10 w-10 rounded-xl',
};

/**
 * Refined SVG brand emblem echoing Allocat's Safe-to-Spend radial gauge arc
 * while staying multi-currency aware.
 */
export function BrandMark({
  size = 'md',
  currencyCode,
  className = '',
}: BrandMarkProps) {
  const gradientId = useId();
  const glyph = currencyCode ? getCurrencySymbol(currencyCode) : 'A';
  const fontSize = glyph.length > 1 ? 124 : 156;

  return (
    <div
      className={`relative inline-flex shrink-0 items-center justify-center overflow-hidden shadow-xs ring-1 ring-teal-700/15 ${SIZE_MAP[size]} ${className}`}
      aria-hidden="true"
    >
      <svg viewBox="0 0 512 512" className="h-full w-full">
        <defs>
          <linearGradient id={gradientId} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#0F766E" />
            <stop offset="100%" stopColor="#14B8A6" />
          </linearGradient>
        </defs>
        <rect width="512" height="512" fill={`url(#${gradientId})`} />
        <circle
          cx="256"
          cy="256"
          r="158"
          fill="none"
          stroke="rgba(255,255,255,0.24)"
          strokeWidth="30"
          strokeLinecap="round"
          strokeDasharray="720 320"
          transform="rotate(140 256 256)"
        />
        <circle
          cx="256"
          cy="256"
          r="158"
          fill="none"
          stroke="#FFFFFF"
          strokeWidth="30"
          strokeLinecap="round"
          strokeDasharray="490 520"
          transform="rotate(140 256 256)"
        />
        <text
          x="256"
          y="304"
          textAnchor="middle"
          fontFamily="system-ui, -apple-system, BlinkMacSystemFont, sans-serif"
          fontSize={fontSize}
          fontWeight="800"
          fill="#FFFFFF"
        >
          {glyph}
        </text>
      </svg>
    </div>
  );
}
