'use client';

import { useEffect } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import { useAuth } from '@/contexts/AuthContext';
import { Sidebar } from '@/components/dashboard/Sidebar';

const NAV_ROUTES: Record<string, string> = {
  overview: '/overview',
  balancers: '/loadbalancers',
  gateways: '/gateways',
  sessions: '/sessions',
  'ai-runs': '/ai-runs',
  pro: '/pro',
  payments: '/payments',
  mcp: '/mcp',
  settings: '/settings',
};

function resolveCurrentNav(pathname: string): string {
  if (pathname.startsWith('/loadbalancers')) return 'balancers';
  if (pathname.startsWith('/gateways')) return 'gateways';
  if (pathname.startsWith('/sessions')) return 'sessions';
  if (pathname.startsWith('/ai-runs')) return 'ai-runs';
  if (pathname.startsWith('/pro')) return 'pro';
  if (pathname.startsWith('/payments')) return 'payments';
  if (pathname.startsWith('/mcp')) return 'mcp';
  if (pathname.startsWith('/settings')) return 'settings';
  return 'overview';
}

export default function DashboardLayout({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const { user, loading: authLoading, logout } = useAuth();

  useEffect(() => {
    if (!authLoading && !user) {
      router.push('/login');
    }
  }, [authLoading, user, router]);

  useEffect(() => {
    for (const href of Object.values(NAV_ROUTES)) {
      router.prefetch(href);
    }
  }, [router]);

  const handleNav = (id: string) => {
    const href = NAV_ROUTES[id];
    if (href && href !== pathname) {
      router.push(href);
    }
  };

  const handleLogout = async () => {
    await logout();
    router.push('/login');
  };

  if (authLoading || !user) {
    return (
      <div style={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', background: 'var(--bg)' }}>
        <div style={{ textAlign: 'center' }}>
          <div style={{
            width: 48, height: 48, margin: '0 auto 16px',
            border: '2px solid var(--line)', borderTopColor: 'var(--accent)',
            borderRadius: '50%', animation: 'spin 0.9s linear infinite',
          }} />
          <p style={{ color: 'var(--text-3)' }}>Loading...</p>
        </div>
      </div>
    );
  }

  return (
    <div style={{ display: 'flex', height: '100vh', background: 'var(--bg)', flexDirection: 'column', overflow: 'hidden' }}>
      <div className="app-shell" style={{ height: '100%', minHeight: 0, overflow: 'hidden' }}>
        <Sidebar
          current={resolveCurrentNav(pathname)}
          onNav={handleNav}
          onLogout={handleLogout}
          userEmail={user.email}
          hasCloudflareCredentials={user.hasCloudflareCredentials}
          cloudflareOAuthConnected={user.cloudflareOAuthConnected}
          isReady={!!user.hasCloudflareCredentials}
          isPro={user.isPro}
          plan={user.plan}
          planExpiresAt={user.planExpiresAt}
        />
        <div style={{ flex: 1, minWidth: 0, minHeight: 0, display: 'flex', flexDirection: 'column', overflowY: 'auto' }}>
          {children}
        </div>
      </div>
    </div>
  );
}
