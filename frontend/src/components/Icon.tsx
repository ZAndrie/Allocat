import {
  Banknote,
  BookOpen,
  Bus,
  Coffee,
  Compass,
  CreditCard,
  FlaskConical,
  GraduationCap,
  Home,
  Landmark,
  Laptop,
  PiggyBank,
  Printer,
  ShieldAlert,
  ShieldCheck,
  Smartphone,
  Sparkles,
  Tag,
  Users,
  Utensils,
  Wallet,
  Wifi,
  type LucideProps,
} from 'lucide-react';

const ICON_MAP: Record<string, React.ComponentType<LucideProps>> = {
  Banknote,
  BookOpen,
  Bus,
  Coffee,
  Compass,
  CreditCard,
  FlaskConical,
  GraduationCap,
  Home,
  Landmark,
  Laptop,
  PiggyBank,
  Printer,
  ShieldAlert,
  ShieldCheck,
  Smartphone,
  Sparkles,
  Tag,
  Users,
  Utensils,
  Wallet,
  Wifi,
};

export const PICKABLE_ICONS = [
  'Bus',
  'Utensils',
  'Printer',
  'Wifi',
  'Coffee',
  'BookOpen',
  'FlaskConical',
  'Home',
  'Users',
  'Smartphone',
  'ShieldCheck',
  'GraduationCap',
  'Compass',
  'Laptop',
  'PiggyBank',
  'Wallet',
  'Tag',
];

interface AppIconProps extends LucideProps {
  name: string;
}

export function AppIcon({ name, ...props }: AppIconProps) {
  const Component = ICON_MAP[name] ?? Tag;
  return <Component {...props} />;
}
