import type { CategoryDomain, FinancialNature } from './types';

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

export const DEFAULT_CAMPUS_CATEGORIES: SeedCategoryTemplate[] = [
  // Domain 1: Daily Campus Essentials
  {
    key: 'meals',
    domain: 'CAMPUS_ESSENTIALS',
    name: 'Campus Meals & Snacks',
    financial_nature: 'DISCRETIONARY',
    icon: 'Utensils',
    color: '#F59E0B',
    sort_order: 1,
    typicalRangeLabel: '₱50 – ₱120',
  },
  {
    key: 'commute',
    domain: 'CAMPUS_ESSENTIALS',
    name: 'Daily Fare / Commute',
    financial_nature: 'ESSENTIAL',
    icon: 'Bus',
    color: '#0D9488',
    sort_order: 2,
    typicalRangeLabel: '₱30 – ₱80',
  },
  {
    key: 'mobile_data',
    domain: 'CAMPUS_ESSENTIALS',
    name: 'Mobile Data & Load',
    financial_nature: 'ESSENTIAL',
    icon: 'Wifi',
    color: '#0284C7',
    sort_order: 3,
    typicalRangeLabel: '₱20 – ₱50',
  },
  {
    key: 'boarding_house',
    domain: 'CAMPUS_ESSENTIALS',
    name: 'Boarding House & Utilities',
    financial_nature: 'OBLIGATION',
    icon: 'Home',
    color: '#475569',
    sort_order: 4,
    typicalRangeLabel: '₱1,500 – ₱4,000/mo',
  },
  // Domain 2: Academic & School Costs
  {
    key: 'printing',
    domain: 'ACADEMIC_COSTS',
    name: 'Printing & Photocopies',
    financial_nature: 'ACADEMIC',
    icon: 'Printer',
    color: '#6366F1',
    sort_order: 5,
    typicalRangeLabel: '₱5 – ₱50',
  },
  {
    key: 'school_supplies',
    domain: 'ACADEMIC_COSTS',
    name: 'School Supplies',
    financial_nature: 'ACADEMIC',
    icon: 'BookOpen',
    color: '#3B82F6',
    sort_order: 6,
    typicalRangeLabel: '₱20 – ₱150',
  },
  {
    key: 'lab_projects',
    domain: 'ACADEMIC_COSTS',
    name: 'Lab & Project Materials',
    financial_nature: 'ACADEMIC',
    icon: 'FlaskConical',
    color: '#8B5CF6',
    sort_order: 7,
    typicalRangeLabel: '₱100 – ₱800',
  },
  {
    key: 'org_dues',
    domain: 'ACADEMIC_COSTS',
    name: 'Org Fees & Class Dues',
    financial_nature: 'OBLIGATION',
    icon: 'Users',
    color: '#7C3AED',
    sort_order: 8,
    typicalRangeLabel: '₱50 – ₱300',
  },
  // Domain 3: Personal & Discretionary
  {
    key: 'social_coffee',
    domain: 'PERSONAL_DISCRETIONARY',
    name: 'Social Hangouts & Coffee',
    financial_nature: 'DISCRETIONARY',
    icon: 'Coffee',
    color: '#EC4899',
    sort_order: 9,
    typicalRangeLabel: '₱80 – ₱250',
  },
  {
    key: 'subscriptions',
    domain: 'PERSONAL_DISCRETIONARY',
    name: 'Digital Subscriptions',
    financial_nature: 'DISCRETIONARY',
    icon: 'Smartphone',
    color: '#0EA5E9',
    sort_order: 10,
    typicalRangeLabel: '₱50 – ₱150/mo',
  },
  {
    key: 'unexpected_buffer',
    domain: 'PERSONAL_DISCRETIONARY',
    name: 'Unexpected School Buffer',
    financial_nature: 'CONTINGENCY',
    icon: 'ShieldAlert',
    color: '#EF4444',
    sort_order: 11,
    typicalRangeLabel: '₱50 – ₱200',
  },
];

export interface SeedQuickLogTemplate {
  label: string;
  amount_cents: number;
  categoryKey: string;
  icon: string;
  sort_order: number;
}

export const DEFAULT_QUICK_LOG_PRESETS: SeedQuickLogTemplate[] = [
  {
    label: 'Commute / Fare',
    amount_cents: 3000,
    categoryKey: 'commute',
    icon: 'Bus',
    sort_order: 1,
  },
  {
    label: 'Campus Lunch',
    amount_cents: 7500,
    categoryKey: 'meals',
    icon: 'Utensils',
    sort_order: 2,
  },
  {
    label: 'Printing',
    amount_cents: 2000,
    categoryKey: 'printing',
    icon: 'Printer',
    sort_order: 3,
  },
  {
    label: 'Mobile Data',
    amount_cents: 2500,
    categoryKey: 'mobile_data',
    icon: 'Wifi',
    sort_order: 4,
  },
];

export interface SeedGoalTemplate {
  name: string;
  target_amount_cents: number;
  icon: string;
  color: string;
  description: string;
}

export const STUDENT_GOAL_TEMPLATES: SeedGoalTemplate[] = [
  {
    name: 'Emergency Fund',
    target_amount_cents: 300000,
    icon: 'ShieldCheck',
    color: '#0D9488',
    description: 'Buffer for medical, transport, or lost item emergencies.',
  },
  {
    name: 'Graduation / Clearance Fees',
    target_amount_cents: 250000,
    icon: 'GraduationCap',
    color: '#4F46E5',
    description: 'Dedicated graduation package and yearbook expenses.',
  },
  {
    name: 'Educational Tour',
    target_amount_cents: 450000,
    icon: 'Compass',
    color: '#0284C7',
    description: 'Field study and company visit balance.',
  },
  {
    name: 'Laptop Upgrade',
    target_amount_cents: 2500000,
    icon: 'Laptop',
    color: '#7C3AED',
    description: 'Long-term academic equipment fund.',
  },
];

export const CATEGORY_DOMAIN_LABELS: Record<CategoryDomain, string> = {
  CAMPUS_ESSENTIALS: 'Daily Campus Essentials',
  ACADEMIC_COSTS: 'Academic & School Costs',
  PERSONAL_DISCRETIONARY: 'Personal & Discretionary',
};
