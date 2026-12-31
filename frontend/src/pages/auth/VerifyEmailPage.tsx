import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { AlertTriangle, CheckCircle2, Loader2 } from 'lucide-react';
import { apiVerifyEmail } from '../../api';
import { refreshAuthAccountFromUser } from '../../db';
import { AllocatLogo } from '../../components';

interface VerifyEmailPageProps {
  isAuthenticated: boolean;
}

export function VerifyEmailPage({ isAuthenticated }: VerifyEmailPageProps) {
  const [searchParams] = useSearchParams();
  const [status, setStatus] = useState<'verifying' | 'success' | 'error'>('verifying');
  const [message, setMessage] = useState('Verifying your email address...');

  useEffect(() => {
    const id = searchParams.get('id') || '';
    const hash = searchParams.get('hash') || '';
    const expires = Number(searchParams.get('expires') || '0');
    const signature = searchParams.get('signature') || '';

    if (!id || !hash || !expires || !signature) {
      setStatus('error');
      setMessage('This verification link is incomplete or invalid.');
      return;
    }

    void (async () => {
      try {
        const res = await apiVerifyEmail({ id, hash, expires, signature });
        if (isAuthenticated && res.user) {
          await refreshAuthAccountFromUser(res.user);
        }
        setStatus('success');
        setMessage(res.message || 'Your email address has been verified.');
      } catch (err) {
        setStatus('error');
        setMessage(
          err instanceof Error ? err.message : 'This verification link is invalid or has expired.'
        );
      }
    })();
  }, [searchParams, isAuthenticated]);

  return (
    <div className="min-h-dvh bg-[#FAFAFA] text-[#18181B] flex items-center justify-center p-6">
      <div className="w-full max-w-md rounded-2xl border border-[#E4E4E7] bg-white p-8 shadow-sm text-center space-y-5">
        <div className="flex justify-center">
          <AllocatLogo size="lg" />
        </div>

        <div className="flex justify-center">
          {status === 'verifying' && (
            <Loader2 className="h-9 w-9 text-[#18181B] animate-spin" />
          )}
          {status === 'success' && (
            <CheckCircle2 className="h-10 w-10 text-[#059669]" />
          )}
          {status === 'error' && (
            <AlertTriangle className="h-10 w-10 text-[#D97706]" />
          )}
        </div>

        <div className="space-y-2">
          <h1 className="text-2xl font-normal tracking-[-0.02em]">
            {status === 'verifying'
              ? 'Verifying email'
              : status === 'success'
                ? 'Email verified'
                : 'Verification failed'}
          </h1>
          <p className="text-sm text-[#52525B] leading-relaxed">{message}</p>
        </div>

        <div className="pt-2">
          <Link
            to={isAuthenticated ? '/dashboard' : '/login'}
            className="inline-flex items-center justify-center rounded-full bg-[#18181B] px-6 py-2.5 text-sm font-medium text-white hover:bg-[#27272A] transition"
          >
            {isAuthenticated ? 'Continue to workspace' : 'Continue to sign in'}
          </Link>
        </div>
      </div>
    </div>
  );
}
