// Route-level screens, grouped by where they live in the app.

// Public (no account needed)
export { LandingPage } from './public/LandingPage';
export { SharedPotPublicPage } from './public/SharedPotPublicPage';

// Authentication
export { LoginPage } from './auth/LoginPage';
export { RegisterPage } from './auth/RegisterPage';

// First-run setup
export { OnboardingPage } from './onboarding/OnboardingPage';

// Signed-in workspace
export { DashboardPage } from './workspace/DashboardPage';
export { AnalyticsPage } from './workspace/AnalyticsPage';
export { WalletsPage } from './workspace/WalletsPage';
export { PlanPage } from './workspace/PlanPage';
export { LedgerPage } from './workspace/LedgerPage';
export { ArchiveTrashPage } from './workspace/ArchiveTrashPage';
export { SettingsPage } from './workspace/SettingsPage';
