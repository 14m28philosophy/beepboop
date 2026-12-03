import React, { Component, ErrorInfo, ReactNode } from 'react';
import { RefreshCw, ShieldAlert } from 'lucide-react';

interface ErrorBoundaryProps {
  children: ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
  friendlyMessage: string;
}

export class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  constructor(props: ErrorBoundaryProps) {
    super(props);
    this.state = {
      hasError: false,
      friendlyMessage: '',
    };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    let friendlyMessage =
      'Something interrupted your BeepBoop session. Please reload to reconnect.';
    try {
      const parsed = JSON.parse(error.message) as { error?: string };
      if (parsed?.error) {
        if (parsed.error.toLowerCase().includes('permission')) {
          friendlyMessage =
            'Your account does not have permission for that action, or your session changed.';
        } else if (parsed.error.toLowerCase().includes('quota')) {
          friendlyMessage =
            'Daily database quota has been reached. Please try again tomorrow.';
        }
      }
    } catch {
      // Use default friendly message
    }
    return {
      hasError: true,
      friendlyMessage,
    };
  }

  componentDidCatch(error: Error, info: ErrorInfo): void {
    console.error('Application ErrorBoundary caught:', error, info);
  }

  render(): ReactNode {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen w-screen flex items-center justify-center p-6 bg-gradient-to-br from-[#E4D8FA] via-[#DDD0F4] to-[#D1C0F0] dark:from-[#22153D] dark:via-[#1E1336] dark:to-[#180E2E] text-[#210F3F] dark:text-[#F5EEFF]">
          <div className="w-full max-w-md rounded-2xl border border-purple-400/35 dark:border-purple-300/20 bg-[#EAE2FB] dark:bg-[#291A48] p-6 shadow-2xl space-y-4 text-center">
            <div className="w-12 h-12 rounded-2xl bg-red-500/15 text-red-600 dark:text-red-300 flex items-center justify-center mx-auto">
              <ShieldAlert className="w-6 h-6" />
            </div>
            <div className="space-y-1.5">
              <h2 className="text-base font-semibold text-[#210F3F] dark:text-white">
                Connection Interrupted
              </h2>
              <p className="text-xs leading-relaxed text-[#442874] dark:text-purple-200/85">
                {this.state.friendlyMessage}
              </p>
            </div>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl text-xs font-semibold bg-purple-700 text-white hover:bg-purple-800 dark:bg-purple-500 dark:hover:bg-purple-400 transition-colors cursor-pointer"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              <span>Reload BeepBoop</span>
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
