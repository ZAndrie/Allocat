// Shared UI building blocks, grouped by purpose.
// Import from 'components' in pages; inside components/, import siblings by relative path.

// Brand
export { AllocatLogo } from './brand/AllocatLogo';

// Charts & visual summaries
export { BurnRateChart } from './charts/BurnRateChart';
export { SafeToSpendGauge } from './charts/SafeToSpendGauge';

// Bottom sheets / dialogs for logging money & app install
export { ExpenseSheet } from './sheets/ExpenseSheet';
export { IncomeSheet } from './sheets/IncomeSheet';
export { InstallAppModal } from './sheets/InstallAppModal';
export { SharedPotDetailSheet } from './sheets/SharedPotDetailSheet';

// Generic UI primitives
export { FieldLegend, OptionalTag, RequiredMark } from './ui/FieldLabel';
export { AppIcon, PICKABLE_ICONS } from './ui/Icon';
