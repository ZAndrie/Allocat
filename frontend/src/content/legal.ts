export const LEGAL_POLICY_VERSION = '2026-12-31';
export const LEGAL_EFFECTIVE_DATE = 'December 31, 2026';

export interface LegalSection {
  id: string;
  title: string;
  paragraphs: string[];
  bullets?: string[];
}

export interface LegalDocument {
  kind: 'terms' | 'privacy';
  title: string;
  subtitle: string;
  effectiveDate: string;
  version: string;
  summaryPoints: string[];
  sections: LegalSection[];
}

export const TERMS_OF_SERVICE: LegalDocument = {
  kind: 'terms',
  title: 'Terms of Service',
  subtitle:
    'Terms and guidelines for using Allocat to organize your wallets, budgets, savings goals, and shared group pots.',
  effectiveDate: LEGAL_EFFECTIVE_DATE,
  version: LEGAL_POLICY_VERSION,
  summaryPoints: [
    'Allocat is a personal finance organizer and budgeting tool — not a bank, payment processor, or licensed financial advisor.',
    'You own the records you enter, and you can export backups or permanently delete your account at any time.',
    'Keep your login credentials safe; sessions automatically lock after 10 minutes of inactivity or when you close the browser.',
  ],
  sections: [
    {
      id: 'acceptance',
      title: '1. Agreeing to These Terms',
      paragraphs: [
        'By creating an Allocat account or using the Allocat web application, you agree to these Terms of Service and our Privacy Policy. If you do not agree, please do not register or use the service.',
        'We record the date and policy version you accept during registration so you always have a clear record of what you agreed to.',
      ],
    },
    {
      id: 'what-allocat-is',
      title: '2. What Allocat Does (and Does Not Do)',
      paragraphs: [
        'Allocat helps you track your own cash, e-wallets, bank balances, expenses, income, bills, debts, savings goals, and shared group pots in one calm workspace.',
        'Allocat is not a bank, financial institution, money transmitter, or certified financial advisor. Allocat does not move real money, connect directly to your bank credentials, or provide tax, legal, or investment advice. Any daily budget figures, safe-to-spend estimates, or goal projections are for personal organization only.',
      ],
    },
    {
      id: 'your-account',
      title: '3. Your Account and Security',
      paragraphs: [
        'When registering with email and password, you agree to provide accurate contact information and choose a strong password (at least 8 characters with letters and numbers). You may also sign in using your Google Account.',
      ],
      bullets: [
        'You are responsible for activity that happens under your account and for keeping your device and password secure.',
        'To protect shared or public computers, Allocat automatically signs you out after 10 minutes of inactivity, when you exit the browser, or across all open tabs when you log out.',
        'Repeated wrong password attempts trigger a temporary sign-in cooldown to protect your account from unauthorized guessing.',
      ],
    },
    {
      id: 'offline-and-sync',
      title: '4. Offline Storage, Cloud Sync, and Optional Google Tools',
      paragraphs: [
        'Allocat works offline-first by keeping a working copy in your browser while signed in and syncing changes to your cloud account whenever you are online. When you sign out, Allocat clears your cached financial records from the browser automatically.',
        'If you choose to connect optional Google services (Google Drive backup, Google Sheets export, or Google Calendar bill reminders), you remain responsible for managing those files and events inside your own Google Account.',
      ],
    },
    {
      id: 'shared-pots',
      title: '5. Shared Group Pots and Public Links',
      paragraphs: [
        'If you generate a read-only public link for a Shared Pot, anyone who has that link can view that specific pot’s progress and contributor list. Never share private personal details in pot names or notes that you intend to publish via a share link.',
        'You can revoke or disable a Shared Pot public link at any time from your Wallets & Pots workspace.',
      ],
    },
    {
      id: 'acceptable-use',
      title: '6. Fair and Acceptable Use',
      paragraphs: [
        'Please use Allocat lawfully and respectfully. You agree not to:',
      ],
      bullets: [
        'Attempt to access another person’s account, bypass security checks, or probe private system routes.',
        'Upload illegal, harmful, or malicious files in place of receipt photos.',
        'Overload, scrape, or disrupt Allocat servers or infrastructure.',
      ],
    },
    {
      id: 'suspension-and-deletion',
      title: '7. Suspension and Account Deletion',
      paragraphs: [
        'We may temporarily suspend accounts that violate these Terms or pose a security risk to the service or other users.',
        'You are always free to leave Allocat. Inside Settings, you can export your data or permanently delete your account, which removes your profile, active sessions, and synced financial records from our database.',
      ],
    },
    {
      id: 'availability-and-updates',
      title: '8. Service Availability and Changes to Terms',
      paragraphs: [
        'We work hard to keep Allocat reliable and fast, but like any cloud software, occasional maintenance or outages can happen. Allocat is provided on an "as-is" and "as-available" basis, and we encourage keeping periodic personal backups of important records.',
        'If we make meaningful updates to these Terms, we will update the effective date at the top of this page and notify users inside the app when appropriate.',
      ],
    },
  ],
};

export const PRIVACY_POLICY: LegalDocument = {
  kind: 'privacy',
  title: 'Privacy Policy',
  subtitle:
    'How Allocat collects, uses, secures, and lets you control your personal and financial tracking data.',
  effectiveDate: LEGAL_EFFECTIVE_DATE,
  version: LEGAL_POLICY_VERSION,
  summaryPoints: [
    'We never ask for your bank logins, card numbers, or PINs, and we never sell your data or run third-party ads.',
    'All cloud traffic uses HTTPS encryption, database connections enforce SSL, and uploaded receipts are automatically stripped of hidden EXIF/GPS metadata.',
    'Signing out automatically clears your local browser financial cache to keep your numbers private on shared PCs.',
  ],
  sections: [
    {
      id: 'what-we-collect',
      title: '1. Information We Collect',
      paragraphs: [
        'We only collect information needed to run your personal finance workspace and keep your account secure:',
      ],
      bullets: [
        'Account Details: Your name, email address, contact number, encrypted password hash (for email accounts), and policy acceptance timestamp.',
        'Workspace Records You Enter: Wallets, categories, income/expense transactions, budgets, recurring bills, debts, savings goals, shared pots, and optional receipt photos you choose to attach.',
        'Security & Device Activity: Sign-in timestamps, browser/OS summary, IP address, and security events (such as failed login attempts or password changes) shown in your Security Center to help protect your account.',
      ],
    },
    {
      id: 'google-account-data',
      title: '2. Optional Google Account Sign-In & Sync',
      paragraphs: [
        'If you choose "Continue with Google", we receive your verified Google email, display name, and profile photo to create or link your Allocat account.',
        'If you later enable optional Google Workspace sync inside Settings, Allocat requests only the specific permissions needed to save your JSON backup to Google Drive, export your ledger to Google Sheets, or add bill due dates to Google Calendar. We store OAuth tokens encrypted at rest, and you can disconnect Google Sync at any time.',
      ],
    },
    {
      id: 'how-we-use-data',
      title: '3. How We Use Your Information',
      paragraphs: [
        'Your data is used strictly to provide and improve your Allocat workspace:',
      ],
      bullets: [
        'Syncing your wallets, transactions, and preferences across your signed-in devices.',
        'Generating your own analytics, daily safe-to-spend calculations, and optional CSV/PDF/JSON exports.',
        'Protecting your account against brute-force logins, expired sessions, and unauthorized access.',
      ],
    },
    {
      id: 'how-we-protect-data',
      title: '4. How We Keep Your Data Safe',
      paragraphs: [
        'Allocat applies defense-in-depth protections across the browser, network, and database:',
      ],
      bullets: [
        'Encrypted Transit & Storage: All connections use HTTPS/TLS, and our PostgreSQL cloud database enforces SSL encryption.',
        'Receipt Privacy: Uploaded receipt images are verified and re-encoded server-side to strip hidden camera and GPS location metadata (EXIF).',
        'Session Hygiene: Active tokens automatically expire after 10 minutes of inactivity (24 hours maximum), changing your password signs out other devices, and logging out clears your local financial cache and logs out your other open tabs.',
        'No Private Snooping: Operational administration monitors system health and security logs, not your private personal spending history.',
      ],
    },
    {
      id: 'no-selling',
      title: '5. What We Never Do With Your Data',
      paragraphs: [
        'We do not sell, rent, or trade your personal information or spending records to advertisers, data brokers, or third parties. Allocat does not display third-party behavioral ads.',
      ],
    },
    {
      id: 'cookies-and-storage',
      title: '6. Browser Storage and Cookies',
      paragraphs: [
        'Allocat uses local browser storage (IndexedDB, sessionStorage, and minimal localStorage markers) to support fast offline-first performance, remember your selected color theme, enforce the 10-minute idle timer, and synchronize instant logout across open tabs. Private API responses are marked no-store so sensitive financial data is not cached by shared proxies or service workers.',
      ],
    },
    {
      id: 'your-rights',
      title: '7. Your Choices and Controls',
      paragraphs: [
        'You stay in full control of your information inside Settings:',
      ],
      bullets: [
        'Edit your name, contact number, or password at any time.',
        'Review signed-in devices and recent security activity, and revoke any active session with one click.',
        'Export your complete workspace as a JSON backup or CSV/PDF report.',
        'Permanently delete your account, which deletes your user record, active sessions, and synced financial data.',
      ],
    },
    {
      id: 'policy-changes',
      title: '8. Updates to This Policy',
      paragraphs: [
        'We may update this Privacy Policy as Allocat evolves. Whenever we update it, we revise the effective date and version at the top of this document.',
      ],
    },
  ],
};
