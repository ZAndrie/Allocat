import type {
  AllowanceCycle,
  CategoryDomain,
  FinancialNature,
  TrackerPresetId,
} from './types';

export interface SeedCategoryTemplate {
  key: string;
  domain: CategoryDomain;
  name: string;
  financial_nature: FinancialNature;
  icon: string;
  color: string;
  sort_order: number;
  typicalRangeLabel: string;
}

export interface SeedQuickLogTemplate {
  label: string;
  amount_cents: number;
  categoryKey: string;
  icon: string;
  sort_order: number;
}

export interface SeedGoalTemplate {
  name: string;
  target_amount_cents: number;
  icon: string;
  color: string;
  description: string;
}

export interface TrackerPresetDefinition {
  id: TrackerPresetId;
  title: string;
  subtitle: string;
  defaultCycle: AllowanceCycle;
  defaultEssentialFloorCents: number;
  categories: SeedCategoryTemplate[];
  quickLogs: SeedQuickLogTemplate[];
}

export const UNIVERSAL_CATEGORIES: SeedCategoryTemplate[] = [
  // Domain 1: Core Essentials
  {
    key: 'food',
    domain: 'CAMPUS_ESSENTIALS',
    name: 'Food, Dining & Groceries',
    financial_nature: 'ESSENTIAL',
    icon: 'Utensils',
    color: '#F59E0B',
    sort_order: 1,
    typicalRangeLabel: 'Daily meals & groceries',
  },
  {
    key: 'transport',
    domain: 'CAMPUS_ESSENTIALS',
    name: 'Transit, Commute & Fuel',
    financial_nature: 'ESSENTIAL',
    icon: 'Bus',
    color: '#0D9488',
    sort_order: 2,
    typicalRangeLabel: 'Fare, ride-hailing, gas',
  },
  {
    key: 'internet',
    domain: 'CAMPUS_ESSENTIALS',
    name: 'Mobile Data & Internet',
    financial_nature: 'ESSENTIAL',
    icon: 'Wifi',
    color: '#0284C7',
    sort_order: 3,
    typicalRangeLabel: 'Load, fiber, phone plan',
  },
  {
    key: 'housing',
    domain: 'CAMPUS_ESSENTIALS',
    name: 'Rent, Housing & Utilities',
    financial_nature: 'OBLIGATION',
    icon: 'Home',
    color: '#475569',
    sort_order: 4,
    typicalRangeLabel: 'Rent, electricity, water',
  },
  // Domain 2: Work, Study & Projects
  {
    key: 'work_tools',
    domain: 'ACADEMIC_COSTS',
    name: 'Work, Study & Supplies',
    financial_nature: 'ACADEMIC',
    icon: 'BookOpen',
    color: '#6366F1',
    sort_order: 5,
    typicalRangeLabel: 'Gear, printing, courses',
  },
  {
    key: 'health',
    domain: 'ACADEMIC_COSTS',
    name: 'Health, Pharmacy & Care',
    financial_nature: 'ESSENTIAL',
    icon: 'ShieldCheck',
    color: '#10B981',
    sort_order: 6,
    typicalRangeLabel: 'Meds, checkups, wellness',
  },
  {
    key: 'projects',
    domain: 'ACADEMIC_COSTS',
    name: 'Projects & Equipment',
    financial_nature: 'ACADEMIC',
    icon: 'Laptop',
    color: '#8B5CF6',
    sort_order: 7,
    typicalRangeLabel: 'Hardware, materials, tools',
  },
  {
    key: 'fees',
    domain: 'ACADEMIC_COSTS',
    name: 'Bills, Fees & Memberships',
    financial_nature: 'OBLIGATION',
    icon: 'Users',
    color: '#7C3AED',
    sort_order: 8,
    typicalRangeLabel: 'Dues, permits, insurance',
  },
  // Domain 3: Lifestyle & Discretionary
  {
    key: 'coffee_social',
    domain: 'PERSONAL_DISCRETIONARY',
    name: 'Coffee, Treats & Hangouts',
    financial_nature: 'DISCRETIONARY',
    icon: 'Coffee',
    color: '#EC4899',
    sort_order: 9,
    typicalRangeLabel: 'Cafes, dining out, leisure',
  },
  {
    key: 'subscriptions',
    domain: 'PERSONAL_DISCRETIONARY',
    name: 'Digital Subscriptions',
    financial_nature: 'DISCRETIONARY',
    icon: 'Smartphone',
    color: '#0EA5E9',
    sort_order: 10,
    typicalRangeLabel: 'Streaming, cloud, apps',
  },
  {
    key: 'unexpected',
    domain: 'PERSONAL_DISCRETIONARY',
    name: 'Shopping & Buffer',
    financial_nature: 'CONTINGENCY',
    icon: 'ShieldAlert',
    color: '#EF4444',
    sort_order: 11,
    typicalRangeLabel: 'Misc & surprise costs',
  },
];

export const STUDENT_CATEGORIES: SeedCategoryTemplate[] = [
  {
    key: 'meals',
    domain: 'CAMPUS_ESSENTIALS',
    name: 'Meals & Snacks',
    financial_nature: 'DISCRETIONARY',
    icon: 'Utensils',
    color: '#F59E0B',
    sort_order: 1,
    typicalRangeLabel: 'Daily meals & snacks',
  },
  {
    key: 'commute',
    domain: 'CAMPUS_ESSENTIALS',
    name: 'Daily Fare / Commute',
    financial_nature: 'ESSENTIAL',
    icon: 'Bus',
    color: '#0D9488',
    sort_order: 2,
    typicalRangeLabel: 'Transit & fares',
  },
  {
    key: 'mobile_data',
    domain: 'CAMPUS_ESSENTIALS',
    name: 'Mobile Data & Load',
    financial_nature: 'ESSENTIAL',
    icon: 'Wifi',
    color: '#0284C7',
    sort_order: 3,
    typicalRangeLabel: 'Data passes & load',
  },
  {
    key: 'boarding_house',
    domain: 'CAMPUS_ESSENTIALS',
    name: 'Dorm / Rent & Utilities',
    financial_nature: 'OBLIGATION',
    icon: 'Home',
    color: '#475569',
    sort_order: 4,
    typicalRangeLabel: 'Monthly housing',
  },
  {
    key: 'printing',
    domain: 'ACADEMIC_COSTS',
    name: 'Printing & Photocopies',
    financial_nature: 'ACADEMIC',
    icon: 'Printer',
    color: '#6366F1',
    sort_order: 5,
    typicalRangeLabel: 'Handouts & prints',
  },
  {
    key: 'school_supplies',
    domain: 'ACADEMIC_COSTS',
    name: 'Study Supplies',
    financial_nature: 'ACADEMIC',
    icon: 'BookOpen',
    color: '#3B82F6',
    sort_order: 6,
    typicalRangeLabel: 'Notebooks, pens, books',
  },
  {
    key: 'lab_projects',
    domain: 'ACADEMIC_COSTS',
    name: 'Lab & Project Materials',
    financial_nature: 'ACADEMIC',
    icon: 'FlaskConical',
    color: '#8B5CF6',
    sort_order: 7,
    typicalRangeLabel: 'Project materials',
  },
  {
    key: 'org_dues',
    domain: 'ACADEMIC_COSTS',
    name: 'Org Fees & Group Dues',
    financial_nature: 'OBLIGATION',
    icon: 'Users',
    color: '#7C3AED',
    sort_order: 8,
    typicalRangeLabel: 'Periodic dues',
  },
  {
    key: 'social_coffee',
    domain: 'PERSONAL_DISCRETIONARY',
    name: 'Social Hangouts & Coffee',
    financial_nature: 'DISCRETIONARY',
    icon: 'Coffee',
    color: '#EC4899',
    sort_order: 9,
    typicalRangeLabel: 'Cafes & hangouts',
  },
  {
    key: 'subscriptions',
    domain: 'PERSONAL_DISCRETIONARY',
    name: 'Digital Subscriptions',
    financial_nature: 'DISCRETIONARY',
    icon: 'Smartphone',
    color: '#0EA5E9',
    sort_order: 10,
    typicalRangeLabel: 'Apps & streaming',
  },
  {
    key: 'unexpected_buffer',
    domain: 'PERSONAL_DISCRETIONARY',
    name: 'Unexpected Buffer',
    financial_nature: 'CONTINGENCY',
    icon: 'ShieldAlert',
    color: '#EF4444',
    sort_order: 11,
    typicalRangeLabel: 'Contingency reserve',
  },
];

// Backward-compatible exports
export const DEFAULT_CAMPUS_CATEGORIES = UNIVERSAL_CATEGORIES;

export const DEFAULT_QUICK_LOG_PRESETS: SeedQuickLogTemplate[] = [
  {
    label: 'Daily Commute',
    amount_cents: 4000,
    categoryKey: 'transport',
    icon: 'Bus',
    sort_order: 1,
  },
  {
    label: 'Lunch / Meal',
    amount_cents: 12000,
    categoryKey: 'food',
    icon: 'Utensils',
    sort_order: 2,
  },
  {
    label: 'Coffee / Snack',
    amount_cents: 8000,
    categoryKey: 'coffee_social',
    icon: 'Coffee',
    sort_order: 3,
  },
  {
    label: 'Data / Load',
    amount_cents: 5000,
    categoryKey: 'internet',
    icon: 'Wifi',
    sort_order: 4,
  },
];

export const TRACKER_PRESETS: TrackerPresetDefinition[] = [
  {
    id: 'GENERAL',
    title: 'Everyday Personal',
    subtitle: 'Balanced categories for daily meals, bills, transit & savings',
    defaultCycle: 'BIWEEKLY',
    defaultEssentialFloorCents: 15000,
    categories: UNIVERSAL_CATEGORIES,
    quickLogs: DEFAULT_QUICK_LOG_PRESETS,
  },
  {
    id: 'PROFESSIONAL',
    title: 'Salaried / Professional',
    subtitle: 'Built for bi-weekly or monthly paydays, bills & investments',
    defaultCycle: 'MONTHLY',
    defaultEssentialFloorCents: 25000,
    categories: UNIVERSAL_CATEGORIES,
    quickLogs: [
      { label: 'Work Commute', amount_cents: 8000, categoryKey: 'transport', icon: 'Bus', sort_order: 1 },
      { label: 'Workday Lunch', amount_cents: 18000, categoryKey: 'food', icon: 'Utensils', sort_order: 2 },
      { label: 'Coffee Break', amount_cents: 12000, categoryKey: 'coffee_social', icon: 'Coffee', sort_order: 3 },
      { label: 'Groceries', amount_cents: 50000, categoryKey: 'food', icon: 'Tag', sort_order: 4 },
    ],
  },
  {
    id: 'FREELANCER',
    title: 'Freelancer / Irregular',
    subtitle: 'Smooth out irregular client payouts across custom date ranges',
    defaultCycle: 'IRREGULAR',
    defaultEssentialFloorCents: 20000,
    categories: UNIVERSAL_CATEGORIES,
    quickLogs: [
      { label: 'Workspace Coffee', amount_cents: 14000, categoryKey: 'coffee_social', icon: 'Coffee', sort_order: 1 },
      { label: 'Meal / Delivery', amount_cents: 18000, categoryKey: 'food', icon: 'Utensils', sort_order: 2 },
      { label: 'Internet / Data', amount_cents: 10000, categoryKey: 'internet', icon: 'Wifi', sort_order: 3 },
      { label: 'Software / Tool', amount_cents: 25000, categoryKey: 'work_tools', icon: 'Laptop', sort_order: 4 },
    ],
  },
  {
    id: 'STUDENT',
    title: 'Student / Allowance',
    subtitle: 'Tailored for daily or weekly allowances, fares & study costs',
    defaultCycle: 'WEEKLY',
    defaultEssentialFloorCents: 10000,
    categories: STUDENT_CATEGORIES,
    quickLogs: [
      { label: 'Commute / Fare', amount_cents: 3000, categoryKey: 'commute', icon: 'Bus', sort_order: 1 },
      { label: 'Meal / Lunch', amount_cents: 7500, categoryKey: 'meals', icon: 'Utensils', sort_order: 2 },
      { label: 'Printing', amount_cents: 2000, categoryKey: 'printing', icon: 'Printer', sort_order: 3 },
      { label: 'Mobile Data', amount_cents: 2500, categoryKey: 'mobile_data', icon: 'Wifi', sort_order: 4 },
    ],
  },
  {
    id: 'MINIMAL',
    title: 'Minimal / Custom',
    subtitle: 'Just 5 clean starter categories—customize everything yourself',
    defaultCycle: 'WEEKLY',
    defaultEssentialFloorCents: 10000,
    categories: UNIVERSAL_CATEGORIES.slice(0, 4).concat([UNIVERSAL_CATEGORIES[8]]),
    quickLogs: DEFAULT_QUICK_LOG_PRESETS.slice(0, 2),
  },
];

export function getTrackerPreset(id: TrackerPresetId = 'GENERAL'): TrackerPresetDefinition {
  return TRACKER_PRESETS.find((p) => p.id === id) ?? TRACKER_PRESETS[0];
}

export const GOAL_TEMPLATES: SeedGoalTemplate[] = [
  {
    name: 'Emergency Fund',
    target_amount_cents: 500000,
    icon: 'ShieldCheck',
    color: '#0D9488',
    description: 'Safety buffer for medical, repair, or unexpected costs.',
  },
  {
    name: 'Travel & Vacation',
    target_amount_cents: 1000000,
    icon: 'Compass',
    color: '#0284C7',
    description: 'Flights, stays, and weekend getaway fund.',
  },
  {
    name: 'Laptop / Tech Upgrade',
    target_amount_cents: 2500000,
    icon: 'Laptop',
    color: '#7C3AED',
    description: 'Long-term device or workstation upgrade.',
  },
  {
    name: 'Education / Certification',
    target_amount_cents: 450000,
    icon: 'GraduationCap',
    color: '#4F46E5',
    description: 'Courses, exams, tuition, or professional fees.',
  },
];

// Backward-compatible alias
export const STUDENT_GOAL_TEMPLATES = GOAL_TEMPLATES;

export const INCOME_CATEGORIES: SeedCategoryTemplate[] = [
  {
    key: 'income_salary_allowance',
    domain: 'INCOME',
    name: 'Salary & Allowance',
    financial_nature: 'INCOME',
    icon: 'Banknote',
    color: '#10B981',
    sort_order: 101,
    typicalRangeLabel: 'Regular paycheck or allowance',
  },
  {
    key: 'income_freelance_gig',
    domain: 'INCOME',
    name: 'Freelance & Side Gig',
    financial_nature: 'INCOME',
    icon: 'Briefcase',
    color: '#0284C7',
    sort_order: 102,
    typicalRangeLabel: 'Client work, commissions, business',
  },
  {
    key: 'income_bonus_gifts',
    domain: 'INCOME',
    name: 'Bonus & Gifts',
    financial_nature: 'INCOME',
    icon: 'Gift',
    color: '#7C3AED',
    sort_order: 103,
    typicalRangeLabel: 'Bonuses, gifts, extra cash',
  },
  {
    key: 'income_refunds',
    domain: 'INCOME',
    name: 'Refunds & Cashback',
    financial_nature: 'INCOME',
    icon: 'RotateCcw',
    color: '#0D9488',
    sort_order: 104,
    typicalRangeLabel: 'Reimbursements, cashback, interest',
  },
];

export const CATEGORY_DOMAIN_LABELS: Record<CategoryDomain, string> = {
  CAMPUS_ESSENTIALS: 'Core Essentials',
  ACADEMIC_COSTS: 'Work, Study & Projects',
  PERSONAL_DISCRETIONARY: 'Lifestyle & Discretionary',
  INCOME: 'Income',
};
