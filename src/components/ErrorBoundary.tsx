import { Component, ErrorInfo, ReactNode } from 'react';

interface ErrorBoundaryProps {
  children: ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
}

export class ErrorBoundary extends Component<
  ErrorBoundaryProps,
  ErrorBoundaryState
> {
  state: ErrorBoundaryState = { hasError: false };

  static getDerivedStateFromError(): ErrorBoundaryState {
    return { hasError: true };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('[Arzi] Render error caught by ErrorBoundary:', error, info);
  }

  handleReload = () => {
    window.location.reload();
  };

  render() {
    if (this.state.hasError) {
      return (
        <main
          role="alert"
          className="flex min-h-screen items-center justify-center bg-[#f6f1e7] p-6 text-[#1d2a4d]"
        >
          <div className="w-full max-w-md rounded-2xl border-2 border-[#1d2a4d]/20 bg-[#fffdf8] p-6 text-center shadow-lg">
            <h1 className="font-heading text-2xl font-bold text-[#1d2a4d]">
              Something went wrong · कुछ गड़बड़ हो गई
            </h1>
            <p className="mt-2.5 text-sm leading-relaxed text-[#1d2a4d]/80">
              Arzi ran into an unexpected display error. Your saved applications
              on this device are safe. Tap below to reload cleanly.
            </p>
            <button
              type="button"
              onClick={this.handleReload}
              className="mt-5 inline-flex min-h-[48px] items-center justify-center rounded-xl bg-[#b3261e] px-6 py-3 text-sm font-bold text-white shadow-xs transition-colors hover:bg-[#961f18]"
            >
              Reload Arzi · फिर से खोलें
            </button>
          </div>
        </main>
      );
    }

    return this.props.children;
  }
}
