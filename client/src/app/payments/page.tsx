'use client';

import { useEffect, useState, useRef, useCallback } from 'react';
import { motion, MotionConfig } from 'framer-motion';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { useAuth } from '@/contexts/AuthContext';
import { Sidebar, Topbar } from '@/components/dashboard/Sidebar';
import { Icons } from '@/components/shared/Icons';
import { api } from '@/lib/api';
import type { PaymentHistory as Payment } from '@/types/api';

const STATUS_META: Record<Payment['status'], { label: string; color: string; bg: string; border: string }> = {
  SUCCESS: {
    label: 'Success',
    color: 'var(--green)',
    bg: 'var(--green-dim)',
    border: 'rgba(52, 199, 89, 0.28)',
  },
  PENDING: {
    label: 'Pending',
    color: 'var(--orange)',
    bg: 'rgba(255, 149, 0, 0.12)',
    border: 'rgba(255, 149, 0, 0.28)',
  },
  FAILED: {
    label: 'Failed',
    color: 'var(--red)',
    bg: 'rgba(255, 59, 48, 0.12)',
    border: 'rgba(255, 59, 48, 0.28)',
  },
  EXPIRED: {
    label: 'Expired',
    color: 'var(--text-3)',
    bg: 'var(--bg-2)',
    border: 'var(--line)',
  },
};

function formatPlanName(plan?: string, isPro?: boolean): string {
  if (plan === 'pro-annual') return 'Pro Annual';
  if (plan === 'pro' || isPro) return 'Pro';
  if (plan === 'student-annual') return 'Student Annual';
  if (plan === 'student') return 'Student';
  if (plan === 'trial') return 'Trial';
  return 'Free';
}

function formatDateTime(dateStr: string): string {
  const d = new Date(dateStr);
  const datePart = d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
  const timePart = d.toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit', hour12: true }).toUpperCase();
  return `${datePart} · ${timePart}`;
}

function formatShortDate(dateStr: string): string {
  return new Date(dateStr).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
}

export default function PaymentsPage() {
  const { user, loading: authLoading, logout } = useAuth();
  const router = useRouter();
  const [payments, setPayments] = useState<Payment[]>([]);
  const [loading, setLoading] = useState(true);
  const [hasMore, setHasMore] = useState(false);
  const [nextCursor, setNextCursor] = useState<string | null>(null);
  const [statusFilter, setStatusFilter] = useState<'ALL' | 'SUCCESS' | 'PENDING' | 'FAILED'>('ALL');
  const [copiedOrderId, setCopiedOrderId] = useState<string | null>(null);
  const sentinelRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!authLoading && !user) router.push('/login');
  }, [user, authLoading, router]);

  const fetchPayments = useCallback(async (cursor?: string) => {
    try {
      const res = await api.getPaymentHistory({ cursor, limit: 20 });
      if (res.success && res.data) {
        setPayments((prev) => (cursor ? [...prev, ...res.data.payments] : res.data.payments));
        setNextCursor(res.data.nextCursor);
        setHasMore(res.data.hasMore);
      }
    } catch {
      // silent
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    if (user) fetchPayments();
  }, [user, fetchPayments]);

  useEffect(() => {
    if (!sentinelRef.current || !hasMore) return;
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0].isIntersecting && nextCursor) {
          fetchPayments(nextCursor);
        }
      },
      { threshold: 0.1 },
    );
    observer.observe(sentinelRef.current);
    return () => observer.disconnect();
  }, [hasMore, nextCursor, fetchPayments]);

  const handleNav = (id: string) => {
    if (id === 'overview') router.push('/overview');
    else if (id === 'gateways') router.push('/gateways');
    else if (id === 'balancers') router.push('/loadbalancers');
    else if (id === 'settings') router.push('/settings');
    else if (id === 'sessions') router.push('/sessions');
    else if (id === 'ai-runs') router.push('/ai-runs');
    else if (id === 'payments') router.push('/payments');
    else if (id === 'pro') router.push('/pro');
    else if (id === 'mcp') router.push('/mcp');
  };

  const handleLogout = async () => {
    await logout();
    router.push('/login');
  };

  const copyOrderId = async (orderId: string) => {
    try {
      await navigator.clipboard.writeText(orderId);
      setCopiedOrderId(orderId);
      setTimeout(() => setCopiedOrderId((prev) => (prev === orderId ? null : prev)), 1800);
    } catch {
      // Clipboard may be unavailable
    }
  };

  if (authLoading || !user) return null;

  const planLabel = formatPlanName(user.plan, user.isPro);
  const expiryFormatted = user.planExpiresAt ? formatShortDate(user.planExpiresAt) : null;
  const successPayments = payments.filter((p) => p.status === 'SUCCESS');
  const totalSpent = successPayments.reduce((sum, p) => sum + (Number(p.amount) || 0), 0);
  const pendingCount = payments.filter((p) => p.status === 'PENDING').length;
  const failedCount = payments.filter((p) => p.status === 'FAILED').length;

  const filteredPayments = payments.filter((p) => {
    if (statusFilter === 'ALL') return true;
    return p.status === statusFilter;
  });

  return (
    <MotionConfig reducedMotion="user">
      <div style={{ display: 'flex', height: '100vh', background: 'var(--bg)', flexDirection: 'column', overflow: 'hidden' }}>
        <div className="app-shell" style={{ height: '100%', minHeight: 0, overflow: 'hidden' }}>
          <Sidebar
            current="payments"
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

          <main style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', overflow: 'hidden', height: '100%' }}>
            <Topbar
              crumbs={['Control Plane', 'Billing & Payments']}
              title="Billing & Payments"
              subtitle="Manage your subscription status and inspect payment records"
              actions={
                <Link href="/pro">
                  <button className="btn btn-primary btn-sm">
                    <Icons.Crown size={14} /> {user.isPro ? 'Manage Plan' : 'Upgrade to Pro'}
                  </button>
                </Link>
              }
            />

            <div
              className="no-scrollbar"
              style={{
                padding: 'clamp(16px, 3.5vw, 32px)',
                overflowY: 'auto',
                flex: 1,
                minHeight: 0,
                display: 'flex',
                flexDirection: 'column',
                gap: 'clamp(16px, 2.5vw, 22px)',
              }}
            >
              {/* Subscription & Billing Summary Strip */}
              <motion.div
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.28, ease: [0.16, 1, 0.3, 1] }}
                style={{
                  display: 'grid',
                  gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 220px), 1fr))',
                  gap: 12,
                }}
              >
                <div className="feature-card" style={{ padding: '14px 16px' }}>
                  <div className="kicker" style={{ fontSize: 10, marginBottom: 6 }}>CURRENT SUBSCRIPTION</div>
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
                    <span style={{ display: 'inline-flex', alignItems: 'center', gap: 7, fontSize: 14, fontWeight: 600, color: 'var(--text)' }}>
                      <Icons.Crown size={14} style={{ color: user.isPro ? 'var(--accent)' : 'var(--text-3)' }} />
                      {planLabel}
                    </span>
                    <span
                      className="mono"
                      style={{
                        fontSize: 10,
                        fontWeight: 600,
                        padding: '2px 7px',
                        borderRadius: 999,
                        background: user.isPro ? 'var(--green-dim)' : 'var(--bg-2)',
                        color: user.isPro ? 'var(--green)' : 'var(--text-3)',
                        border: '1px solid var(--line)',
                      }}
                    >
                      {user.isPro ? 'Active' : 'Free Tier'}
                    </span>
                  </div>
                  <div className="mono" style={{ fontSize: 11, color: 'var(--text-3)', marginTop: 5 }}>
                    {expiryFormatted ? `Valid until ${expiryFormatted}` : 'No active billing cycle'}
                  </div>
                </div>

                <div className="feature-card" style={{ padding: '14px 16px' }}>
                  <div className="kicker" style={{ fontSize: 10, marginBottom: 6 }}>TOTAL VERIFIED SPEND</div>
                  <div className="mono" style={{ fontSize: 16, fontWeight: 600, color: 'var(--text)' }}>
                    ₹{totalSpent.toLocaleString('en-IN')}
                  </div>
                  <div className="mono" style={{ fontSize: 11, color: 'var(--text-3)', marginTop: 4 }}>
                    {successPayments.length} successful {successPayments.length === 1 ? 'order' : 'orders'}
                  </div>
                </div>

                <div className="feature-card" style={{ padding: '14px 16px' }}>
                  <div className="kicker" style={{ fontSize: 10, marginBottom: 6 }}>LATEST TRANSACTION</div>
                  <div className="mono" style={{ fontSize: 14, fontWeight: 600, color: 'var(--text)' }}>
                    {payments[0] ? `₹${Number(payments[0].amount).toLocaleString('en-IN')} · ${STATUS_META[payments[0].status].label}` : 'No transactions'}
                  </div>
                  <div className="mono" style={{ fontSize: 11, color: 'var(--text-3)', marginTop: 5 }}>
                    {payments[0]
                      ? `${payments[0].plan ? `${formatPlanName(payments[0].plan)} · ` : ''}${formatShortDate(payments[0].createdAt)}`
                      : 'No completed or failed orders'}
                  </div>
                </div>
              </motion.div>

              {/* Filter Bar */}
              {!loading && payments.length > 0 && (
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10, flexWrap: 'wrap' }}>
                  <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                    {([
                      { id: 'ALL', label: `All (${payments.length})` },
                      { id: 'SUCCESS', label: `Success (${successPayments.length})` },
                      { id: 'PENDING', label: `Pending (${pendingCount})` },
                      { id: 'FAILED', label: `Failed (${failedCount})` },
                    ] as const).map((tab) => {
                      const active = statusFilter === tab.id;
                      return (
                        <button
                          key={tab.id}
                          type="button"
                          onClick={() => setStatusFilter(tab.id)}
                          className="btn btn-sm mono"
                          style={{
                            fontSize: 11,
                            background: active ? 'var(--accent)' : 'var(--bg-2)',
                            color: active ? '#fff' : 'var(--text-2)',
                            border: `1px solid ${active ? 'var(--accent)' : 'var(--line)'}`,
                          }}
                        >
                          {tab.label}
                        </button>
                      );
                    })}
                  </div>
                  <span className="mono" style={{ fontSize: 11.5, color: 'var(--text-3)' }}>
                    Showing {filteredPayments.length} {filteredPayments.length === 1 ? 'record' : 'records'}
                  </span>
                </div>
              )}

              {/* Content */}
              {loading ? (
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(min(100%, 320px), 1fr))', gap: 14 }}>
                  {[0, 1, 2].map((n) => (
                    <div
                      key={n}
                      className="feature-card animate-pulse"
                      style={{ height: 156, background: 'var(--bg-2)' }}
                    />
                  ))}
                </div>
              ) : payments.length === 0 ? (
                <motion.div
                  initial={{ opacity: 0, y: 12 }}
                  animate={{ opacity: 1, y: 0 }}
                  style={{
                    maxWidth: 480,
                    margin: '48px auto',
                    textAlign: 'center',
                    padding: 'clamp(28px, 5vw, 48px)',
                    border: '1px dashed var(--line-2)',
                    borderRadius: 'var(--radius-xl)',
                    background: 'var(--bg-1)',
                  }}
                >
                  <div style={{
                    width: 56, height: 56, margin: '0 auto 18px',
                    borderRadius: 'var(--radius-lg)',
                    border: '1px solid var(--line-2)', background: 'var(--bg)',
                    display: 'flex', alignItems: 'center', justifyContent: 'center',
                  }}>
                    <Icons.CreditCard size={22} stroke="var(--accent)" />
                  </div>
                  <h2 style={{ fontSize: 19, margin: 0, letterSpacing: '-0.02em' }}>No payment records yet</h2>
                  <p style={{ color: 'var(--text-3)', fontSize: 13.5, marginTop: 8, lineHeight: 1.6 }}>
                    Your orders, receipts, and subscription renewals will appear here once you upgrade to Pro.
                  </p>
                  <button
                    onClick={() => router.push('/pro')}
                    className="btn btn-primary btn-sm"
                    style={{ marginTop: 16 }}
                  >
                    View Pro Plans
                  </button>
                </motion.div>
              ) : filteredPayments.length === 0 ? (
                <div style={{
                  padding: 36,
                  textAlign: 'center',
                  border: '1px dashed var(--line)',
                  borderRadius: 'var(--radius-lg)',
                  color: 'var(--text-3)',
                  fontSize: 13,
                }}>
                  No payments match the selected filter.
                </div>
              ) : (
                <div
                  className="dash-cards"
                  style={{
                    display: 'grid',
                    gridTemplateColumns: 'repeat(auto-fill, minmax(min(100%, 320px), 1fr))',
                    gap: 14,
                  }}
                >
                  {filteredPayments.map((p, idx) => {
                    const meta = STATUS_META[p.status] ?? STATUS_META.EXPIRED;
                    return (
                      <motion.div
                        key={p.orderId}
                        initial={{ opacity: 0, y: 10 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ duration: 0.24, delay: Math.min(idx * 0.03, 0.2), ease: [0.16, 1, 0.3, 1] }}
                        className="feature-card"
                        style={{
                          padding: 18,
                          display: 'flex',
                          flexDirection: 'column',
                          gap: 14,
                          background: 'var(--bg-1)',
                        }}
                      >
                        {/* Card Header: Status + Amount + Timestamp */}
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 10 }}>
                          <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                            <span
                              className="mono"
                              style={{
                                fontSize: 10.5,
                                fontWeight: 600,
                                padding: '2px 8px',
                                borderRadius: 999,
                                background: meta.bg,
                                color: meta.color,
                                border: `1px solid ${meta.border}`,
                                display: 'inline-flex',
                                alignItems: 'center',
                                gap: 5,
                              }}
                            >
                              <span style={{ width: 5, height: 5, borderRadius: '50%', background: meta.color }} />
                              {meta.label}
                            </span>
                            <span className="mono" style={{ fontSize: 15, fontWeight: 600, color: 'var(--text)' }}>
                              ₹{Number(p.amount).toLocaleString('en-IN')}
                            </span>
                            {p.plan && (
                              <span
                                className="mono"
                                style={{
                                  fontSize: 10.5,
                                  fontWeight: 600,
                                  padding: '2px 8px',
                                  borderRadius: 999,
                                  background: 'var(--accent-dim)',
                                  color: 'var(--accent)',
                                  border: '1px solid rgba(0, 113, 227, 0.25)',
                                }}
                              >
                                {formatPlanName(p.plan)}
                              </span>
                            )}
                          </div>
                          <span className="mono" style={{ color: 'var(--text-3)', fontSize: 11, whiteSpace: 'nowrap', flexShrink: 0 }}>
                            {formatDateTime(p.createdAt)}
                          </span>
                        </div>

                        {/* Order ID with Copy */}
                        <div
                          style={{
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'space-between',
                            gap: 8,
                            padding: '7px 10px',
                            borderRadius: 'var(--radius)',
                            background: 'var(--bg-2)',
                            border: '1px solid var(--line)',
                          }}
                        >
                          <div style={{ minWidth: 0 }}>
                            <span className="kicker" style={{ fontSize: 9, color: 'var(--text-3)', display: 'block' }}>ORDER ID</span>
                            <code className="mono" style={{ fontSize: 11.5, color: 'var(--text-2)', wordBreak: 'break-all' }}>
                              {p.orderId}
                            </code>
                          </div>
                          <motion.button
                            whileTap={{ scale: 0.92 }}
                            type="button"
                            className="btn btn-ghost btn-sm"
                            onClick={() => copyOrderId(p.orderId)}
                            style={{ padding: '4px 8px', flexShrink: 0 }}
                            title="Copy order ID"
                            aria-label={`Copy order ID ${p.orderId}`}
                          >
                            {copiedOrderId === p.orderId ? <Icons.Check size={12} style={{ color: 'var(--green)' }} /> : <Icons.Copy size={12} />}
                          </motion.button>
                        </div>

                        {/* Metadata Grid */}
                        <div style={{
                          display: 'grid',
                          gridTemplateColumns: 'repeat(3, 1fr)',
                          gap: 10,
                          paddingTop: 12,
                          borderTop: '1px solid var(--line)',
                        }}>
                          <div>
                            <div className="kicker" style={{ fontSize: 9.5, color: 'var(--text-3)' }}>Method</div>
                            <div className="mono" style={{ fontSize: 11.5, marginTop: 3, fontWeight: 500, color: 'var(--text)', textTransform: 'uppercase' }}>
                              {p.paymentMethod || 'Online'}
                            </div>
                          </div>
                          <div>
                            <div className="kicker" style={{ fontSize: 9.5, color: 'var(--text-3)' }}>Currency</div>
                            <div className="mono" style={{ fontSize: 11.5, marginTop: 3, fontWeight: 500, color: 'var(--text)' }}>
                              {p.currency || 'INR'}
                            </div>
                          </div>
                          <div>
                            <div className="kicker" style={{ fontSize: 9.5, color: p.status === 'PENDING' && p.cleanupAt ? 'var(--orange)' : 'var(--text-3)' }}>
                              {p.status === 'PENDING' && p.cleanupAt ? 'Auto-removes' : 'Order Expiry'}
                            </div>
                            <div className="mono" style={{ fontSize: 11.5, marginTop: 3, fontWeight: 500, color: p.status === 'PENDING' && p.cleanupAt ? 'var(--orange)' : 'var(--text-2)' }}>
                              {p.status === 'PENDING' && p.cleanupAt ? formatDateTime(p.cleanupAt) : formatShortDate(p.expiresAt)}
                            </div>
                          </div>
                        </div>
                      </motion.div>
                    );
                  })}

                  {hasMore && <div ref={sentinelRef} style={{ height: 1 }} />}
                  {hasMore && (
                    <div style={{ gridColumn: '1/-1', textAlign: 'center', padding: 12, color: 'var(--text-3)', fontSize: 12 }}>
                      Loading more…
                    </div>
                  )}
                </div>
              )}
            </div>
          </main>
        </div>
      </div>
    </MotionConfig>
  );
}
