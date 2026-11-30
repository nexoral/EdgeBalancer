'use client';

import { useEffect, useRef, useState, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { useAuth } from '@/contexts/AuthContext';
import { api } from '@/lib/api';
import { Sidebar, Topbar } from '@/components/dashboard/Sidebar';
import { Icons } from '@/components/shared/Icons';
import { FormattedMessage } from '@/components/shared/FormattedMessage';
import { Modal } from '@/components/ui/Modal';
import type { AiRunListItem, AiRunDetail, AiOutcome } from '@/types/api';
import toast from 'react-hot-toast';

function relativeTime(dateStr: string): string {
  const diff = Date.now() - new Date(dateStr).getTime();
  const s = Math.floor(diff / 1000);
  if (s < 60) return `${s}s ago`;
  const m = Math.floor(s / 60);
  if (m < 60) return `${m}m ago`;
  const h = Math.floor(m / 60);
  if (h < 24) return `${h}h ago`;
  const d = Math.floor(h / 24);
  return `${d}d ago`;
}

function formatDuration(ms: number): string {
  if (ms < 1000) return `${ms}ms`;
  return `${(ms / 1000).toFixed(1)}s`;
}

// Outcomes are success | failure today; older documents may still carry retired values
// ('refused', 'needs_input'), which fall through to the neutral styling.
function outcomeColor(outcome: AiOutcome): string {
  if (outcome === 'success') return 'var(--green)';
  if (outcome === 'failure') return 'var(--red)';
  return 'var(--text-3)';
}

function outcomeLabel(outcome: AiOutcome): string {
  if (outcome === 'success') return 'Success';
  if (outcome === 'failure') return 'Failed';
  return String(outcome);
}

function formatModelName(model?: string | null): string {
  if (!model) return '';
  const clean = model.includes('/') ? model.split('/')[1] : model;
  return clean.replace(/:free$/, '');
}

// ─── Detail Modal ──────────────────────────────────────────────────

const runDetailCache = new Map<string, Promise<AiRunDetail> | AiRunDetail>();

async function fetchRunDetail(runId: string): Promise<AiRunDetail> {
  const cached = runDetailCache.get(runId);
  if (cached) {
    return cached;
  }
  const promise = (async () => {
    try {
      const res = await api.getAiRun(runId);
      const data = res.data.run as AiRunDetail;
      runDetailCache.set(runId, data);
      return data;
    } catch (err) {
      runDetailCache.delete(runId);
      throw err;
    }
  })();
  runDetailCache.set(runId, promise);
  return promise;
}

function AiRunDetailModal({ runId, onClose }: { runId: string; onClose: () => void }) {
  const [run, setRun] = useState<AiRunDetail | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const runData = await fetchRunDetail(runId);
        if (!cancelled) setRun(runData);
      } catch (err: any) {
        if (!cancelled) toast.error(err.message || 'Failed to load run details');
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => { cancelled = true; };
  }, [runId]);

  return (
    <Modal isOpen onClose={onClose} title="AI Run Details" size="lg">
      {loading ? (
        <div style={{ display: 'flex', justifyContent: 'center', padding: 48 }}>
          <div style={{
            width: 28, height: 28, border: '3px solid var(--line)',
            borderTopColor: 'var(--accent)', borderRadius: '50%',
            animation: 'spin 0.9s linear infinite',
          }} />
        </div>
      ) : !run ? (
        <div style={{ padding: 24, textAlign: 'center', color: 'var(--text-3)' }}>Run not found</div>
      ) : (
        <div className="no-scrollbar" style={{ display: 'flex', flexDirection: 'column', gap: 20, maxHeight: '70vh', overflowY: 'auto', scrollBehavior: 'smooth' }}>
          {/* Header */}
          <div>
            <div style={{ display: 'flex', gap: 8, alignItems: 'center', marginBottom: 8 }}>
              <span style={{
                fontSize: 11, padding: '2px 8px', borderRadius: 4,
                background: `${outcomeColor(run.outcome)}15`, color: outcomeColor(run.outcome),
                fontWeight: 600, fontFamily: 'var(--mono)',
              }}>
                {outcomeLabel(run.outcome)}
              </span>
              <span style={{ fontSize: 12, color: 'var(--text-3)' }}>{relativeTime(run.createdAt)}</span>
              <span style={{ fontSize: 12, color: 'var(--text-3)' }}>· {formatDuration(run.durationMs)}</span>
            </div>
            {/* The thread below already opens with this prompt as its first bubble */}
            {(!run.turns || run.turns.length === 0) && (
              <div style={{
                fontSize: 14, lineHeight: 1.6, padding: 14,
                background: 'var(--bg-2)', borderRadius: 'var(--radius)',
                border: '1px solid var(--line)', whiteSpace: 'pre-wrap',
              }}>
                {run.prompt}
              </div>
            )}
          </div>

          {/* Conversation — every clarification round-trip the run went through */}
          {run.turns && run.turns.length > 0 && (
            <div>
              <div style={{ fontSize: 13, fontWeight: 600, marginBottom: 8, color: 'var(--text-2)' }}>Conversation</div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                {run.turns.map((turn, i) => (
                  <div
                    key={i}
                    style={{
                      alignSelf: turn.role === 'user' ? 'flex-end' : 'flex-start',
                      maxWidth: '90%',
                      padding: '8px 12px', borderRadius: 'var(--radius)',
                      fontSize: 13, lineHeight: 1.55,
                      whiteSpace: turn.role === 'user' ? 'pre-wrap' : undefined,
                      ...(turn.role === 'user'
                        ? { background: 'var(--accent-dim)', border: '1px solid var(--accent)' }
                        : { background: 'var(--bg-2)', border: '1px solid var(--line)', color: 'var(--text-2)' }),
                    }}
                  >
                    {turn.role === 'user' ? turn.content : <FormattedMessage content={turn.content} />}
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Final answer or question, as shown to the user */}
          {run.finalMessage && (
            <div>
              <div style={{
                fontSize: 13.5, lineHeight: 1.65, padding: 14,
                background: 'var(--bg-2)', borderRadius: 'var(--radius)',
                border: `1px solid ${outcomeColor(run.outcome)}`,
              }}>
                <FormattedMessage content={run.finalMessage} />
              </div>
            </div>
          )}

          {/* Error */}
          {run.error && (
            <div style={{
              padding: 12, background: 'rgba(239,68,68,0.08)', border: '1px solid rgba(239,68,68,0.2)',
              borderRadius: 'var(--radius)', fontSize: 13, color: 'var(--red)',
            }}>
              {run.error}
            </div>
          )}
        </div>
      )}
    </Modal>
  );
}

// ─── Run Card ──────────────────────────────────────────────────────

function AiRunCard({ run, onClick }: { run: AiRunListItem; onClick: () => void }) {
  const startDate = new Date(run.createdAt);
  const endDate = new Date(startDate.getTime() + (run.durationMs || 0));

  const startFormatted = startDate.toLocaleTimeString(undefined, {
    hour: 'numeric',
    minute: '2-digit',
    second: '2-digit',
    hour12: true,
  }).replace(/\b(am|pm)\b/g, m => m.toUpperCase());

  const endFormatted = endDate.toLocaleTimeString(undefined, {
    hour: 'numeric',
    minute: '2-digit',
    second: '2-digit',
    hour12: true,
  }).replace(/\b(am|pm)\b/g, m => m.toUpperCase());

  const dateFormatted = startDate.toLocaleDateString(undefined, {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });

  const formattedModel = formatModelName(run.finalModel);

  return (
    <button
      onClick={onClick}
      className="feature-card feature-card-lift"
      style={{
        display: 'flex', flexDirection: 'column', gap: 10,
        padding: '14px 16px', border: '1px solid var(--line)', borderRadius: 'var(--radius-lg)',
        background: 'var(--bg-1)', cursor: 'pointer', textAlign: 'left',
        width: '100%',
        transition: 'border-color 150ms, background 150ms, transform 150ms',
      }}
      onMouseEnter={e => { e.currentTarget.style.borderColor = 'var(--accent)'; e.currentTarget.style.background = 'var(--bg-2)'; }}
      onMouseLeave={e => { e.currentTarget.style.borderColor = 'var(--line)'; e.currentTarget.style.background = 'var(--bg-1)'; }}
    >
      <div style={{ display: 'flex', flexDirection: 'column', gap: 6, width: '100%', minWidth: 0 }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '6px 8px', width: '100%', minWidth: 0 }}>
          <span style={{
            fontSize: 11, padding: '2px 8px', borderRadius: 4,
            background: `${outcomeColor(run.outcome)}15`, color: outcomeColor(run.outcome),
            fontWeight: 600, fontFamily: 'var(--mono)', flexShrink: 0,
          }}>
            {outcomeLabel(run.outcome)}
          </span>
          {formattedModel && (
            <span
              title={run.finalModel ?? ''}
              className="mono"
              style={{
                fontSize: 10,
                fontWeight: 500,
                letterSpacing: '0.01em',
                padding: '2px 7px',
                borderRadius: 999,
                background: 'var(--bg-2)',
                color: 'var(--text-2)',
                border: '1px solid var(--line)',
                display: 'inline-flex',
                alignItems: 'center',
                gap: 4,
                maxWidth: '100%',
              }}
            >
              <Icons.Zap size={10} style={{ color: 'var(--accent)', flexShrink: 0 }} />
              <span style={{ wordBreak: 'break-word' }}>
                {formattedModel}
              </span>
            </span>
          )}
        </div>
        <div style={{ fontSize: 11, color: 'var(--text-3)', fontFamily: 'var(--mono)', whiteSpace: 'nowrap' }}>
          {dateFormatted} · {relativeTime(run.createdAt)}
        </div>
      </div>

      <div style={{
        display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 8,
        paddingTop: 10, borderTop: '1px solid var(--line)', width: '100%',
      }}>
        <div>
          <div className="kicker" style={{ fontSize: 9, color: 'var(--text-3)' }}>Started</div>
          <div className="mono" style={{ fontSize: 11, fontWeight: 500, color: 'var(--text)', marginTop: 2 }} title={startFormatted}>
            {startFormatted}
          </div>
        </div>
        <div>
          <div className="kicker" style={{ fontSize: 9, color: 'var(--text-3)' }}>Ended</div>
          <div className="mono" style={{ fontSize: 11, fontWeight: 500, color: 'var(--text)', marginTop: 2 }} title={endFormatted}>
            {endFormatted}
          </div>
        </div>
        <div>
          <div className="kicker" style={{ fontSize: 9, color: 'var(--text-3)' }}>Duration</div>
          <div className="mono" style={{ fontSize: 11, fontWeight: 600, color: 'var(--text)', marginTop: 2 }}>
            {formatDuration(run.durationMs)}
          </div>
        </div>
      </div>
    </button>
  );
}

// ─── Empty State ───────────────────────────────────────────────────

function AiRunsEmptyState() {
  return (
    <div style={{
      display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center',
      padding: '64px 24px', border: '2px dashed var(--line)', borderRadius: 'var(--radius-lg)',
      textAlign: 'center',
    }}>
      <Icons.Zap size={32} style={{ color: 'var(--text-3)', marginBottom: 16 }} />
      <div style={{ fontSize: 15, fontWeight: 500, marginBottom: 8 }}>No AI runs yet</div>
      <div style={{ fontSize: 13, color: 'var(--text-3)', maxWidth: 360 }}>
        Use the AI Agent prompt on the dashboard to create or manage load balancers with natural language. Every run, its steps and its outcome will appear here.
      </div>
    </div>
  );
}

// ─── Page ──────────────────────────────────────────────────────────

export default function AiRunsPage() {
  const router = useRouter();
  const { user, loading: authLoading, logout } = useAuth();

  const [runs, setRuns] = useState<AiRunListItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [nextCursor, setNextCursor] = useState<string | null>(null);
  const [hasMore, setHasMore] = useState(false);
  const [selectedRunId, setSelectedRunId] = useState<string | null>(null);
  const [showDetailUpsell, setShowDetailUpsell] = useState(false);

  const sentinelRef = useRef<HTMLDivElement>(null);
  const fetchingRef = useRef(false);

  useEffect(() => {
    if (!authLoading && !user) router.push('/login');
  }, [user, authLoading, router]);

  const fetchRuns = useCallback(async (reset = false) => {
    if (fetchingRef.current && !reset) return;
    fetchingRef.current = true;
    if (reset) setLoading(true);
    else setLoadingMore(true);
    try {
      const res = await api.getAiRuns({
        cursor: reset ? undefined : (nextCursor ?? undefined),
        limit: 20,
      });
      const { runs: fetched, nextCursor: cursor, hasMore: more } = res.data;
      setRuns(prev => {
        if (reset) return fetched;
        const seen = new Set(prev.map(r => r._id));
        const unique = fetched.filter((r: AiRunListItem) => !seen.has(r._id));
        return [...prev, ...unique];
      });
      setNextCursor(cursor);
      setHasMore(more);
    } catch (err: any) {
      toast.error(err.message || 'Failed to load AI runs');
    } finally {
      fetchingRef.current = false;
      setLoading(false);
      setLoadingMore(false);
    }
  }, [nextCursor]);

  useEffect(() => {
    if (user) fetchRuns(true);
  }, [user]);

  useEffect(() => {
    const sentinel = sentinelRef.current;
    if (!sentinel) return;
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting && hasMore && !loadingMore && !loading) {
          fetchRuns(false);
        }
      },
      { threshold: 0.1 },
    );
    observer.observe(sentinel);
    return () => observer.disconnect();
  }, [hasMore, loadingMore, loading, fetchRuns]);

  const handleNav = (id: string) => {
    if (id === 'overview') router.push('/overview');
    if (id === 'gateways') router.push('/gateways');
    else if (id === 'balancers') router.push('/loadbalancers');
    else if (id === 'settings') router.push('/settings');
    else if (id === 'sessions') router.push('/sessions');
    else if (id === 'pro') router.push('/pro');
    else if (id === 'payments') router.push('/payments');
    else if (id === 'mcp') router.push('/mcp');
  };

  const handleLogout = async () => {
    await logout();
    router.push('/login');
  };

  if (authLoading || !user) return null;

  // Free plan sees the history list; the per-run detail (conversation, outcome) is Pro-only.
  const isPro = !!user?.isPro;
  const openRun = (runId: string) => {
    if (isPro) setSelectedRunId(runId);
    else setShowDetailUpsell(true);
  };

  return (
    <div style={{ display: 'flex', height: '100vh', background: 'var(--bg)', flexDirection: 'column', overflow: 'hidden' }}>
      <div className="app-shell" style={{ height: '100%', minHeight: 0, overflow: 'hidden' }}>
        <Sidebar
          current="ai-runs"
          onNav={handleNav}
          onLogout={handleLogout}
          userEmail={user?.email}
          hasCloudflareCredentials={user?.hasCloudflareCredentials}
          cloudflareOAuthConnected={user?.cloudflareOAuthConnected}
          isReady={!!user?.hasCloudflareCredentials}
          isPro={user?.isPro}
          plan={user?.plan}
          planExpiresAt={user?.planExpiresAt}
        />
        <main style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', overflow: 'hidden', height: '100%' }}>
          <Topbar
            crumbs={['Overview', 'AI Runs']}
            title="AI Runs"
            subtitle="History of every AI Agent request, its steps and its outcome"
          />
          <div className="no-scrollbar" style={{ padding: 'clamp(16px, 4vw, 32px)', overflowY: 'auto', flex: 1, minHeight: 0, scrollBehavior: 'smooth' }}>
            {loading ? (
              <div style={{ display: 'flex', justifyContent: 'center', padding: 48 }}>
                <div style={{
                  width: 28, height: 28, border: '3px solid var(--line)',
                  borderTopColor: 'var(--accent)', borderRadius: '50%',
                  animation: 'spin 0.9s linear infinite',
                }} />
              </div>
            ) : runs.length === 0 ? (
              <AiRunsEmptyState />
            ) : (
              <>
                <div style={{
                  display: 'flex', alignItems: 'center', gap: 8,
                  marginBottom: 'clamp(16px, 3vw, 24px)', fontSize: 13, color: 'var(--text-3)',
                }}>
                  <span style={{ fontFamily: 'var(--mono)' }}>{runs.length} runs</span>
                </div>
                <div
                  className="dash-cards"
                  style={{
                    display: 'grid',
                    gridTemplateColumns: 'repeat(auto-fill, minmax(min(100%, 320px), 1fr))',
                    gap: 16,
                  }}
                >
                  {runs.map((run, idx) => (
                    <AiRunCard key={`${run._id}-${idx}`} run={run} onClick={() => openRun(run._id)} />
                  ))}
                </div>
                <div ref={sentinelRef} style={{ height: 1 }} />
                {loadingMore && (
                  <div style={{ textAlign: 'center', padding: 16, fontSize: 13, color: 'var(--text-3)' }}>
                    Loading more…
                  </div>
                )}
                {!hasMore && runs.length > 0 && (
                  <div style={{ textAlign: 'center', padding: 16, fontSize: 12, color: 'var(--text-3)', fontFamily: 'var(--mono)' }}>
                    — end of history —
                  </div>
                )}
              </>
            )}
          </div>
        </main>
      </div>

      {showDetailUpsell && (
        <Modal isOpen onClose={() => setShowDetailUpsell(false)} title="AI Run Details" size="sm">
          <div style={{ display: 'flex', flexDirection: 'column', gap: 16, padding: '4px 0 8px' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
              <Icons.Lock size={15} style={{ color: 'var(--text-3)' }} />
              <span style={{ fontSize: 13, color: 'var(--text-2)' }}>
                Run details are a Pro feature — the list stays free.
              </span>
            </div>
            <Link href="/pro" style={{ alignSelf: 'flex-end' }}>
              <button className="btn btn-primary btn-sm">Upgrade to Pro</button>
            </Link>
          </div>
        </Modal>
      )}

      {selectedRunId && (
        <AiRunDetailModal runId={selectedRunId} onClose={() => setSelectedRunId(null)} />
      )}
    </div>
  );
}
