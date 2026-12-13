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
    let readable = error.message || 'An unexpected error occurred.';
    try {
      const parsed = JSON.parse(error.message) as { error?: string; operationType?: string };
      if (parsed.error) {
        readable = `Sync issue (${parsed.operationType || 'database'}): ${parsed.error}`;
      }
    } catch {
      // keep raw message
    }
    return { hasError: true, message: readable };
  }

  handleReset = () => {
    this.setState({ hasError: false, message: '' });
  };

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-[#F8F8F7] text-[#141413] flex items-center justify-center p-6">
          <div className="max-w-md w-full bg-white border border-[#E6E5E1] rounded-xl p-8 space-y-4">
            <h1 className="font-editorial text-2xl font-semibold tracking-tight">
              Something went wrong
            </h1>
            <p className="text-sm text-[#5C5C59] leading-relaxed">{this.state.message}</p>
            <button
              type="button"
              onClick={this.handleReset}
              className="px-4 py-2 text-sm font-medium text-white bg-[#141413] rounded-lg hover:bg-[#2C2C2A] transition-colors whitespace-nowrap"
            >
              Try again
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
