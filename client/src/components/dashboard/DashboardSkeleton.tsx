'use client';

import type { CSSProperties } from 'react';

function SkeletonBox({ style }: { style?: CSSProperties }) {
  return (
    <div
      className="animate-pulse"
      style={{
        background: 'var(--bg-2)',
        borderRadius: 'var(--radius)',
        ...style,
      }}
    />
  );
}

export function DashboardContentSkeleton({
  variant = 'cards',
}: {
  variant?: 'overview' | 'cards';
}) {
  if (variant === 'overview') {
    return (
      <div
        aria-busy="true"
        aria-label="Loading content"
        style={{
          padding: 'clamp(1rem, 3.5vw, 2rem)',
          overflowY: 'auto',
          flex: 1,
          display: 'flex',
          flexDirection: 'column',
          gap: 'clamp(1.25rem, 3vw, 1.75rem)',
        }}
      >
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 12.5rem), 1fr))',
            gap: '0.625rem',
          }}
        >
          {[0, 1, 2].map((i) => (
            <SkeletonBox key={i} style={{ height: '3.75rem', border: '0.0625rem solid var(--line)' }} />
          ))}
        </div>

        <SkeletonBox
          style={{
            height: '9.75rem',
            borderRadius: 'var(--radius-lg)',
            border: '0.0625rem solid var(--line)',
          }}
        />

        <div className="dash-cards">
          {[0, 1, 2].map((i) => (
            <SkeletonBox
              key={i}
              style={{
                height: '8.25rem',
                borderRadius: 'var(--radius-lg)',
                border: '0.0625rem solid var(--line)',
              }}
            />
          ))}
        </div>
      </div>
    );
  }

  return (
    <div
      aria-busy="true"
      aria-label="Loading content"
      className="dash-cards"
      style={{ width: '100%' }}
    >
      {[0, 1, 2, 3, 4, 5].map((i) => (
        <SkeletonBox
          key={i}
          style={{
            height: '9.75rem',
            borderRadius: 'var(--radius-lg)',
            border: '0.0625rem solid var(--line)',
          }}
        />
      ))}
    </div>
  );
}

export function DashboardShellSkeleton() {
  return (
    <div
      aria-busy="true"
      aria-label="Loading dashboard"
      style={{
        display: 'flex',
        height: '100vh',
        background: 'var(--bg)',
        flexDirection: 'column',
        overflow: 'hidden',
      }}
    >
      <div className="app-shell" style={{ height: '100%', minHeight: 0, overflow: 'hidden' }}>
        <aside
          className="sidebar-desktop no-scrollbar"
          style={{
            width: '15rem',
            flexShrink: 0,
            borderRight: '0.0625rem solid var(--line)',
            padding: '1rem',
            flexDirection: 'column',
            gap: '0.75rem',
          }}
        >
          <SkeletonBox style={{ height: '2rem', width: '70%', marginBottom: '0.75rem' }} />
          {[0, 1, 2, 3, 4, 5].map((i) => (
            <SkeletonBox key={i} style={{ height: '2.25rem', width: '100%' }} />
          ))}
        </aside>

        <header
          className="sidebar-mobile-header"
          style={{
            height: '3.5rem',
            padding: '0 1rem',
            borderBottom: '0.0625rem solid var(--line)',
            alignItems: 'center',
            justifyContent: 'space-between',
            flexShrink: 0,
          }}
        >
          <SkeletonBox style={{ height: '1.5rem', width: '8.25rem' }} />
          <SkeletonBox style={{ height: '2rem', width: '2rem' }} />
        </header>

        <div
          style={{
            flex: 1,
            minWidth: 0,
            minHeight: 0,
            display: 'flex',
            flexDirection: 'column',
            overflowY: 'auto',
          }}
        >
          <div
            style={{
              height: '4rem',
              padding: '0 clamp(1rem, 4vw, 2rem)',
              borderBottom: '0.0625rem solid var(--line)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              flexShrink: 0,
            }}
          >
            <SkeletonBox style={{ height: '1.375rem', width: '10rem' }} />
            <SkeletonBox style={{ height: '1.875rem', width: '6rem' }} />
          </div>

          <DashboardContentSkeleton variant="overview" />
        </div>
      </div>
    </div>
  );
}
