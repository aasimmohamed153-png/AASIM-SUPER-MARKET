import { Component, ErrorInfo, ReactNode } from 'react';

interface Props {
  children: ReactNode;
}

interface State {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends Component<Props, State> {
  state: State = { hasError: false, message: '' };

  static getDerivedStateFromError(error: Error): State {
    return { hasError: true, message: error.message || 'An unexpected error occurred.' };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('UI ErrorBoundary caught error:', error, info);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-[#F8F6FC] flex items-center justify-center p-6">
          <div className="max-w-md w-full bg-white border border-[#E3D9F0] rounded-2xl p-8 text-center shadow-luxury">
            <p className="text-xs font-medium tracking-wide text-[#7138B8] mb-2">AASIM SUPER MARKET</p>
            <h1 className="font-display text-2xl font-semibold text-[#1D0B38] mb-3">
              Something interrupted this view
            </h1>
            <p className="text-sm text-[#4F4560] mb-6 leading-relaxed break-words">
              {this.state.message.slice(0, 180)}
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="px-5 py-2.5 bg-[#32105F] text-white text-sm font-medium rounded-xl hover:bg-[#7138B8] transition-colors cursor-pointer"
            >
              Reload Storefront
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
