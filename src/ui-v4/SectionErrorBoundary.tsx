import React from 'react';

interface SectionErrorBoundaryProps {
  sectionName?: string;
  children: React.ReactNode;
}

interface SectionErrorBoundaryState {
  hasError: boolean;
  retryKey: number;
}

/**
 * Lightweight error boundary for UI 4 panels and Settings sections (including Redeem Code).
 * Isolates failures so a single broken widget never crashes the rest of the app.
 */
export class SectionErrorBoundary extends React.Component<
  SectionErrorBoundaryProps,
  SectionErrorBoundaryState
> {
  constructor(props: SectionErrorBoundaryProps) {
    super(props);
    this.state = { hasError: false, retryKey: 0 };
  }

  static getDerivedStateFromError(): Partial<SectionErrorBoundaryState> {
    return { hasError: true };
  }

  componentDidCatch(error: Error): void {
    if (typeof console !== 'undefined' && typeof console.warn === 'function') {
      console.warn(
        `[UI 4 SectionErrorBoundary${this.props.sectionName ? `:${this.props.sectionName}` : ''}]`,
        error?.message || error
      );
    }
  }

  private handleRetry = () => {
    this.setState((prev) => ({ hasError: false, retryKey: prev.retryKey + 1 }));
  };

  render() {
    if (this.state.hasError) {
      return (
        <div
          className="uiv4-error-boundary"
          role="alert"
          dir="rtl"
          data-testid={
            this.props.sectionName
              ? `uiv4-error-boundary-${this.props.sectionName}`
              : 'uiv4-error-boundary'
          }
        >
          <span className="uiv4-error-boundary-msg">این بخش با خطا مواجه شد</span>
          <button
            type="button"
            className="uiv4-btn uiv4-btn-surface uiv4-btn-sm"
            data-testid="uiv4-error-boundary-retry"
            onClick={this.handleRetry}
          >
            تلاش دوباره
          </button>
        </div>
      );
    }
    return <React.Fragment key={this.state.retryKey}>{this.props.children}</React.Fragment>;
  }
}
