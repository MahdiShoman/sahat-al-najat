import {
  Component,
  type ComponentType,
  type ErrorInfo,
  type ReactNode,
} from 'react';

export interface ErrorFallbackProps {
  error: Error;
  resetError: () => void;
}

interface ErrorBoundaryProps {
  children: ReactNode;
  FallbackComponent?: ComponentType<ErrorFallbackProps>;
  /** Changing this clears a caught error. Pass the route to recover on navigation. */
  resetKey?: unknown;
}

interface ErrorBoundaryState {
  error: Error | null;
}

function toError(value: unknown): Error {
  if (value instanceof Error) {
    return value;
  }
  if (typeof value === 'string') {
    return new Error(value);
  }
  try {
    return new Error(JSON.stringify(value));
  } catch {
    return new Error(String(value));
  }
}

function DefaultFallback({ error, resetError }: ErrorFallbackProps) {
  return (
    <div
      dir="rtl"
      style={{
        minHeight: '100vh',
        display: 'grid',
        placeItems: 'center',
        padding: 24,
        background: '#10142b',
        color: '#f4f5ff',
        fontFamily: '"Noto Sans Arabic", Tahoma, sans-serif',
      }}
    >
      <div style={{ maxWidth: 460, textAlign: 'center' }}>
        <h1 style={{ fontSize: '1.4rem', marginBottom: 8 }}>تعثرت الساحة لحظة</h1>
        <p style={{ color: '#b7c0e4', lineHeight: 1.7 }}>
          حدث خطأ داخل اللعبة. تقدمك المحفوظ في هذا المتصفح لم يُحذف. أعد المحاولة للمتابعة.
        </p>
        {import.meta.env.DEV ? (
          <pre
            style={{
              marginTop: 16,
              overflowX: 'auto',
              borderRadius: 12,
              background: '#191f3d',
              padding: 12,
              textAlign: 'left',
              direction: 'ltr',
              fontSize: 12,
              color: '#ffc76d',
            }}
          >
            {error.message || String(error)}
          </pre>
        ) : null}
        <button
          type="button"
          onClick={resetError}
          style={{
            marginTop: 18,
            border: 0,
            borderRadius: 14,
            background: '#70e3b0',
            color: '#11162f',
            font: 'inherit',
            fontWeight: 800,
            padding: '12px 18px',
            cursor: 'pointer',
          }}
        >
          حاول مرة أخرى
        </button>
      </div>
    </div>
  );
}

export class ErrorBoundary extends Component<
  ErrorBoundaryProps,
  ErrorBoundaryState
> {
  state: ErrorBoundaryState = { error: null };

  static getDerivedStateFromError(error: unknown): ErrorBoundaryState {
    return { error: toError(error) };
  }

  componentDidCatch(error: unknown, info: ErrorInfo): void {
    console.error(
      'ErrorBoundary caught an error:',
      toError(error),
      info.componentStack,
    );
  }

  componentDidUpdate(prevProps: ErrorBoundaryProps): void {
    if (
      this.state.error !== null &&
      prevProps.resetKey !== this.props.resetKey
    ) {
      this.resetError();
    }
  }

  resetError = (): void => {
    this.setState({ error: null });
  };

  render(): ReactNode {
    const { error } = this.state;
    if (error === null) {
      return this.props.children;
    }
    const Fallback = this.props.FallbackComponent ?? DefaultFallback;
    return <Fallback error={error} resetError={this.resetError} />;
  }
}
