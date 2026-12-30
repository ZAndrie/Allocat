import { Check, Circle } from 'lucide-react';

export interface PasswordValidation {
  minLength: boolean;
  hasLetter: boolean;
  hasNumber: boolean;
  hasBonus: boolean;
  isValid: boolean;
  score: 0 | 1 | 2 | 3 | 4;
  label: string;
}

export function evaluatePasswordStrength(password: string): PasswordValidation {
  const minLength = password.length >= 8;
  const hasLetter = /[A-Za-z]/.test(password);
  const hasNumber = /\d/.test(password);
  const hasBonus =
    password.length >= 12 || (/[^A-Za-z0-9]/.test(password) && /[A-Z]/.test(password));
  const isValid = minLength && hasLetter && hasNumber;

  let score: 0 | 1 | 2 | 3 | 4 = 0;
  if (password.length > 0) {
    const raw =
      (minLength ? 1 : 0) + (hasLetter ? 1 : 0) + (hasNumber ? 1 : 0) + (hasBonus && isValid ? 1 : 0);
    score = Math.min(4, Math.max(1, raw)) as 1 | 2 | 3 | 4;
  }

  const label =
    score === 0
      ? ''
      : score === 1
        ? 'Weak'
        : score === 2
          ? 'Fair'
          : score === 3
            ? 'Good'
            : 'Strong';

  return { minLength, hasLetter, hasNumber, hasBonus, isValid, score, label };
}

export function PasswordStrengthMeter({
  password,
  variant = 'light',
}: {
  password: string;
  variant?: 'light' | 'workspace';
}) {
  if (!password) return null;
  const evalResult = evaluatePasswordStrength(password);
  const barColors = ['#EF4444', '#F59E0B', '#10B981', '#059669'];
  const activeColor = evalResult.score > 0 ? barColors[evalResult.score - 1] : '#D4D4D8';

  const mutedColor = variant === 'workspace' ? 'var(--ws-text-muted)' : '#71717A';
  const trackColor = variant === 'workspace' ? 'var(--ws-border)' : '#E4E4E7';

  return (
    <div className="space-y-1.5 pt-1">
      <div className="flex items-center gap-2">
        <div className="grid grid-cols-4 gap-1 flex-1">
          {[1, 2, 3, 4].map((seg) => (
            <span
              key={seg}
              className="h-1.5 rounded-full transition-colors"
              style={{
                backgroundColor: evalResult.score >= seg ? activeColor : trackColor,
              }}
            />
          ))}
        </div>
        <span className="text-[11px] font-semibold" style={{ color: activeColor }}>
          {evalResult.label}
        </span>
      </div>

      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px]">
        {[
          { ok: evalResult.minLength, text: '8+ characters' },
          { ok: evalResult.hasLetter, text: 'Letters' },
          { ok: evalResult.hasNumber, text: 'Numbers' },
        ].map((rule) => (
          <span
            key={rule.text}
            className="inline-flex items-center gap-1"
            style={{ color: rule.ok ? '#10B981' : mutedColor }}
          >
            {rule.ok ? (
              <Check className="h-3 w-3 shrink-0" />
            ) : (
              <Circle className="h-2.5 w-2.5 shrink-0 opacity-60" />
            )}
            <span>{rule.text}</span>
          </span>
        ))}
      </div>
    </div>
  );
}
