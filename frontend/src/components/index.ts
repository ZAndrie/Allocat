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

// Legal documents modal
export { LegalDocumentModal } from './legal/LegalDocumentModal';

// Generic UI primitives
export { AppErrorBoundary } from './ui/AppErrorBoundary';
export { ConfirmDialog } from './ui/ConfirmDialog';
export { CustomDatePicker } from './ui/CustomDatePicker';
export { CustomSelect, type SelectOption } from './ui/CustomSelect';
export { CustomCheckbox, CustomSwitch } from './ui/CustomToggle';
export { OptionalTag, RequiredMark } from './ui/FieldLabel';
export { GoogleAuthButton } from './ui/GoogleAuthButton';
export { GoogleSyncPanel } from './settings/GoogleSyncPanel';
export { SecurityCenterPanel } from './settings/SecurityCenterPanel';
export { AppIcon, PICKABLE_ICONS } from './ui/Icon';
export { IdleSessionGuard } from './ui/IdleSessionGuard';
export {
  PasswordStrengthMeter,
  evaluatePasswordStrength,
} from './ui/PasswordStrengthMeter';
