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

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      message: error?.message || 'An unexpected error occurred.',
    };
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-[#111318] text-[#F4F1EA] flex items-center justify-center p-6">
          <div className="max-w-lg w-full bg-[#1B1F29] border-2 border-[#2D3342] p-6">
            <h1 className="font-pixel text-xl text-amber-400 mb-3">
              Highway Dispatch Interrupted
            </h1>
            <p className="text-sm text-slate-300 mb-4 leading-relaxed">
              The game hit a runtime or permission error while syncing with the
              highway server.
            </p>
            <pre className="text-xs font-mono-num bg-[#111318] border border-[#2D3342] p-3 overflow-x-auto text-rose-300 mb-5">
              {this.state.message}
            </pre>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="px-4 py-2 bg-amber-500 hover:bg-amber-400 text-stone-950 font-semibold text-sm transition-colors cursor-pointer"
            >
              Reload Highway
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
