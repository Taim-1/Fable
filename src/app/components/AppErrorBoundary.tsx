import { Component, type ErrorInfo, type ReactNode } from 'react';

interface Props {
  readonly children: ReactNode;
}

interface State {
  readonly hasError: boolean;
}

export class AppErrorBoundary extends Component<Props, State> {
  state: State = { hasError: false };

  static getDerivedStateFromError(): State {
    return { hasError: true };
  }

  componentDidCatch(error: Error, info: ErrorInfo): void {
    // Keep diagnostics available to developers without exposing stack details in the UI.
    console.error('FABLE recovered from an unexpected screen error.', error, info.componentStack);
  }

  render(): ReactNode {
    if (!this.state.hasError) return this.props.children;

    const arabic = typeof document !== 'undefined' && document.documentElement.lang === 'ar';
    return (
      <main className="fable-app fable-error-screen" role="alert" dir={arabic ? 'rtl' : 'ltr'}>
        <section className="fable-error-card">
          <img src="/brand/fable-mark.svg" alt="FABLE"/>
          <span className="eyebrow">FABLE</span>
          <h1>{arabic ? 'صار خطأ غير متوقع' : 'Something went wrong'}</h1>
          <p>{arabic
            ? 'تعطّلت هذه الشاشة، لكن يمكنك إعادة فتح التطبيق والمحاولة من جديد.'
            : 'This screen could not continue. Reopen FABLE and try again.'}</p>
          <button type="button" className="primary-button" onClick={() => window.location.reload()}>
            {arabic ? 'إعادة فتح FABLE' : 'Reload FABLE'}
          </button>
        </section>
      </main>
    );
  }
}
