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

  static getDerivedStateFromError(error: unknown): ErrorBoundaryState {
    return {
      hasError: true,
      message: error instanceof Error ? error.message : 'An unexpected sanctuary error occurred.',
    };
  }

  componentDidCatch(error: unknown) {
    console.error('[PIKU ErrorBoundary]', error);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div
          style={{
            minHeight: '100dvh',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: 24,
            background: 'linear-gradient(160deg, #f4f7f2 0%, #fffaf0 100%)',
            fontFamily: 'system-ui, -apple-system, sans-serif',
          }}
        >
          <div
            style={{
              maxWidth: 420,
              width: '100%',
              background: '#ffffff',
              borderRadius: 24,
              padding: 28,
              boxShadow: '0 20px 50px rgba(17, 24, 39, 0.1)',
              border: '1px solid rgba(17, 24, 39, 0.08)',
              textAlign: 'center',
            }}
          >
            <div style={{ fontSize: 38, marginBottom: 8 }}>🏡</div>
            <h1 style={{ margin: '0 0 8px', fontSize: 21, fontWeight: 900, color: '#111114' }}>
              Taking a quick breather
            </h1>
            <p style={{ margin: '0 0 18px', fontSize: 13.5, color: '#555b66', lineHeight: 1.5 }}>
              Something hiccuped while rendering your sanctuary. Your companion and memories are safely saved.
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              style={{
                border: 'none',
                borderRadius: 999,
                padding: '11px 22px',
                background: '#111114',
                color: '#ffffff',
                fontSize: 13.5,
                fontWeight: 800,
                cursor: 'pointer',
              }}
            >
              Reload Sanctuary
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
