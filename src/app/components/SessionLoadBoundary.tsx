import { Component, type ReactNode } from 'react';

interface Props {
  readonly children: ReactNode;
  readonly title: string;
  readonly message: string;
  readonly backLabel: string;
  readonly onExit: () => void;
}

interface State {
  readonly hasError: boolean;
}

export class SessionLoadBoundary extends Component<Props, State> {
  state: State = { hasError: false };

  static getDerivedStateFromError(): State {
    return { hasError: true };
  }

  render(): ReactNode {
    if (this.state.hasError) {
      return (
        <section className="session-load-error" role="alert">
          <span className="eyebrow">FABLE</span>
          <h2>{this.props.title}</h2>
          <p>{this.props.message}</p>
          <button className="primary-button" type="button" onClick={this.props.onExit}>
            {this.props.backLabel}
          </button>
        </section>
      );
    }

    return this.props.children;
  }
}
