import { AllocatLogo } from '../AllocatLogo';

interface BrandMarkProps {
  size?: 'xs' | 'sm' | 'md' | 'lg' | 'xl';
  variant?: 'filled' | 'inverted' | 'mark';
  className?: string;
}

export function BrandMark({
  size = 'md',
  variant = 'filled',
  className = '',
}: BrandMarkProps) {
  return <AllocatLogo size={size} variant={variant} className={className} />;
}
