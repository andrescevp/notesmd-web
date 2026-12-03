import { Component, type ErrorInfo, Fragment, type ReactNode } from "react";

export interface GraphErrorBoundaryProps {
  children: ReactNode;
  /** Rendered instead of the children; `retry` remounts them from scratch. */
  fallback: (retry: () => void) => ReactNode;
}

interface GraphErrorBoundaryState {
  failed: boolean;
  attempt: number;
}

/**
 * Catches a failed 3D engine — a rejected lazy chunk or a throw while the
 * renderer/context is created — so the graph degrades to the 2D canvas instead
 * of unmounting the whole app. Retrying remounts the children with a new key,
 * which re-runs the chunk load and renderer setup.
 */
export class GraphErrorBoundary extends Component<
  GraphErrorBoundaryProps,
  GraphErrorBoundaryState
> {
  state: GraphErrorBoundaryState = { failed: false, attempt: 0 };

  static getDerivedStateFromError(): Partial<GraphErrorBoundaryState> {
    return { failed: true };
  }

  componentDidCatch(error: Error, info: ErrorInfo): void {
    console.error("3D graph failed; showing the 2D canvas", error, info.componentStack);
  }

  private retry = (): void => {
    this.setState((state) => ({ failed: false, attempt: state.attempt + 1 }));
  };

  render(): ReactNode {
    if (this.state.failed) {
      return this.props.fallback(this.retry);
    }
    return <Fragment key={this.state.attempt}>{this.props.children}</Fragment>;
  }
}

export default GraphErrorBoundary;
