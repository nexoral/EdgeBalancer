'use client';

import { useEffect, useRef, useState, useCallback } from 'react';
import { AnimatePresence, motion, MotionConfig } from 'framer-motion';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { useAuth } from '@/contexts/AuthContext';
import { api } from '@/lib/api';
import { Topbar } from '@/components/dashboard/Sidebar';
import { Icons } from '@/components/shared/Icons';
import { FormattedMessage } from '@/components/shared/FormattedMessage';
import { Modal } from '@/components/ui/Modal';
import type { AiRunListItem, AiRunDetail, AiRunToolCall, AiOutcome } from '@/types/api';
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

function AiRunDetailModal({
  runId,
  finalModel,
  onClose,
}: {
  runId: string;
  finalModel?: string | null;
  onClose: () => void;
}) {
  const router = useRouter();
  const [run, setRun] = useState<AiRunDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [secondsLeft, setSecondsLeft] = useState(0);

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

  useEffect(() => {
    if (!run?.resumable || !run?.resumableUntil) {
      setSecondsLeft(0);
      return;
    }
    const target = new Date(run.resumableUntil).getTime();
    const tick = () => setSecondsLeft(Math.max(0, Math.floor((target - Date.now()) / 1000)));
    tick();
    const timer = setInterval(tick, 1000);
    return () => clearInterval(timer);
  }, [run?.resumable, run?.resumableUntil]);

  const handleResume = () => {
    if (!run?.runId || secondsLeft <= 0) return;
    const baseTurns = [...(run.turns || [])];
    if (run.finalMessage && baseTurns[baseTurns.length - 1]?.role !== 'assistant') {
      baseTurns.push({ role: 'assistant', content: run.finalMessage });
    }
    if (baseTurns.length === 0 && run.prompt) {
      baseTurns.push({ role: 'user', content: run.prompt });
    }
    sessionStorage.setItem('eb_resume_ai', JSON.stringify({ runId: run.runId, turns: baseTurns }));
    onClose();
    router.push('/overview');
  };

  const formatTimeLeft = (secs: number) => {
    const m = Math.floor(secs / 60);
    const s = secs % 60;
    return m > 0 ? `${m}m ${s}s` : `${s}s`;
  };

  const formattedModel = formatModelName(finalModel);
  const isSuccess = run?.outcome === 'success';

  return (
    <Modal isOpen onClose={onClose} title="AI Run Details" size="lg">
      <MotionConfig reducedMotion="user">
        {loading ? (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 12, padding: '8px 0' }}>
            <div style={{ height: 34, width: '60%', borderRadius: 'var(--radius)', background: 'var(--bg-2)' }} className="animate-pulse" />
            <div style={{ height: 52, width: '45%', alignSelf: 'flex-end', borderRadius: 16, background: 'var(--bg-2)' }} className="animate-pulse" />
            <div style={{ height: 84, width: '100%', borderRadius: 'var(--radius-lg)', background: 'var(--bg-2)' }} className="animate-pulse" />
          </div>
        ) : !run ? (
          <div style={{ padding: 24, textAlign: 'center', color: 'var(--text-3)' }}>Run not found</div>
        ) : (
          <div
            className="no-scrollbar"
            style={{
              display: 'flex',
              flexDirection: 'column',
              gap: 16,
              maxHeight: 'min(72dvh, 680px)',
              overflowY: 'auto',
              overscrollBehavior: 'contain',
              transform: 'translateZ(0)',
              paddingRight: 2,
            }}
          >
            {/* Metadata Bar */}
            <motion.div
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
              style={{
                display: 'flex',
                flexWrap: 'wrap',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: '8px 12px',
                padding: '10px 14px',
                borderRadius: 'var(--radius-lg)',
                background: 'var(--bg-1)',
                border: '1px solid var(--line)',
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', flexWrap: 'wrap', gap: 8, minWidth: 0 }}>
                <span
                  style={{
                    fontSize: 10.5,
                    fontWeight: 600,
                    textTransform: 'uppercase',
                    letterSpacing: '0.05em',
                    padding: '3px 9px',
                    borderRadius: 999,
                    background: isSuccess ? 'var(--green-dim)' : 'rgba(255, 59, 48, 0.12)',
                    color: outcomeColor(run.outcome),
                    border: `1px solid ${isSuccess ? 'rgba(52, 199, 89, 0.28)' : 'rgba(255, 59, 48, 0.28)'}`,
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: 5,
                    flexShrink: 0,
                  }}
                >
                  <span
                    style={{
                      width: 5,
                      height: 5,
                      borderRadius: '50%',
                      background: outcomeColor(run.outcome),
                    }}
                  />
                  {outcomeLabel(run.outcome)}
                </span>

                {formattedModel && (
                  <span
                    title={finalModel ?? ''}
                    className="mono"
                    style={{
                      fontSize: 10.5,
                      fontWeight: 500,
                      padding: '2px 8px',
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
                    <span style={{ wordBreak: 'break-word' }}>{formattedModel}</span>
                  </span>
                )}
              </div>

              <div className="mono" style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 11.5, color: 'var(--text-3)' }}>
                <span>{relativeTime(run.createdAt)}</span>
                <span>·</span>
                <span style={{ color: 'var(--text-2)', fontWeight: 500 }}>{formatDuration(run.durationMs)}</span>
              </div>
            </motion.div>

            {/* Live Resume Bar (only while Redis conversation key exists) */}
            {run.resumable && run.runId && secondsLeft > 0 && (
              <div
                style={{
                  display: 'flex',
                  flexWrap: 'wrap',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: 10,
                  padding: '10px 14px',
                  borderRadius: 'var(--radius-lg)',
                  background: 'rgba(0, 113, 227, 0.08)',
                  border: '1px solid rgba(0, 113, 227, 0.22)',
                }}
              >
                <div className="mono" style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 12, color: 'var(--text-2)' }}>
                  <span style={{ width: 6, height: 6, borderRadius: '50%', background: 'var(--green)', flexShrink: 0 }} />
                  <span>Session expires in <strong style={{ color: 'var(--text)' }}>{formatTimeLeft(secondsLeft)}</strong></span>
                </div>
                <button
                  type="button"
                  className="btn btn-primary btn-sm"
                  onClick={handleResume}
                >
                  <span>Resume</span>
                  <Icons.Arrow size={13} />
                </button>
              </div>
            )}

            {/* Expandable Tool Calls Timeline (real tool names) */}
            {run.toolCalls && run.toolCalls.length > 0 && (
              <ToolCallsTimeline key={run._id} toolCalls={run.toolCalls} />
            )}

            {/* Fallback Prompt (when turns array is empty) */}
            {(!run.turns || run.turns.length === 0) && (
              <motion.div
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.24, ease: [0.16, 1, 0.3, 1] }}
                style={{
                  alignSelf: 'flex-end',
                  maxWidth: 'min(88%, 620px)',
                  padding: '10px 14px',
                  borderRadius: '16px 16px 4px 16px',
                  fontSize: 13.5,
                  lineHeight: 1.55,
                  whiteSpace: 'pre-wrap',
                  background: 'var(--accent)',
                  color: '#ffffff',
                  boxShadow: 'var(--shadow-sm)',
                }}
              >
                {run.prompt}
              </motion.div>
            )}

            {/* Conversation Thread */}
            {run.turns && run.turns.length > 0 && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                <div className="kicker" style={{ fontSize: 10, color: 'var(--text-3)' }}>
                  Conversation
                </div>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                  {run.turns.map((turn, i) => {
                    const isUser = turn.role === 'user';
                    return (
                      <motion.div
                        key={`${turn.role}-${i}`}
                        initial={{ opacity: 0, y: 10, scale: 0.985 }}
                        animate={{ opacity: 1, y: 0, scale: 1 }}
                        transition={{
                          duration: 0.24,
                          delay: Math.min(i * 0.04, 0.24),
                          ease: [0.16, 1, 0.3, 1],
                        }}
                        style={{
                          alignSelf: isUser ? 'flex-end' : 'flex-start',
                          maxWidth: isUser ? 'min(88%, 620px)' : '100%',
                          width: isUser ? undefined : '100%',
                          padding: isUser ? '10px 14px' : '12px 15px',
                          borderRadius: isUser ? '16px 16px 4px 16px' : 'var(--radius-lg)',
                          fontSize: 13.5,
                          lineHeight: 1.55,
                          whiteSpace: isUser ? 'pre-wrap' : undefined,
                          wordBreak: 'break-word',
                          userSelect: 'text',
                          WebkitUserSelect: 'text',
                          boxShadow: 'var(--shadow-sm)',
                          ...(isUser
                            ? {
                                background: 'var(--accent)',
                                color: '#ffffff',
                                border: '1px solid transparent',
                              }
                            : {
                                background: 'var(--bg)',
                                border: '1px solid var(--line)',
                                color: 'var(--text)',
                              }),
                        }}
                      >
                        {isUser ? turn.content : <FormattedMessage content={turn.content} />}
                      </motion.div>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Final Answer */}
            {run.finalMessage && (
              <motion.div
                initial={{ opacity: 0, y: 12, scale: 0.985 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                transition={{ type: 'spring', stiffness: 320, damping: 28 }}
                style={{
                  padding: '14px 16px',
                  borderRadius: 'var(--radius-lg)',
                  fontSize: 13.5,
                  lineHeight: 1.6,
                  userSelect: 'text',
                  WebkitUserSelect: 'text',
                  background: 'var(--bg)',
                  border: `1px solid ${isSuccess ? 'rgba(52, 199, 89, 0.32)' : 'rgba(255, 59, 48, 0.35)'}`,
                  color: isSuccess ? 'var(--text)' : 'var(--red)',
                  boxShadow: 'var(--shadow-sm)',
                }}
              >
                <FormattedMessage content={run.finalMessage} />
              </motion.div>
            )}

            {/* Error */}
            {run.error && (
              <motion.div
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.22 }}
                style={{
                  display: 'flex',
                  alignItems: 'flex-start',
                  gap: 8,
                  padding: '12px 14px',
                  background: 'rgba(255, 59, 48, 0.08)',
                  border: '1px solid rgba(255, 59, 48, 0.24)',
                  borderRadius: 'var(--radius-lg)',
                  fontSize: 13,
                  color: 'var(--red)',
                }}
              >
                <Icons.X size={15} style={{ marginTop: 2, flexShrink: 0 }} />
                <span>{run.error}</span>
              </motion.div>
            )}
          </div>
        )}
      </MotionConfig>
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

function ToolCallsTimeline({ toolCalls }: { toolCalls: AiRunToolCall[] }) {
  const [expanded, setExpanded] = useState(false);

  const okCount = toolCalls.filter((tc) => tc.ok).length;
  const failCount = toolCalls.length - okCount;
  const summaryText = failCount > 0
    ? `${okCount} completed · ${failCount} failed`
    : `${toolCalls.length} ${toolCalls.length === 1 ? 'tool' : 'tools'} executed`;

  return (
    <div
      style={{
        borderRadius: 'var(--radius-lg)',
        border: '1px solid var(--line)',
        background: 'var(--bg)',
        overflow: 'hidden',
        flexShrink: 0,
      }}
    >
      <button
        type="button"
        onClick={() => setExpanded((prev) => !prev)}
        aria-expanded={expanded}
        style={{
          width: '100%',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 10,
          padding: '9px 14px',
          background: expanded ? 'var(--bg-2)' : 'transparent',
          borderBottom: expanded ? '1px solid var(--line)' : 'none',
          transition: 'background 0.2s ease',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, minWidth: 0 }}>
          {failCount > 0 ? (
            <Icons.X size={13} style={{ color: 'var(--red)', flexShrink: 0 }} />
          ) : (
            <Icons.Check size={13} style={{ color: 'var(--green)', flexShrink: 0 }} />
          )}
          <span style={{ fontSize: 12.5, fontWeight: 500, color: 'var(--text-2)' }}>
            {summaryText}
          </span>
        </div>

        <motion.span
          animate={{ rotate: expanded ? 180 : 0 }}
          transition={{ duration: 0.2 }}
          style={{ display: 'inline-flex', color: 'var(--text-3)', flexShrink: 0 }}
        >
          <Icons.ChevronDown size={15} />
        </motion.span>
      </button>

      <AnimatePresence initial={false}>
        {expanded && (
          <motion.div
            key="tool-calls-timeline"
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.25, ease: [0.16, 1, 0.3, 1] }}
            style={{ overflow: 'hidden' }}
          >
            <div style={{ padding: '10px 14px', display: 'flex', flexDirection: 'column', gap: 2 }}>
              {toolCalls.map((tc, index) => {
                const isLast = index === toolCalls.length - 1;
                return (
                  <div
                    key={`${tc.name}-${index}`}
                    style={{ display: 'flex', alignItems: 'stretch', gap: 10 }}
                  >
                    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', width: 16, flexShrink: 0 }}>
                      <div
                        style={{
                          marginTop: 4,
                          width: 16,
                          height: 16,
                          borderRadius: '50%',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          background: tc.ok ? 'var(--green-dim)' : 'rgba(255, 59, 48, 0.12)',
                          flexShrink: 0,
                        }}
                      >
                        {tc.ok ? (
                          <Icons.Check size={10} style={{ color: 'var(--green)' }} />
                        ) : (
                          <Icons.X size={10} style={{ color: 'var(--red)' }} />
                        )}
                      </div>
                      {!isLast && (
                        <div style={{ width: 1, flex: 1, minHeight: 10, background: 'var(--line)', marginTop: 3 }} />
                      )}
                    </div>

                    <div
                      style={{
                        flex: 1,
                        minWidth: 0,
                        display: 'flex',
                        alignItems: 'baseline',
                        justifyContent: 'space-between',
                        gap: 12,
                        paddingBottom: isLast ? 2 : 10,
                      }}
                    >
                      <span className="mono" style={{ fontSize: 12.5, fontWeight: 500, color: 'var(--text)', wordBreak: 'break-word' }}>
                        {tc.name}
                      </span>
                      <span
                        className="mono"
                        style={{ fontSize: 11, color: tc.ok ? 'var(--text-3)' : 'var(--red)', flexShrink: 0 }}
                      >
                        {formatDuration(tc.durationMs)} · {tc.ok ? 'Completed' : 'Failed'}
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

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
    <>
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
        <AiRunDetailModal
          runId={selectedRunId}
          finalModel={runs.find((r) => r._id === selectedRunId)?.finalModel}
          onClose={() => setSelectedRunId(null)}
        />
      )}
    </>
  );
}
