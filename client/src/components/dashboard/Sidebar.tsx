'use client';

import { useEffect, useLayoutEffect, useState } from 'react';
import { AnimatePresence, motion, MotionConfig } from 'framer-motion';
import { useOptionalAuth } from '@/contexts/AuthContext';
import { Logo } from '@/components/shared/Logo';
import { Icons } from '@/components/shared/Icons';

const SIDEBAR_COLLAPSED_KEY = 'eb_sidebar_collapsed';

function formatPlanName(plan?: string, isPro?: boolean): string {
  if (plan === 'pro-annual') return 'Pro Annual';
  if (plan === 'pro' || isPro) return 'Pro';
  if (plan === 'student-annual') return 'Student Annual';
  if (plan === 'student') return 'Student';
  if (plan === 'trial') return 'Trial';
  return 'Free';
}

interface SidebarProps {
  current: string;
  onNav: (id: string) => void;
  onLogout: () => void;
  userEmail?: string | null;
  hasCloudflareCredentials?: boolean;
  cloudflareOAuthConnected?: boolean;
  isReady?: boolean;
  isPro?: boolean;
  plan?: string;
  planExpiresAt?: string | null;
  totpCount?: number;
  passkeyCount?: number;
}

export const Sidebar = ({
  current,
  onNav,
  onLogout,
  hasCloudflareCredentials,
  cloudflareOAuthConnected,
  isReady,
  isPro,
  plan,
  planExpiresAt,
  totpCount,
  passkeyCount,
}: SidebarProps) => {
  const auth = useOptionalAuth();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [collapsed, setCollapsed] = useState(false);
  const [animateWidth, setAnimateWidth] = useState(false);
  const [installPrompt, setInstallPrompt] = useState<{
    prompt: () => Promise<void>;
    userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
  } | null>(null);

  useEffect(() => {
    const syncPrompt = () => {
      const deferred = (window as any).__ebInstallPrompt ?? null;
      setInstallPrompt(deferred);
    };
    const onBeforeInstall = (e: Event) => {
      e.preventDefault();
      (window as any).__ebInstallPrompt = e;
      setInstallPrompt(e as unknown as {
        prompt: () => Promise<void>;
        userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
      });
    };
    const onInstalled = () => {
      (window as any).__ebInstallPrompt = null;
      setInstallPrompt(null);
    };

    syncPrompt();
    window.addEventListener('eb-install-prompt-ready', syncPrompt);
    window.addEventListener('beforeinstallprompt', onBeforeInstall);
    window.addEventListener('appinstalled', onInstalled);
    return () => {
      window.removeEventListener('eb-install-prompt-ready', syncPrompt);
      window.removeEventListener('beforeinstallprompt', onBeforeInstall);
      window.removeEventListener('appinstalled', onInstalled);
    };
  }, []);

  const handleInstallApp = async () => {
    if (!installPrompt) return;
    await installPrompt.prompt();
    const { outcome } = await installPrompt.userChoice;
    if (outcome === 'accepted') {
      (window as any).__ebInstallPrompt = null;
      setInstallPrompt(null);
    }
    setMobileOpen(false);
  };

  useLayoutEffect(() => {
    try {
      if (localStorage.getItem(SIDEBAR_COLLAPSED_KEY) === 'true') {
        setCollapsed(true);
      }
    } catch {
      // ignore storage errors
    }
  }, []);

  const toggleCollapsed = () => {
    setAnimateWidth(true);
    setCollapsed((prev) => {
      const next = !prev;
      try {
        localStorage.setItem(SIDEBAR_COLLAPSED_KEY, String(next));
      } catch {
        // ignore storage errors
      }
      return next;
    });
  };

  const items = [
    { id: 'overview', icon: 'Grid', label: 'Control Plane' },
    { id: 'balancers', icon: 'Layers', label: 'Traffic Balancers' },
    { id: 'gateways', icon: 'Globe', label: 'Edge Gateways' },
    { id: 'sessions', icon: 'History', label: 'Deployments' },
    { id: 'ai-runs', icon: 'Zap', label: 'Agent Traces' },
    { id: 'pro', icon: 'Crown', label: 'Pro Plan' },
  ];

  const bottom = [
    { id: 'mcp', icon: 'Link', label: 'MCP Access' },
    { id: 'payments', icon: 'CreditCard', label: 'Billing' },
    { id: 'settings', icon: 'Settings', label: 'Settings' },
  ];

  const cfConnected = !!hasCloudflareCredentials;
  const authMethod = cloudflareOAuthConnected ? 'OAuth' : 'API Token';
  const statusText = isReady ? 'Ready' : 'Not Ready';

  const resolvedPlan = plan ?? auth?.user?.plan;
  const resolvedIsPro = isPro ?? auth?.user?.isPro;
  const resolvedExpiry = planExpiresAt ?? auth?.user?.planExpiresAt ?? null;
  const planLabel = formatPlanName(resolvedPlan, resolvedIsPro);
  const expiryLabel = resolvedExpiry
    ? new Date(resolvedExpiry).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' })
    : null;

  const resolvedTotp = totpCount ?? auth?.user?.totpDevices?.length ?? 0;
  const resolvedPasskey = passkeyCount ?? auth?.user?.passkeys?.length ?? 0;
  const twoFaEnabled = resolvedTotp > 0 || resolvedPasskey > 0;
  const twoFaMethodLabel = resolvedTotp > 0 && resolvedPasskey > 0
    ? 'TOTP + Passkey'
    : resolvedTotp > 0
      ? 'TOTP'
      : resolvedPasskey > 0
        ? 'Passkey'
        : 'Off';

  const cfTitle = [
    `${cfConnected ? 'Cloudflare Connected' : 'Cloudflare Not Connected'} (${authMethod}, ${statusText})`,
    `Plan: ${planLabel}${expiryLabel ? ` · Exp ${expiryLabel}` : ''}`,
    `2FA: ${twoFaEnabled ? twoFaMethodLabel : 'Off'}`,
  ].join(' | ');

  const renderNavButton = (
    it: { id: string; icon: string; label: string },
    isCollapsed: boolean,
  ) => {
    const Ico = Icons[it.icon as keyof typeof Icons];
    const active = current === it.id;

    return (
      <motion.button
        key={it.id}
        type="button"
        title={isCollapsed ? it.label : undefined}
        aria-label={it.label}
        whileHover={{ x: isCollapsed ? 0 : 2 }}
        whileTap={{ scale: 0.97 }}
        onClick={() => {
          onNav(it.id);
          setMobileOpen(false);
        }}
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: isCollapsed ? 'center' : 'flex-start',
          gap: 10,
          padding: isCollapsed ? '10px 0' : '9px 11px',
          borderRadius: 'var(--radius)',
          background: active ? 'var(--accent-dim)' : 'transparent',
          color: active ? 'var(--accent)' : 'var(--text-2)',
          fontSize: 13,
          textAlign: 'left',
          width: '100%',
          border: `1px solid ${active ? 'rgba(0, 113, 227, 0.22)' : 'transparent'}`,
          cursor: 'pointer',
          fontWeight: active ? 500 : 400,
          transition: 'background-color 150ms ease, color 150ms ease, border-color 150ms ease',
          overflow: 'hidden',
          whiteSpace: 'nowrap',
        }}
      >
        <span style={{ display: 'inline-flex', flexShrink: 0 }}>
          <Ico size={16} stroke={active ? 'var(--accent)' : 'currentColor'} />
        </span>
        {!isCollapsed && (
          <motion.span
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ duration: 0.16 }}
            style={{ overflow: 'hidden', textOverflow: 'ellipsis' }}
          >
            {it.label}
          </motion.span>
        )}
      </motion.button>
    );
  };

  const renderSidebarContent = (isCollapsed: boolean, showCollapseToggle: boolean) => (
    <>
      {/* Header: Logo + Collapse Toggle */}
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: isCollapsed ? 'center' : 'space-between',
          gap: 8,
          padding: isCollapsed ? '0 0 18px' : '0 4px 18px',
          minHeight: 38,
        }}
      >
        {!isCollapsed && (
          <div style={{ minWidth: 0, overflow: 'hidden' }}>
            <Logo />
          </div>
        )}
        {showCollapseToggle && (
          <motion.button
            type="button"
            whileHover={{ scale: 1.06 }}
            whileTap={{ scale: 0.94 }}
            onClick={toggleCollapsed}
            title={isCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            aria-label={isCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            style={{
              width: 30,
              height: 30,
              borderRadius: 8,
              border: '1px solid var(--line)',
              background: 'var(--bg-2)',
              color: 'var(--text-2)',
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
              flexShrink: 0,
              cursor: 'pointer',
            }}
          >
            <motion.span
              animate={{ rotate: isCollapsed ? -90 : 90 }}
              transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
              style={{ display: 'inline-flex' }}
            >
              <Icons.ChevronDown size={14} />
            </motion.span>
          </motion.button>
        )}
      </div>

      {/* Primary Nav */}
      <nav style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
        {items.map((it) => renderNavButton(it, isCollapsed))}
      </nav>

      <div style={{ flex: 1, minHeight: 16 }} />

      {/* Redesigned Cloudflare Connection Status Card */}
      <AnimatePresence mode="wait" initial={false}>
        {isCollapsed ? (
          <motion.button
            key="cf-collapsed"
            type="button"
            whileHover={{ scale: 1.05 }}
            whileTap={{ scale: 0.95 }}
            onClick={() => onNav('settings')}
            title={cfTitle}
            aria-label={cfTitle}
            style={{
              position: 'relative',
              width: 40,
              height: 40,
              margin: '0 auto 12px',
              borderRadius: 'var(--radius)',
              border: `1px solid ${cfConnected ? 'rgba(244, 129, 32, 0.3)' : 'rgba(255, 59, 48, 0.3)'}`,
              background: cfConnected ? 'rgba(244, 129, 32, 0.10)' : 'rgba(255, 59, 48, 0.08)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              cursor: 'pointer',
              flexShrink: 0,
            }}
          >
            <Icons.Cloud size={16} style={{ color: cfConnected ? '#F48120' : 'var(--red)' }} />
            <span
              style={{
                position: 'absolute',
                top: 5,
                right: 5,
                width: 7,
                height: 7,
                borderRadius: '50%',
                background: isReady ? 'var(--green)' : 'var(--red)',
                boxShadow: isReady ? '0 0 6px var(--green)' : undefined,
              }}
            />
          </motion.button>
        ) : (
          <motion.button
            key="cf-expanded"
            type="button"
            initial={{ opacity: 0, y: 4 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.18 }}
            whileHover={{ y: -1 }}
            whileTap={{ scale: 0.98 }}
            onClick={() => {
              onNav('settings');
              setMobileOpen(false);
            }}
            style={{
              width: '100%',
              textAlign: 'left',
              padding: '11px 12px',
              border: `1px solid ${cfConnected ? 'var(--line)' : 'rgba(255, 59, 48, 0.28)'}`,
              borderRadius: 'var(--radius-lg)',
              marginBottom: 12,
              background: cfConnected ? 'var(--bg-2)' : 'rgba(255, 59, 48, 0.06)',
              display: 'flex',
              flexDirection: 'column',
              gap: 8,
              cursor: 'pointer',
              transition: 'border-color 150ms ease, background 150ms ease',
            }}
          >
            <div style={{ display: 'flex', gap: 8, alignItems: 'center', minWidth: 0 }}>
              <div style={{ position: 'relative', width: 8, height: 8, flexShrink: 0 }}>
                <div
                  style={{
                    position: 'absolute',
                    inset: 0,
                    borderRadius: '50%',
                    background: cfConnected ? 'var(--green)' : 'var(--red)',
                  }}
                />
              </div>
              <div style={{ fontSize: 12, fontWeight: 600, color: 'var(--text)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                {cfConnected ? 'Cloudflare Connected' : 'Cloudflare Not Connected'}
              </div>
            </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
              <span
                className="mono"
                style={{
                  fontSize: 10,
                  fontWeight: 500,
                  padding: '2px 7px',
                  borderRadius: 999,
                  background: 'var(--bg)',
                  border: '1px solid var(--line)',
                  color: 'var(--text-2)',
                }}
              >
                {authMethod}
              </span>
              <span
                className="mono"
                style={{
                  fontSize: 10,
                  fontWeight: 600,
                  padding: '2px 7px',
                  borderRadius: 999,
                  background: isReady ? 'var(--green-dim)' : 'rgba(255, 59, 48, 0.12)',
                  color: isReady ? 'var(--green)' : 'var(--red)',
                  border: `1px solid ${isReady ? 'rgba(52, 199, 89, 0.28)' : 'rgba(255, 59, 48, 0.28)'}`,
                }}
              >
                {statusText}
              </span>
            </div>

            {/* Plan & Expiry + 2FA Status */}
            <div
              style={{
                paddingTop: 8,
                borderTop: '1px solid var(--line)',
                display: 'flex',
                flexDirection: 'column',
                gap: 5,
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 6 }}>
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5, fontSize: 11, color: 'var(--text-2)', fontWeight: 500 }}>
                  <Icons.Crown size={11} style={{ color: resolvedIsPro ? 'var(--accent)' : 'var(--text-3)' }} />
                  <span>{planLabel}</span>
                </span>
                {expiryLabel && (
                  <span className="mono" style={{ fontSize: 10, color: 'var(--text-3)' }}>
                    Exp {expiryLabel}
                  </span>
                )}
              </div>

              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 6 }}>
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5, fontSize: 11, color: 'var(--text-2)', fontWeight: 500 }}>
                  <Icons.Shield size={11} style={{ color: twoFaEnabled ? 'var(--green)' : 'var(--orange)' }} />
                  <span>2FA</span>
                </span>
                <span
                  className="mono"
                  style={{
                    fontSize: 10,
                    fontWeight: 600,
                    padding: '1px 6px',
                    borderRadius: 999,
                    background: twoFaEnabled ? 'var(--green-dim)' : 'rgba(255, 149, 0, 0.12)',
                    color: twoFaEnabled ? 'var(--green)' : 'var(--orange)',
                    border: `1px solid ${twoFaEnabled ? 'rgba(52, 199, 89, 0.28)' : 'rgba(255, 149, 0, 0.28)'}`,
                  }}
                >
                  {twoFaEnabled ? twoFaMethodLabel : 'Off'}
                </span>
              </div>
            </div>
          </motion.button>
        )}
      </AnimatePresence>

      {/* Bottom Nav */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
        {bottom.map((it) => renderNavButton(it, isCollapsed))}

        {installPrompt && (
          <motion.button
            type="button"
            title={isCollapsed ? 'Install App' : undefined}
            aria-label="Install App"
            whileHover={{ x: isCollapsed ? 0 : 2 }}
            whileTap={{ scale: 0.97 }}
            onClick={handleInstallApp}
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: isCollapsed ? 'center' : 'flex-start',
              gap: 10,
              padding: isCollapsed ? '10px 0' : '9px 11px',
              borderRadius: 'var(--radius)',
              color: 'var(--accent)',
              fontSize: 13,
              width: '100%',
              textAlign: 'left',
              background: 'none',
              border: 'none',
              cursor: 'pointer',
              fontWeight: 500,
              transition: 'color 150ms ease',
              overflow: 'hidden',
              whiteSpace: 'nowrap',
            }}
          >
            <span style={{ display: 'inline-flex', flexShrink: 0 }}>
              <Icons.Download size={15} />
            </span>
            {!isCollapsed && <span>Install App</span>}
          </motion.button>
        )}

        <motion.button
          type="button"
          title={isCollapsed ? 'Log out' : undefined}
          aria-label="Log out"
          whileHover={{ x: isCollapsed ? 0 : 2 }}
          whileTap={{ scale: 0.97 }}
          onClick={() => {
            onLogout();
            setMobileOpen(false);
          }}
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: isCollapsed ? 'center' : 'flex-start',
            gap: 10,
            padding: isCollapsed ? '10px 0' : '9px 11px',
            borderRadius: 'var(--radius)',
            color: 'var(--text-3)',
            fontSize: 13,
            width: '100%',
            textAlign: 'left',
            background: 'none',
            border: 'none',
            cursor: 'pointer',
            fontWeight: 400,
            transition: 'color 150ms ease',
            overflow: 'hidden',
            whiteSpace: 'nowrap',
          }}
        >
          <span style={{ display: 'inline-flex', flexShrink: 0 }}>
            <Icons.Logout size={15} />
          </span>
          {!isCollapsed && <span>Log out</span>}
        </motion.button>
      </div>
    </>
  );

  return (
    <MotionConfig reducedMotion="user">
      {/* Desktop Collapsible Translucent Sidebar */}
      <motion.aside
        className="sidebar-desktop no-scrollbar"
        initial={false}
        animate={{ width: collapsed ? 68 : 240 }}
        transition={animateWidth ? { type: 'spring', stiffness: 380, damping: 34, mass: 0.85 } : { duration: 0 }}
        style={{
          flexShrink: 0,
          borderRight: '1px solid var(--line)',
          background: 'var(--surface, var(--bg-1))',
          backdropFilter: 'blur(20px) saturate(180%)',
          WebkitBackdropFilter: 'blur(20px) saturate(180%)',
          flexDirection: 'column',
          padding: collapsed ? '18px 10px' : '18px 12px',
          position: 'sticky',
          top: 0,
          height: '100vh',
          overflowY: 'auto',
          overflowX: 'hidden',
        }}
        suppressHydrationWarning
      >
        {renderSidebarContent(collapsed, true)}
      </motion.aside>

      {/* Mobile Sidebar Header with Toggle */}
      <div
        className="sidebar-mobile-header"
        style={{
          alignItems: 'center',
          justifyContent: 'space-between',
          padding: '12px 16px',
          borderBottom: '1px solid var(--line)',
          background: 'var(--glass)',
          backdropFilter: 'blur(20px)',
          WebkitBackdropFilter: 'blur(20px)',
          gap: 12,
          zIndex: 35,
        }}
      >
        <Logo />
        <button
          className="mobile-menu-trigger"
          onClick={() => setMobileOpen(!mobileOpen)}
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            width: 36,
            height: 36,
            borderRadius: 'var(--radius)',
            background: 'var(--accent)',
            color: '#fff',
            boxShadow: '0 2px 8px var(--accent-dim)',
            border: 'none',
            cursor: 'pointer',
          }}
        >
          {mobileOpen ? <Icons.X size={18} /> : <Icons.Menu size={18} />}
        </button>
      </div>

      {/* Mobile Sidebar Overlay & Drawer */}
      <>
        <div
          className="sidebar-overlay"
          onClick={() => setMobileOpen(false)}
          style={{
            position: 'fixed',
            inset: 0,
            zIndex: 40,
            background: 'rgba(0,0,0,0.4)',
            backdropFilter: 'blur(8px)',
            WebkitBackdropFilter: 'blur(8px)',
            opacity: mobileOpen ? 1 : 0,
            pointerEvents: mobileOpen ? 'auto' : 'none',
            transition: 'opacity 250ms cubic-bezier(0.16, 1, 0.3, 1)',
          }}
        />
        <aside
          className="sidebar-mobile"
          style={{
            position: 'fixed',
            left: 0,
            top: 0,
            bottom: 0,
            zIndex: 41,
            width: 'min(280px, 85vw)',
            borderRight: '1px solid var(--line)',
            background: 'var(--surface-elevated, var(--bg-1))',
            backdropFilter: 'blur(24px)',
            WebkitBackdropFilter: 'blur(24px)',
            flexDirection: 'column',
            padding: '20px 12px',
            overflow: 'auto',
            transform: mobileOpen ? 'translateX(0)' : 'translateX(-100%)',
            transition: 'transform 280ms cubic-bezier(0.16, 1, 0.3, 1)',
            boxShadow: '0 20px 48px rgba(0,0,0,0.25)',
          }}
        >
          {renderSidebarContent(false, false)}
        </aside>
      </>
    </MotionConfig>
  );
};

export const Topbar = ({
  title,
  subtitle,
  actions,
  crumbs,
}: {
  title: string;
  subtitle?: string;
  actions?: React.ReactNode;
  crumbs?: string[];
}) => (
  <header
    style={{
      padding: 'clamp(14px, 2.5vw, 20px) clamp(16px, 3vw, 28px)',
      borderBottom: '1px solid var(--line)',
      background: 'var(--glass)',
      backdropFilter: 'blur(20px) saturate(180%)',
      WebkitBackdropFilter: 'blur(20px) saturate(180%)',
      display: 'flex',
      justifyContent: 'space-between',
      alignItems: 'flex-end',
      gap: 16,
      flexWrap: 'wrap',
      position: 'sticky',
      top: 0,
      zIndex: 25,
    }}
  >
    <div style={{ minWidth: 0, flex: 1 }}>
      {crumbs && (
        <div
          style={{
            fontFamily: 'var(--mono)',
            fontSize: '11px',
            color: 'var(--text-3)',
            textTransform: 'uppercase',
            letterSpacing: '0.06em',
            marginBottom: 4,
            overflow: 'hidden',
            textOverflow: 'ellipsis',
            whiteSpace: 'nowrap',
          }}
        >
          {crumbs.join(' / ')}
        </div>
      )}
      <h1
        style={{
          fontSize: 'clamp(20px, 3vw, 24px)',
          margin: 0,
          letterSpacing: '-0.025em',
          fontWeight: 600,
          color: 'var(--text)',
          overflow: 'hidden',
          textOverflow: 'ellipsis',
          whiteSpace: 'nowrap',
        }}
      >
        {title}
      </h1>
      {subtitle && (
        <div style={{ color: 'var(--text-3)', fontSize: '13px', marginTop: 2 }}>{subtitle}</div>
      )}
    </div>
    <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>{actions}</div>
  </header>
);
