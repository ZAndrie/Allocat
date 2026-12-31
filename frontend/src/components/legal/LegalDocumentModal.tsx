import { useEffect } from 'react';
import { Link } from 'react-router-dom';
import { Check, ExternalLink, FileText, ShieldCheck, X } from 'lucide-react';
import { PRIVACY_POLICY, TERMS_OF_SERVICE, type LegalDocument } from '../../content/legal';

interface LegalDocumentModalProps {
  open: boolean;
  docType: 'terms' | 'privacy';
  onSwitchDoc: (docType: 'terms' | 'privacy') => void;
  onClose: () => void;
  onAcceptAndClose?: () => void;
}

export function LegalDocumentModal({
  open,
  docType,
  onSwitchDoc,
  onClose,
  onAcceptAndClose,
}: LegalDocumentModalProps) {
  const doc: LegalDocument = docType === 'terms' ? TERMS_OF_SERVICE : PRIVACY_POLICY;
  const fullPagePath = docType === 'terms' ? '/terms' : '/privacy';

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="legal-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 backdrop-blur-[2px] p-4 sm:p-6"
      onClick={onClose}
    >
      <div
        className="w-full max-w-2xl max-h-[86dvh] flex flex-col rounded-2xl border border-[#E4E4E7] bg-white text-[#18181B] shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header with doc switcher */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E4E4E7] px-5 py-4 bg-[#FAFAFA]">
          <div className="inline-flex rounded-full border border-[#E4E4E7] bg-white p-1 gap-1">
            <button
              type="button"
              onClick={() => onSwitchDoc('terms')}
              className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-semibold transition cursor-pointer ${
                docType === 'terms'
                  ? 'bg-[#18181B] text-white'
                  : 'text-[#52525B] hover:text-[#18181B]'
              }`}
            >
              <FileText className="h-3.5 w-3.5" />
              Terms of Service
            </button>
            <button
              type="button"
              onClick={() => onSwitchDoc('privacy')}
              className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-semibold transition cursor-pointer ${
                docType === 'privacy'
                  ? 'bg-[#18181B] text-white'
                  : 'text-[#52525B] hover:text-[#18181B]'
              }`}
            >
              <ShieldCheck className="h-3.5 w-3.5" />
              Privacy Policy
            </button>
          </div>

          <div className="flex items-center gap-2">
            <Link
              to={fullPagePath}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 text-xs font-medium text-[#52525B] hover:text-[#18181B] transition"
            >
              Open full page
              <ExternalLink className="h-3 w-3" />
            </Link>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close legal document"
              className="rounded-lg p-1.5 text-[#71717A] hover:bg-[#F4F4F5] hover:text-[#18181B] transition cursor-pointer"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Scrollable Document Body */}
        <div className="flex-1 overflow-y-auto px-5 sm:px-6 py-5 space-y-5">
          <div className="space-y-1.5">
            <div className="flex flex-wrap items-center gap-2 text-xs text-[#71717A]">
              <span>Effective {doc.effectiveDate}</span>
              <span>·</span>
              <span>Version {doc.version}</span>
            </div>
            <h2
              id="legal-modal-title"
              className="text-2xl font-normal tracking-[-0.02em] text-[#18181B]"
            >
              {doc.title}
            </h2>
            <p className="text-sm text-[#52525B] leading-relaxed">{doc.subtitle}</p>
          </div>

          {/* Plain-English Highlights */}
          <div className="rounded-xl border border-[#10B981]/25 bg-[#ECFDF5]/60 p-4 space-y-2">
            <p className="text-xs font-semibold uppercase tracking-wider text-[#047857]">
              Key Highlights
            </p>
            <ul className="space-y-1.5 text-xs text-[#065F46] leading-relaxed list-disc pl-4">
              {doc.summaryPoints.map((point) => (
                <li key={point}>{point}</li>
              ))}
            </ul>
          </div>

          {/* Full Sections */}
          <div className="space-y-4">
            {doc.sections.map((section) => (
              <section key={section.id} className="space-y-1.5">
                <h3 className="text-sm font-semibold text-[#18181B]">{section.title}</h3>
                {section.paragraphs.map((p) => (
                  <p key={p} className="text-xs sm:text-[13px] text-[#3F3F46] leading-relaxed">
                    {p}
                  </p>
                ))}
                {section.bullets && (
                  <ul className="space-y-1 text-xs sm:text-[13px] text-[#3F3F46] leading-relaxed list-disc pl-5 pt-0.5">
                    {section.bullets.map((b) => (
                      <li key={b}>{b}</li>
                    ))}
                  </ul>
                )}
              </section>
            ))}
          </div>
        </div>

        {/* Footer Actions */}
        <div className="flex flex-wrap items-center justify-end gap-2.5 border-t border-[#E4E4E7] bg-[#FAFAFA] px-5 py-3.5">
          <button
            type="button"
            onClick={onClose}
            className="rounded-full border border-[#D4D4D8] bg-white px-4 py-2 text-xs font-semibold text-[#18181B] hover:bg-[#F4F4F5] transition cursor-pointer"
          >
            Close
          </button>
          {onAcceptAndClose && (
            <button
              type="button"
              onClick={onAcceptAndClose}
              className="inline-flex items-center gap-1.5 rounded-full bg-[#18181B] px-4 py-2 text-xs font-semibold text-white hover:bg-[#27272A] transition cursor-pointer"
            >
              <Check className="h-3.5 w-3.5 text-[#34D399]" />
              I understand &amp; agree
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
