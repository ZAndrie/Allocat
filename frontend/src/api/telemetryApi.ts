import { apiRequest, isApiConfigured } from './client';

/**
 * Quietly reports sanitized runtime crashes to Allocat's backend observability table.
 * Never throws and never sends financial data or credentials.
 */
export function reportClientError(input: {
  name: string;
  message: string;
  route?: string;
  componentStack?: string | null;
}): void {
  if (!isApiConfigured()) return;
  if (typeof navigator !== 'undefined' && navigator.onLine === false) return;

  void apiRequest<{ recorded: boolean }>('/telemetry/client-error', {
    method: 'POST',
    timeoutMs: 4000,
    body: {
      name: input.name.slice(0, 120),
      message: input.message.slice(0, 800),
      route: (input.route || (typeof window !== 'undefined' ? window.location.pathname : '/')).slice(0, 240),
      component_stack: input.componentStack ? input.componentStack.slice(0, 1500) : null,
    },
  }).catch(() => {
    // Silent telemetry failure — never interrupt user recovery
  });
}
