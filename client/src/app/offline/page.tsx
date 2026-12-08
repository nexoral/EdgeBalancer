'use client';

export default function OfflinePage() {
  return (
    <div
      style={{
        minHeight: '100vh',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        background: 'var(--bg)',
        padding: 24,
      }}
    >
      <div
        className="feature-card"
        style={{
          maxWidth: 420,
          width: '100%',
          padding: 32,
          textAlign: 'center',
          display: 'flex',
          flexDirection: 'column',
          gap: 14,
        }}
      >
        <div className="kicker" style={{ fontSize: 11 }}>
          // OFFLINE
        </div>
        <h1 style={{ fontSize: 22, fontWeight: 700, color: 'var(--text)', margin: 0 }}>
          You are offline
        </h1>
        <p style={{ fontSize: 13.5, color: 'var(--text-3)', lineHeight: 1.6, margin: 0 }}>
          EdgeBalancer needs an internet connection to manage Cloudflare Workers and load balancers.
          Check your connection and try again.
        </p>
        <button
          type="button"
          className="btn btn-primary btn-sm"
          onClick={() => window.location.reload()}
          style={{ alignSelf: 'center', marginTop: 6 }}
        >
          Retry connection
        </button>
      </div>
    </div>
  );
}
