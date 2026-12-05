/**
 * @fileoverview Friendly React Error Boundary for ReturnRight SG.
 *
 * Catches unexpected runtime or Firestore permission errors and presents a calm, senior- and
 * child-friendly recovery screen with a large reload button rather than a blank white page.
 *
 * Use Cases:
 * - Wraps the root `<App />` inside `/src/main.tsx`.
 */

import { Component, type ErrorInfo, type ReactNode } from 'react';
import { RefreshCw, ShieldAlert } from 'lucide-react';

interface ErrorBoundaryProps {
  children: ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
  friendlyMessage: string;
}

/**
 * Top-level error boundary catching unhandled React rendering or Firestore errors.
 */
export class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  public state: ErrorBoundaryState = {
    hasError: false,
    friendlyMessage: '',
  };

  /**
   * Derives fallback UI state when any descendant throws during rendering.
   *
   * @param error - Thrown Error object.
   * @returns Updated ErrorBoundaryState.
   */
  public static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    const isPermission =
      error.message.includes('permission') || error.message.includes('PERMISSION_DENIED');
    return {
      hasError: true,
      friendlyMessage: isPermission
        ? 'Your cloud progress could not be accessed right now. Please sign in again or refresh.'
        : 'Something unexpected happened while loading this screen. Let us refresh it for you.',
    };
  }

  /**
   * Logs caught React errors for developer inspection.
   *
   * @param error - Thrown error instance.
   * @param errorInfo - React component stack trace.
   */
  public componentDidCatch(error: Error, errorInfo: ErrorInfo): void {
    console.error('[ReturnRight SG ErrorBoundary]', error, errorInfo.componentStack);
  }

  /**
   * Resets boundary state and reloads the page cleanly.
   */
  private handleReload = (): void => {
    this.setState({ hasError: false, friendlyMessage: '' });
    window.location.reload();
  };

  public render(): ReactNode {
    if (this.state.hasError) {
      return (
        <div className="flex min-h-screen items-center justify-center bg-amber-50/40 p-6">
          <div className="w-full max-w-md rounded-3xl border-2 border-emerald-200 bg-white p-7 text-center shadow-lg">
            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-amber-100 text-amber-700">
              <ShieldAlert className="h-7 w-7" aria-hidden="true" />
            </div>
            <h1 className="mt-4 font-display text-xl font-bold text-slate-900">
              Oops! Let&apos;s Refresh ReturnRight SG
            </h1>
            <p className="mt-2 text-sm leading-relaxed text-slate-600">
              {this.state.friendlyMessage}
            </p>
            <button
              type="button"
              onClick={this.handleReload}
              className="mt-6 inline-flex min-h-[52px] w-full items-center justify-center gap-2 rounded-2xl bg-emerald-600 px-5 py-3 text-base font-bold text-white shadow-sm transition-colors hover:bg-emerald-700"
            >
              <RefreshCw className="h-5 w-5" aria-hidden="true" />
              <span>Reload App</span>
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
