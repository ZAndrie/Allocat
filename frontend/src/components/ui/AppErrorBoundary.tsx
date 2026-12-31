import { Component, type ErrorInfo, type ReactNode } from 'react';
import { RefreshCw } from 'lucide-react';
import { reportClientError } from '../../api';
import { isChunkLoadError, reloadOnceForNewBuild } from '../../utils/chunkRecovery';

interface AppErrorBoundaryProps {
  children: ReactNode;
}

interface AppErrorBoundaryState {
  error: Error | null;
}

/**
 * Top-level safety net so runtime errors or stale deployment chunks never
 * leave the user stranded on a blank white screen.
 */
export class AppErrorBoundary extends Component<AppErrorBoundaryProps, AppErrorBoundaryState> {
  state: AppErrorBoundaryState = { error: null };

  static getDerivedStateFromError(error: Error): AppErrorBoundaryState {
    return { error };
  }

  componentDidCatch(error: Error, info: ErrorInfo): void {
    if (isChunkLoadError(error)) {
      reloadOnceForNewBuild();
      return;
    }
    console.error('[Allocat] Unhandled render error:', error, info.componentStack);
    reportClientError({
      name: error.name || 'RenderError',
      message: error.message || 'Unhandled React render error',
      componentStack: info.componentStack,
    });
  }

  private handleReload = () => {
    reloadOnceForNewBuild(true);
  };

  private handleGoHome = () => {
    window.location.assign('/dashboard');
  };

  render(): ReactNode {
    if (!this.state.error) {
      return this.props.children;
    }

    const isUpdateError = isChunkLoadError(this.state.error);

    return (
      <div
        style={{
          minHeight: '100dvh',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          padding: '1.5rem',
          backgroundColor: 'var(--ws-bg, #f8f9fa)',
          color: 'var(--ws-text, #18181b)',
        }}
      >
        <div
          style={{
            width: '100%',
            maxWidth: '26rem',
            borderRadius: '1.5rem',
            border: '1px solid var(--ws-border, #e4e4e7)',
            backgroundColor: 'var(--ws-surface, #ffffff)',
            padding: '1.75rem',
            boxShadow: '0 10px 30px rgba(24, 24, 27, 0.08)',
          }}
        >
          <p
            style={{
              fontSize: '0.7rem',
              fontWeight: 600,
              letterSpacing: '0.16em',
              textTransform: 'uppercase',
              color: 'var(--ws-accent, #059669)',
              marginBottom: '0.5rem',
            }}
          >
            {isUpdateError ? 'Update available' : 'Allocat recovery'}
          </p>
          <h1
            style={{
              fontSize: '1.35rem',
              fontWeight: 600,
              lineHeight: 1.25,
              marginBottom: '0.5rem',
            }}
          >
            {isUpdateError
              ? 'A newer version of Allocat is ready.'
              : 'Something interrupted this screen.'}
          </h1>
          <p
            style={{
              fontSize: '0.85rem',
              lineHeight: 1.55,
              color: 'var(--ws-text-muted, #52525b)',
              marginBottom: '1.25rem',
            }}
          >
            {isUpdateError
              ? 'Allocat was just updated while this tab was open. Reload once to load the latest files — your saved data is safe.'
              : 'Your budgets and transactions are safely stored. Reload the page to pick up right where you left off.'}
          </p>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.5rem' }}>
            <button
              type="button"
              onClick={this.handleReload}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '0.45rem',
                borderRadius: '9999px',
                border: 'none',
                backgroundColor: 'var(--ws-primary, #18181b)',
                color: 'var(--ws-primary-fg, #ffffff)',
                padding: '0.6rem 1.1rem',
                fontSize: '0.8rem',
                fontWeight: 600,
                cursor: 'pointer',
              }}
            >
              <RefreshCw style={{ width: '0.9rem', height: '0.9rem' }} />
              {isUpdateError ? 'Reload Allocat' : 'Reload page'}
            </button>
            {!isUpdateError && (
              <button
                type="button"
                onClick={this.handleGoHome}
                style={{
                  borderRadius: '9999px',
                  border: '1px solid var(--ws-border, #e4e4e7)',
                  backgroundColor: 'transparent',
                  color: 'var(--ws-text, #18181b)',
                  padding: '0.6rem 1.1rem',
                  fontSize: '0.8rem',
                  fontWeight: 600,
                  cursor: 'pointer',
                }}
              >
                Go to Overview
              </button>
            )}
          </div>
        </div>
      </div>
    );
  }
}
