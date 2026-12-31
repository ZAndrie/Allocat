import { Link } from 'react-router-dom';
import { ArrowLeft, FileText, ShieldCheck } from 'lucide-react';
import { PRIVACY_POLICY, TERMS_OF_SERVICE, type LegalDocument } from '../../content/legal';
import { AllocatLogo } from '../../components';

interface LegalPageProps {
  kind: 'terms' | 'privacy';
  isAuthenticated: boolean;
}

export function LegalPage({ kind, isAuthenticated }: LegalPageProps) {
  const doc: LegalDocument = kind === 'terms' ? TERMS_OF_SERVICE : PRIVACY_POLICY;
  const backHref = isAuthenticated ? '/dashboard' : '/';
  const backLabel = isAuthenticated ? 'Back to workspace' : 'Back to homepage';

  return (
    <div className="min-h-dvh bg-white text-[#18181B] flex flex-col">
      {/* Top Sticky Editorial Header */}
      <header className="sticky top-0 z-30 border-b border-[#E4E4E7] bg-white/95 backdrop-blur-sm">
        <div className="mx-auto max-w-5xl px-5 sm:px-8 h-16 flex items-center justify-between gap-4">
          <Link to={backHref} className="inline-flex items-center gap-2.5">
            <AllocatLogo size="sm" />
            <span className="text-lg font-normal tracking-tight text-[#18181B]">Allocat</span>
          </Link>

          <div className="flex items-center gap-3">
            <div className="inline-flex rounded-full border border-[#E4E4E7] bg-[#FAFAFA] p-1 gap-0.5">
              <Link
                to="/terms"
                className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold transition ${
                  kind === 'terms'
                    ? 'bg-[#18181B] text-white'
                    : 'text-[#52525B] hover:text-[#18181B]'
                }`}
              >
                <FileText className="h-3.5 w-3.5" />
                Terms
              </Link>
              <Link
                to="/privacy"
                className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold transition ${
                  kind === 'privacy'
                    ? 'bg-[#18181B] text-white'
                    : 'text-[#52525B] hover:text-[#18181B]'
                }`}
              >
                <ShieldCheck className="h-3.5 w-3.5" />
                Privacy
              </Link>
            </div>

            <Link
              to={backHref}
              className="hidden sm:inline-flex items-center gap-1.5 text-sm text-[#52525B] hover:text-[#18181B] transition"
            >
              <ArrowLeft className="h-4 w-4" />
              {backLabel}
            </Link>
          </div>
        </div>
      </header>

      {/* Hero Band */}
      <div className="relative overflow-hidden border-b border-[#E4E4E7] bg-[#FAFAFA]">
        <div
          className="pointer-events-none absolute inset-0 bg-editorial-grid opacity-70"
          aria-hidden="true"
        />
        <div className="relative z-10 mx-auto max-w-5xl px-5 sm:px-8 py-12 sm:py-16 space-y-3">
          <div className="inline-flex items-center gap-2 rounded-full border border-[#10B981]/30 bg-[#ECFDF5] px-3 py-1 text-xs font-semibold text-[#047857]">
            <span>Effective {doc.effectiveDate}</span>
            <span>·</span>
            <span>Version {doc.version}</span>
          </div>
          <h1 className="text-4xl sm:text-5xl font-normal tracking-[-0.025em] text-[#18181B] leading-tight">
            {doc.title}
          </h1>
          <p className="max-w-2xl text-base sm:text-lg text-[#52525B] leading-relaxed">
            {doc.subtitle}
          </p>
        </div>
      </div>

      {/* Main Content + Sidebar Table of Contents */}
      <main className="flex-1 mx-auto w-full max-w-5xl px-5 sm:px-8 py-10 sm:py-14">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-start">
          {/* Quick Jump Index */}
          <aside className="lg:col-span-4 lg:sticky lg:top-24 space-y-5">
            <div className="rounded-2xl border border-[#10B981]/25 bg-[#ECFDF5]/60 p-5 space-y-2.5">
              <p className="text-xs font-semibold uppercase tracking-wider text-[#047857]">
                Plain-English Summary
              </p>
              <ul className="space-y-2 text-xs sm:text-[13px] text-[#065F46] leading-relaxed list-disc pl-4">
                {doc.summaryPoints.map((point) => (
                  <li key={point}>{point}</li>
                ))}
              </ul>
            </div>

            <nav
              aria-label="Document sections"
              className="hidden lg:block rounded-2xl border border-[#E4E4E7] bg-white p-5 space-y-2.5"
            >
              <p className="text-xs font-semibold uppercase tracking-wider text-[#71717A]">
                On this page
              </p>
              <ul className="space-y-1.5 text-sm">
                {doc.sections.map((section) => (
                  <li key={section.id}>
                    <a
                      href={`#${section.id}`}
                      className="block py-0.5 text-[#52525B] hover:text-[#18181B] transition"
                    >
                      {section.title}
                    </a>
                  </li>
                ))}
              </ul>
            </nav>
          </aside>

          {/* Document Body */}
          <article className="lg:col-span-8 space-y-8">
            {doc.sections.map((section) => (
              <section
                key={section.id}
                id={section.id}
                className="scroll-mt-24 space-y-3 pb-7 border-b border-[#F4F4F5] last:border-b-0"
              >
                <h2 className="text-xl font-medium tracking-[-0.015em] text-[#18181B]">
                  {section.title}
                </h2>
                {section.paragraphs.map((p) => (
                  <p key={p} className="text-[15px] text-[#3F3F46] leading-relaxed">
                    {p}
                  </p>
                ))}
                {section.bullets && (
                  <ul className="space-y-2 text-[15px] text-[#3F3F46] leading-relaxed list-disc pl-5 pt-1">
                    {section.bullets.map((b) => (
                      <li key={b}>{b}</li>
                    ))}
                  </ul>
                )}
              </section>
            ))}
          </article>
        </div>
      </main>

      {/* Quiet Footer */}
      <footer className="border-t border-[#E4E4E7] bg-[#FAFAFA] py-6">
        <div className="mx-auto max-w-5xl px-5 sm:px-8 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-[#71717A]">
          <span>© {new Date().getFullYear()} Allocat · Give your money a clear place.</span>
          <div className="flex items-center gap-4">
            <Link to="/terms" className="hover:text-[#18181B] transition">
              Terms of Service
            </Link>
            <Link to="/privacy" className="hover:text-[#18181B] transition">
              Privacy Policy
            </Link>
            {!isAuthenticated && (
              <Link to="/register" className="text-[#059669] font-medium hover:underline">
                Create account →
              </Link>
            )}
          </div>
        </div>
      </footer>
    </div>
  );
}
