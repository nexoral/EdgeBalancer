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
          padding: 'clamp(16px, 3.5vw, 32px)',
          overflowY: 'auto',
          flex: 1,
          display: 'flex',
          flexDirection: 'column',
          gap: 'clamp(20px, 3vw, 28px)',
        }}
      >
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 200px), 1fr))',
            gap: 10,
          }}
        >
          {[0, 1, 2].map((i) => (
            <SkeletonBox key={i} style={{ height: 60, border: '1px solid var(--line)' }} />
          ))}
        </div>

        <SkeletonBox
          style={{
            height: 156,
            borderRadius: 'var(--radius-lg)',
            border: '1px solid var(--line)',
          }}
        />

        <div className="dash-cards">
          {[0, 1, 2].map((i) => (
            <SkeletonBox
              key={i}
              style={{
                height: 132,
                borderRadius: 'var(--radius-lg)',
                border: '1px solid var(--line)',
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
            height: 156,
            borderRadius: 'var(--radius-lg)',
            border: '1px solid var(--line)',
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
            width: 240,
            flexShrink: 0,
            borderRight: '1px solid var(--line)',
            padding: 16,
            flexDirection: 'column',
            gap: 12,
          }}
        >
          <SkeletonBox style={{ height: 32, width: '70%', marginBottom: 12 }} />
          {[0, 1, 2, 3, 4, 5].map((i) => (
            <SkeletonBox key={i} style={{ height: 36, width: '100%' }} />
          ))}
        </aside>

        <header
          className="sidebar-mobile-header"
          style={{
            height: 56,
            padding: '0 16px',
            borderBottom: '1px solid var(--line)',
            alignItems: 'center',
            justifyContent: 'space-between',
            flexShrink: 0,
          }}
        >
          <SkeletonBox style={{ height: 24, width: 132 }} />
          <SkeletonBox style={{ height: 32, width: 32 }} />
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
              height: 64,
              padding: '0 clamp(16px, 4vw, 32px)',
              borderBottom: '1px solid var(--line)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              flexShrink: 0,
            }}
          >
            <SkeletonBox style={{ height: 22, width: 160 }} />
            <SkeletonBox style={{ height: 30, width: 96 }} />
          </div>

          <DashboardContentSkeleton variant="overview" />
        </div>
      </div>
    </div>
  );
}
