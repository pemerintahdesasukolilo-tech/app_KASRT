import { Component, type ErrorInfo, type ReactNode } from 'react';

interface Props {
  children: ReactNode;
}

interface State {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends Component<Props, State> {
  public state: State = {
    hasError: false,
    message: '',
  };

  public static getDerivedStateFromError(error: Error): State {
    return {
      hasError: true,
      message: error.message || 'Terjadi kendala tidak terduga pada aplikasi.',
    };
  }

  public componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('KasRTku ErrorBoundary:', error, info);
  }

  private handleReload = () => {
    this.setState({ hasError: false, message: '' });
    window.location.reload();
  };

  public render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-[#F6F7F5] flex items-center justify-center p-6">
          <div className="max-w-md w-full bg-white rounded-2xl border border-[#E4E8E4] p-6 text-center">
            <h1 className="font-display text-xl font-bold text-[#132018] mb-2">
              Aplikasi Mengalami Kendala
            </h1>
            <p className="text-sm text-[#5A655E] mb-5 break-words">
              {this.state.message}
            </p>
            <button
              type="button"
              onClick={this.handleReload}
              className="w-full min-h-[44px] px-4 py-2.5 rounded-xl bg-[#0F6B4B] text-white text-sm font-semibold hover:bg-[#0B543A] transition-colors"
            >
              Muat Ulang Halaman
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
