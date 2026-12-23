import React from 'react';

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  ErrorBoundaryState
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: unknown): ErrorBoundaryState {
    return {
      hasError: true,
      message: error instanceof Error ? error.message : String(error),
    };
  }

  componentDidCatch(error: unknown) {
    console.error('NewsRule TV ErrorBoundary caught:', error);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen flex items-center justify-center p-6 bg-zinc-950 text-zinc-100">
          <div className="max-w-lg w-full p-6 rounded-2xl border border-zinc-800 bg-zinc-900 space-y-4 text-center">
            <h1 className="text-xl font-bold font-display">Something went wrong</h1>
            <p className="text-xs font-mono text-zinc-400 break-words">
              {this.state.message || 'An unexpected display error occurred.'}
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="px-4 py-2 rounded-lg bg-amber-400 hover:bg-amber-300 text-zinc-950 text-xs font-mono font-bold"
            >
              Reload NewsRule TV
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
