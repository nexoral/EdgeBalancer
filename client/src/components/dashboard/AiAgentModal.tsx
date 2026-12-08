'use client';

import { memo, useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion, MotionConfig } from 'framer-motion';
import { Icons } from '@/components/shared/Icons';
import { LogoMark } from '@/components/shared/Logo';
import { FormattedMessage } from '@/components/shared/FormattedMessage';
import type { AiEvent, AiOutcome, AiProviderPreference, AiStep, ConversationTurn, LoadBalancer } from '@/types/api';
import Link from 'next/link';

const MAX_PROMPT_LENGTH = 4000;
const MAX_PROMPT_HEIGHT = 220;

const TOOL_LABELS: Record<string, string> = {
  find_tools: 'Looking inside the toolbox',
  search_knowledge_base: 'Reading books so you do not have to',
  list_zones: 'Knocking on Cloudflare door',
  validate_hostname: 'Checking if that domain is free to claim',
  list_load_balancers: 'Counting all your load balancers',
  list_gateways: 'Checking who is guarding your APIs',
  create_load_balancer: 'Cooking up a fresh load balancer',
  update_load_balancer: 'Teaching the load balancer new tricks',
  delete_load_balancer: 'Throwing this load balancer in the trash',
  pause_load_balancer: 'Putting the load balancer to sleep',
  resume_load_balancer: 'Waking up the load balancer with coffee',
  create_gateway: 'Hiring a bouncer for your API',
  update_gateway: 'Giving the gatekeeper new rules',
  delete_gateway: 'Tearing down the front gate',
  pause_gateway: 'Closing the gate for a quick nap',
  resume_gateway: 'Opening the gate back up for traffic',
  web_search: 'Googling the fix like a senior developer',
  fetch_url: 'Reading that webpage line by line',
  compact_chat: 'Cutting the extra weight from our chat',
  count_tokens: 'Counting every token in our chat',
  get_analytics: 'Crunching your traffic and error numbers',
  get_health_status: 'Checking the pulse of your origins',
  restart_origin_health: 'Giving that origin a fresh health check',
  get_user_details: 'Reading your account profile details',
  get_current_plan: 'Checking your current plan and limits',
  list_payments: 'Flipping through your payment receipts',
  list_sessions: 'Scrolling through your deployment history',
  diff_sessions: 'Spotting what changed between deploys',
  rollback_to_session: 'Rewinding back to an older snapshot',
  list_dns_records: 'Peeking into your zone DNS records',
  probe_origin_url: 'Pinging your origin to see if it is awake',
  check_cloudflare_status: 'Double-checking your Cloudflare passes',
};

const labelFor = (tool: string) => TOOL_LABELS[tool] ?? tool.replace(/_/g, ' ');

export interface AiRunState {
  phase: 'running' | 'done';
  runId: string | null;
  progress: number;
  statusMessage: string;
  steps: AiStep[];
  /** Model currently answering — shown top-left of the modal. */
  activeModel: string | null;
  modelNote: string | null;
  isChangingModel?: boolean;
  isCompacting?: boolean;
  outcome: AiOutcome | null;
  message: string;
  loadBalancers: LoadBalancer[];
  tokensSaved?: number;
  contextTokens?: number;
  tokenBudget?: number;
}

export const initialAiRunState: AiRunState = {
  phase: 'running',
  runId: null,
  progress: 4,
  statusMessage: 'Connecting to Edge Ai',
  steps: [],
  activeModel: null,
  modelNote: null,
  isChangingModel: false,
  isCompacting: false,
  outcome: null,
  message: '',
  loadBalancers: [],
  tokensSaved: 0,
  contextTokens: 0,
  tokenBudget: 7000,
};

/** Single place mapping the server's SSE contract onto what the modal renders. */
export function applyAiEvent(state: AiRunState, event: AiEvent): AiRunState {
  switch (event.name) {
    case 'run_start':
      return { ...state, runId: event.payload.runId };

    case 'model_active':
      return { ...state, activeModel: event.payload.model, isChangingModel: false };

    case 'model_switch':
      return { ...state, modelNote: `Falling back to ${event.payload.to}`, activeModel: event.payload.to, isChangingModel: true, message: '' };

    case 'status':
      return { ...state, statusMessage: event.payload.message, progress: event.payload.progress };

    case 'tool_start':
      return {
        ...state,
        message: '',
        isCompacting: event.payload.name === 'compact_chat' ? true : state.isCompacting,
        statusMessage: labelFor(event.payload.name),
        steps: [...state.steps, { label: labelFor(event.payload.name), state: 'running' }],
      };

    case 'tool_result':
      return { ...state, steps: closeLastStep(state.steps, event.payload.ok, event.payload.summary, labelFor(event.payload.name)) };

    case 'compaction_start':
      return {
        ...state,
        isCompacting: true,
        statusMessage: 'Tidying up the chat so my brain does not explode',
        steps: [
          ...state.steps,
          {
            label: 'Packing the chat into a smaller suitcase',
            state: 'running',
            detail: event.payload.tokensBefore
              ? `Chat was getting way too noisy (~${event.payload.tokensBefore.toLocaleString()} tokens)`
              : undefined,
          },
        ],
      };

    case 'compaction_result':
      return {
        ...state,
        isCompacting: false,
        tokensSaved: (state.tokensSaved ?? 0) + (event.payload.tokensSaved ?? 0),
        contextTokens: event.payload.ok ? event.payload.tokensAfter : state.contextTokens,
        statusMessage: event.payload.ok ? 'Chat is clean and light again' : state.statusMessage,
        steps: closeLastStep(
          state.steps,
          event.payload.ok,
          event.payload.ok
            ? `Trimmed ${event.payload.tokensSaved.toLocaleString()} tokens of useless chatter (~${event.payload.tokensBefore.toLocaleString()} down to ~${event.payload.tokensAfter.toLocaleString()})`
            : 'Chat was already clean enough',
        ),
      };

    case 'context_usage':
      return {
        ...state,
        contextTokens: event.payload.tokens,
        tokenBudget: event.payload.tokenBudget,
      };

    case 'token':
      return {
        ...state,
        message: `${state.message}${event.payload.text}`,
      };

    case 'done':
      return {
        ...state,
        phase: 'done',
        progress: 100,
        isChangingModel: false,
        isCompacting: false,
        outcome: event.payload.outcome,
        message: event.payload.message,
        loadBalancers: event.payload.loadBalancers ?? [],
      };

    case 'error':
      return {
        ...state,
        phase: 'done',
        isChangingModel: false,
        isCompacting: false,
        outcome: 'failure',
        message: event.payload.message,
        steps: closeLastStep(state.steps, false, event.payload.message),
      };

    default:
      return state;
  }
}


function closeLastStep(steps: AiStep[], ok: boolean, detail: string, label?: string): AiStep[] {
  const matchIdx = label
    ? steps.findIndex((s) => s.state === 'running' && s.label === label)
    : -1;
  const target = matchIdx !== -1 ? matchIdx : steps.map((s) => s.state).lastIndexOf('running');
  if (target === -1) return steps;
  const next = [...steps];
  next[target] = { ...next[target], state: ok ? 'ok' : 'failed', detail };
  return next;
}

// --- Prompt card ---

interface AiPromptCardProps {
  value: string;
  onChange: (value: string) => void;
  onSubmit: () => void;
  disabled?: boolean;
  isPro?: boolean;
  preferredProvider?: AiProviderPreference;
  onProviderChange?: (provider: AiProviderPreference) => void;
}

const PROVIDER_OPTIONS: Array<{
  value: AiProviderPreference;
  label: string;
  dot: string;
}> = [
  { value: 'auto', label: 'Auto', dot: 'var(--accent)' },
  { value: 'openrouter', label: 'OpenRouter', dot: '#8b5cf6' },
  { value: 'gemini', label: 'Gemini', dot: '#3b82f6' },
  { value: 'nvidia', label: 'NVIDIA', dot: '#22c55e' },
  { value: 'groq', label: 'Groq', dot: '#f97316' },
];

function ProviderSelect({
  value,
  onChange,
  disabled,
  placement = 'up',
}: {
  value: AiProviderPreference;
  onChange: (provider: AiProviderPreference) => void;
  disabled?: boolean;
  placement?: 'up' | 'down';
}) {
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const active = PROVIDER_OPTIONS.find((o) => o.value === value) ?? PROVIDER_OPTIONS[0];

  useEffect(() => {
    if (disabled) setOpen(false);
  }, [disabled]);

  useEffect(() => {
    if (!open) return;
    const onPointer = (e: MouseEvent) => {
      if (rootRef.current && !rootRef.current.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', onPointer);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onPointer);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  return (
    <div ref={rootRef} className="hide-sm" style={{ position: 'relative', display: 'inline-block' }}>
      <motion.button
        type="button"
        aria-label="Preferred AI provider"
        aria-haspopup="listbox"
        aria-expanded={open}
        disabled={disabled}
        whileHover={disabled ? undefined : { scale: 1.02 }}
        whileTap={disabled ? undefined : { scale: 0.97 }}
        onClick={() => !disabled && setOpen((prev) => !prev)}
        style={{
          height: 30,
          padding: '0 10px',
          display: 'inline-flex',
          alignItems: 'center',
          gap: 7,
          fontSize: 12,
          fontWeight: 500,
          borderRadius: 999,
          background: open ? 'var(--bg-1)' : 'var(--bg-2)',
          color: 'var(--text)',
          border: `1px solid ${open ? 'var(--accent)' : 'var(--line-2)'}`,
          boxShadow: open ? '0 0 0 3px var(--accent-dim)' : 'none',
          cursor: disabled ? 'not-allowed' : 'pointer',
          opacity: disabled ? 0.5 : 1,
          transition: 'border-color 0.18s ease, box-shadow 0.18s ease, background 0.18s ease',
        }}
      >
        <span
          style={{
            width: 7,
            height: 7,
            borderRadius: '50%',
            background: active.dot,
            boxShadow: `0 0 6px ${active.dot}`,
            flexShrink: 0,
          }}
        />
        <span>{active.label}</span>
        <motion.span
          animate={{ rotate: open ? 180 : 0 }}
          transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
          style={{ display: 'inline-flex', color: 'var(--text-3)' }}
        >
          <Icons.ChevronDown size={13} />
        </motion.span>
      </motion.button>

      <AnimatePresence>
        {open && !disabled && (
          <motion.div
            role="listbox"
            initial={{ opacity: 0, y: placement === 'up' ? 6 : -6, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: placement === 'up' ? 6 : -6, scale: 0.96 }}
            transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
            style={{
              position: 'absolute',
              right: 0,
              ...(placement === 'up' ? { bottom: 'calc(100% + 8px)' } : { top: 'calc(100% + 8px)' }),
              minWidth: 150,
              padding: 5,
              borderRadius: 'var(--radius-lg)',
              background: 'var(--bg-1)',
              border: '1px solid var(--line-2)',
              boxShadow: 'var(--shadow)',
              backdropFilter: 'blur(14px)',
              zIndex: 40,
            }}
          >
            {PROVIDER_OPTIONS.map((opt) => {
              const selected = opt.value === value;
              return (
                <motion.button
                  key={opt.value}
                  type="button"
                  role="option"
                  aria-selected={selected}
                  whileHover={{ x: 2 }}
                  whileTap={{ scale: 0.98 }}
                  onClick={() => {
                    onChange(opt.value);
                    setOpen(false);
                  }}
                  style={{
                    width: '100%',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: 10,
                    padding: '7px 9px',
                    borderRadius: 'var(--radius)',
                    border: 'none',
                    background: selected ? 'var(--accent-dim)' : 'transparent',
                    color: selected ? 'var(--text)' : 'var(--text-2)',
                    fontSize: 12,
                    cursor: 'pointer',
                    textAlign: 'left',
                  }}
                >
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
                    <span
                      style={{
                        width: 7,
                        height: 7,
                        borderRadius: '50%',
                        background: opt.dot,
                        flexShrink: 0,
                      }}
                    />
                    <span style={{ fontWeight: selected ? 600 : 500 }}>{opt.label}</span>
                  </span>
                  {selected && (
                    <span style={{ color: 'var(--accent)', display: 'inline-flex' }}>
                      <Icons.Check size={13} />
                    </span>
                  )}
                </motion.button>
              );
            })}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

interface ArchitectureTemplate {
  category: 'lb' | 'gateway';
  badge: string;
  badgeColor?: string;
  title: string;
  summary: string;
  prompt: string;
}

const ARCHITECTURE_TEMPLATES: ArchitectureTemplate[] = [
  // --- Load Balancer Cases (8 Combinations) ---
  {
    category: 'lb',
    badge: 'LB: Failover',
    badgeColor: 'var(--orange)',
    title: 'High-Availability Active-Passive Failover',
    summary: 'Primary + standby origin with 15s health probes, CORS & Smart Placement',
    prompt:
      'Create a failover load balancer named "prod-failover" on domain "mysite.com" with subdomain "api" and strategy "failover". Set primary origin https://primary.mysite.com (weight 100) and backup origin https://backup.mysite.com (weight 0). Enable active health checks every 15s probing path "/health", enable CORS for https://app.mysite.com, and enable Smart Placement.',
  },
  {
    category: 'lb',
    badge: 'LB: Weighted RR',
    badgeColor: 'var(--accent)',
    title: 'Weighted Multi-Origin Traffic Cluster',
    summary: '80/20 split across 2 origins with path routing & 150 req/min rate limit',
    prompt:
      'Create a weighted-round-robin load balancer named "api-cluster" on domain "mysite.com" with subdomain "edge" and strategy "weighted-round-robin". Add origins https://srv-primary.mysite.com (weight 80) and https://srv-secondary.mysite.com (weight 20). Path route "/static/*" to origin 1, enable health checks every 30s on "/status", set rate limit to 150 req/min, and enable CORS.',
  },
  {
    category: 'lb',
    badge: 'LB: Geo-Steering',
    badgeColor: 'var(--green)',
    title: 'Global Multi-Region Geo Steering',
    summary: 'Route NA & EU visitors to regional cloud backends with fallback',
    prompt:
      'Deploy a geo-steering load balancer named "global-fleet" on domain "mysite.com" with subdomain "global" and strategy "geo-steering". Route North America (continent NA) to https://us-east.mysite.com (weight 100), Europe (continent EU) to https://eu-west.mysite.com (weight 100), and designate https://us-east.mysite.com as the fallback origin. Enable Smart Placement and 20s health checks.',
  },
  {
    category: 'lb',
    badge: 'LB: Sticky Session',
    badgeColor: 'var(--accent)',
    title: 'Stateful Cookie Sticky Sessions',
    summary: 'Consistent visitor affinity with CORS & 100 req/min rate limiting',
    prompt:
      'Create a cookie-sticky load balancer named "stateful-app" on domain "mysite.com" with subdomain "portal" and strategy "cookie-sticky". Add origins https://node1.mysite.com (weight 100) and https://node2.mysite.com (weight 100). Enable CORS for https://app.mysite.com, set rate limit to 100 req/min, and enable origin health checks on path "/ready".',
  },
  {
    category: 'lb',
    badge: 'LB: IP Hash',
    badgeColor: 'var(--violet)',
    title: 'Deterministic IP-Hash Sharding',
    summary: 'Consistent client-to-origin routing for distributed cache & websocket clusters',
    prompt:
      'Create an ip-hash load balancer named "cache-shards" on domain "mysite.com" with subdomain "cache" and strategy "ip-hash". Add origins https://cache-a.mysite.com (weight 100), https://cache-b.mysite.com (weight 100), and https://cache-c.mysite.com (weight 100). Enable active health checks every 20s probing "/ping", and enable Smart Placement.',
  },
  {
    category: 'lb',
    badge: 'LB: Path Router',
    badgeColor: 'var(--orange)',
    title: 'Micro-Frontend & Service Path Router',
    summary: 'Route /api/*, /app/*, and /assets/* to independent dedicated backends',
    prompt:
      'Deploy a round-robin load balancer named "mfe-router" on domain "mysite.com" with subdomain "app" and strategy "round-robin". Add origins https://mfe-app.mysite.com (weight 100), https://api-backend.mysite.com (weight 100), and https://cdn-assets.mysite.com (weight 100). Path route "/api/*" to origin 2, path route "/assets/*" to origin 3, and default "/app/*" to origin 1 with CORS enabled.',
  },
  {
    category: 'lb',
    badge: 'LB: A/B Sticky',
    badgeColor: 'var(--green)',
    title: 'Weighted Sticky A/B Release Test',
    summary: '50/50 initial split with persistent cookie stickiness for user journey',
    prompt:
      'Create a weighted-cookie-sticky load balancer named "ab-checkout" on domain "mysite.com" with subdomain "pay" and strategy "weighted-cookie-sticky". Add origins https://checkout-v1.mysite.com (weight 50) and https://checkout-v2.mysite.com (weight 50). Enable CORS for https://mysite.com, set rate limit to 80 req/min, and enable 15s health probes.',
  },
  {
    category: 'lb',
    badge: 'LB: Regional Pin',
    badgeColor: 'var(--accent)',
    title: 'Cloud Region Pinning (Smart Placement)',
    summary: 'Pin edge compute directly adjacent to AWS us-east-1 origin for minimal latency',
    prompt:
      'Deploy a round-robin load balancer named "aws-pinned" on domain "mysite.com" with subdomain "us" and strategy "round-robin". Add origins https://ec2-app-1.internal.com (weight 100) and https://ec2-app-2.internal.com (weight 100). Disable Smart Placement and pin execution directly to region "aws:us-east-1" with 30s health checks and rate limit of 300 req/min.',
  },

  // --- API Gateway Cases (8 Combinations) ---
  {
    category: 'gateway',
    badge: 'Gateway: JWT & RBAC',
    badgeColor: 'var(--violet)',
    title: 'Zero-Trust JWT Auth & Route RBAC',
    summary: 'HMAC verification, 403 role check on /admin/* & header claim injection',
    prompt:
      'Deploy an API gateway named "secure-api" on domain "mysite.com" with subdomain "v1" and upstream https://backend.internal.com (weight 100). Enable JWT authentication with HMAC-SHA256, route-level RBAC requiring role "admin" on path "/admin/*", and downstream claim injection injecting X-User-Id and X-User-Roles headers.',
  },
  {
    category: 'gateway',
    badge: 'Gateway: Rate Limit',
    badgeColor: 'var(--orange)',
    title: 'Identity Rate Limiting & Path Throttling',
    summary: '120 req/min per X-API-Key with strict 10 req/min throttle on /login/*',
    prompt:
      'Create an API gateway named "metered-gw" on domain "mysite.com" with subdomain "api" and upstream https://core-api.internal.com. Enable identity-based rate limiting keyed by header "X-API-Key" with a global cap of 120 req/min, and configure a strict per-path rate limit of 10 req/min on path "/auth/login/*".',
  },
  {
    category: 'gateway',
    badge: 'Gateway: BFF Fan-Out',
    badgeColor: 'var(--accent)',
    title: 'BFF Fan-Out & Semantic Edge Cache',
    summary: 'Parallel multi-upstream aggregation + normalized query cache',
    prompt:
      'Deploy an API gateway named "bff-portal" on domain "mysite.com" with subdomain "bff" and upstreams https://users.internal.com (weight 100) and https://orders.internal.com (weight 100). Add a BFF aggregation route on "/dashboard" fanning out to both upstreams, and enable semantic caching on "/public/*" (TTL 300s) with query parameter normalization.',
  },
  {
    category: 'gateway',
    badge: 'Gateway: Shield & Mask',
    badgeColor: 'var(--red)',
    title: 'Contract Shielding & Response Masking',
    summary: 'Edge 400 rejection for missing fields & sensitive data stripping',
    prompt:
      'Create an API gateway named "shield-gateway" on domain "mysite.com" with subdomain "checkout" and upstream https://orders.internal.com. Add contract schema validation on POST "/api/orders" requiring fields "cartId, amount", and add response body shaping on "/api/users/*" stripping sensitive fields "password_hash, ssn".',
  },
  {
    category: 'gateway',
    badge: 'Gateway: Canary Mirror',
    badgeColor: 'var(--green)',
    title: 'Canary Traffic Shadowing (Mirroring)',
    summary: 'Asynchronously duplicate 15% of live traffic to staging with 0ms latency impact',
    prompt:
      'Deploy an API gateway named "canary-api" on domain "mysite.com" with subdomain "gateway" with upstream 1 https://prod.internal.com (weight 100) and upstream 2 https://staging.internal.com (weight 0). Route primary traffic to upstream 1, and enable asynchronous traffic shadowing mirroring 15% of live requests to upstream 2 with 0ms latency impact.',
  },
  {
    category: 'gateway',
    badge: 'Gateway: Mock Sandbox',
    badgeColor: 'var(--accent)',
    title: 'Synthetic Edge Mocks & Sandbox API',
    summary: 'Serve mock endpoints at edge for instant frontend testing without backend',
    prompt:
      'Deploy an API gateway named "mock-sandbox" on domain "mysite.com" with subdomain "sandbox" and upstream https://dev-null.internal.com. Add mock route GET "/mock/user" returning status 200 with JSON {"id": 1, "status": "active"}, mock route POST "/mock/checkout" returning status 201 with JSON {"orderId": "mock-123"}, and enable CORS for *.',
  },
  {
    category: 'gateway',
    badge: 'Gateway: Public API',
    badgeColor: 'var(--orange)',
    title: 'Public Developer API with Query Caching',
    summary: 'Normalize search queries, strip tracking tags & enforce 60 req/min per IP',
    prompt:
      'Create an API gateway named "dev-api" on domain "mysite.com" with subdomain "public" and upstream https://api-read.internal.com. Enable semantic caching on "/v1/search/*" and "/v1/catalog/*" (TTL 600s) with query parameter sorting and stripping of utm_* and fbclid, rate limit 60 req/min, and enable CORS.',
  },
  {
    category: 'gateway',
    badge: 'Gateway: Full Stack',
    badgeColor: 'var(--violet)',
    title: 'Enterprise All-in-One Shielded Gateway',
    summary: 'RBAC Auth + Identity Rate Limit + BFF Fan-Out + Semantic Cache + Masking',
    prompt:
      'Deploy an API gateway named "enterprise-gw" on domain "mysite.com" with subdomain "api" and upstreams https://core.internal.com and https://analytics.internal.com. Enable JWT auth with RBAC (admin role on "/admin/*"), identity rate limiting by "X-API-Key" (200 req/min), BFF aggregation on "/overview", semantic caching on "/public/*" (TTL 300s), and response body shaping stripping "secret_key, token".',
  },
];

export function AiPromptCard({
  value,
  onChange,
  onSubmit,
  disabled,
  isPro,
  preferredProvider = 'auto',
  onProviderChange,
}: AiPromptCardProps) {
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const [isFocused, setIsFocused] = useState(false);
  const [activeTab, setActiveTab] = useState<'all' | 'lb' | 'gateway'>('all');
  const [appliedTitle, setAppliedTitle] = useState<string | null>(null);

  useEffect(() => {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = 'auto';
    const next = Math.min(el.scrollHeight, MAX_PROMPT_HEIGHT);
    el.style.height = `${next}px`;
    el.style.overflowY = el.scrollHeight > MAX_PROMPT_HEIGHT ? 'auto' : 'hidden';
  }, [value]);

  const canSubmit = !disabled && value.trim().length > 0;

  const handleApplyTemplate = (tpl: ArchitectureTemplate) => {
    if (disabled) return;
    onChange(tpl.prompt);
    setAppliedTitle(tpl.title);
    setTimeout(() => setAppliedTitle(null), 1800);
    textareaRef.current?.focus();
  };

  const filteredTemplates = ARCHITECTURE_TEMPLATES.filter((tpl) => {
    if (activeTab === 'lb') return tpl.category === 'lb';
    if (activeTab === 'gateway') return tpl.category === 'gateway';
    return true;
  });

  if (!isPro) {
    return (
      <div className="feature-card" style={{
        padding: 'clamp(18px, 3vw, 24px)',
        marginBottom: 'clamp(20px, 3vw, 28px)',
        display: 'flex', alignItems: 'center', justifyContent: 'space-between',
        gap: 16, flexWrap: 'wrap',
      }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          <div style={{
            width: 32, height: 32, borderRadius: 8,
            background: 'var(--bg-3)', display: 'flex', alignItems: 'center', justifyContent: 'center',
          }}>
            <Icons.Lock size={15} style={{ color: 'var(--text-3)' }} />
          </div>
          <div>
            <div style={{ fontSize: 14, fontWeight: 500, color: 'var(--text)' }}>Autonomous Edge Ai</div>
            <div style={{ fontSize: 12, color: 'var(--text-3)' }}>Natural language architecture synthesis is available on Pro</div>
          </div>
        </div>
        <Link href="/pro">
          <button className="btn btn-primary btn-sm">Upgrade to Pro</button>
        </Link>
      </div>
    );
  }

  return (
    <div style={{
      display: 'grid',
      gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 460px), 1fr))',
      gap: 'clamp(14px, 2vw, 20px)',
      marginBottom: 'clamp(20px, 3vw, 28px)',
      alignItems: 'stretch',
    }}>
      {/* Left Column: Natural Language Input Studio */}
      <div
        className="feature-card animate-slide-up"
        style={{
          padding: 'clamp(18px, 2.5vw, 22px)',
          display: 'flex',
          flexDirection: 'column',
          gap: 12,
          background: 'var(--bg-1)',
          border: '1px solid var(--line-2)',
          boxShadow: 'var(--shadow)',
          justifyContent: 'space-between',
          overflow: 'visible',
        }}
      >
        <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          {/* Header */}
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10, flexWrap: 'wrap' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <div style={{
                display: 'inline-flex', alignItems: 'center', gap: 6,
                padding: '3px 8px', borderRadius: 999,
                background: 'var(--bg-2)', border: '1px solid var(--line)',
                fontSize: 11, fontFamily: 'var(--mono)', color: 'var(--text-2)',
              }}>
                <span style={{
                  width: 6, height: 6, borderRadius: '50%',
                  background: disabled ? 'var(--accent)' : 'var(--green)',
                  display: 'inline-block',
                }} className={disabled ? 'animate-pulse' : ''} />
                <span style={{ fontWeight: 600, letterSpacing: '0.04em' }}>EDGE Ai</span>
              </div>
              <div
                className="hide-sm"
                style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}
                aria-label="Powered by OpenRouter, Gemini, NVIDIA, Groq"
              >
                {/* OpenRouter */}
                <span title="OpenRouter" style={{ display: 'inline-flex', alignItems: 'center' }}>
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                    <path
                      d="M3 12C6.5 12 8.2 7 12.5 7H20M20 7L17 4M20 7L17 10M3 12C6.5 12 8.2 17 12.5 17H20M20 17L17 14M20 17L17 20"
                      stroke="#6366F1"
                      strokeWidth="2.1"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                  </svg>
                </span>
                {/* Google Gemini */}
                <span title="Google Gemini" style={{ display: 'inline-flex', alignItems: 'center' }}>
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                    <defs>
                      <linearGradient id="gemini-sparkle" x1="2" y1="2" x2="22" y2="22" gradientUnits="userSpaceOnUse">
                        <stop offset="0%" stopColor="#1C7DF7" />
                        <stop offset="50%" stopColor="#8E63F3" />
                        <stop offset="100%" stopColor="#E15A64" />
                      </linearGradient>
                    </defs>
                    <path
                      d="M12 1.5C12.35 7.45 16.55 11.65 22.5 12C16.55 12.35 12.35 16.55 12 22.5C11.65 16.55 7.45 12.35 1.5 12C7.45 11.65 11.65 7.45 12 1.5Z"
                      fill="url(#gemini-sparkle)"
                    />
                  </svg>
                </span>
                {/* NVIDIA */}
                <span title="NVIDIA NIM" style={{ display: 'inline-flex', alignItems: 'center' }}>
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                    <path
                      d="M9.7 9.6V7.9C9.85 7.89 10 7.88 10.16 7.88C14.37 7.75 17.13 11.49 17.13 11.49C17.13 11.49 14.15 15.63 10.95 15.63C10.5 15.63 10.09 15.56 9.7 15.44V10.7C11.35 10.9 11.68 11.63 12.67 13.28L14.88 11.42C14.88 11.42 13.27 9.31 10.55 9.31C10.25 9.31 9.97 9.33 9.7 9.37V9.6ZM9.7 4.75V6.73L10.16 6.7C16.01 6.51 19.83 11.49 19.83 11.49C19.83 11.49 15.44 16.82 10.87 16.82C10.46 16.82 10.07 16.78 9.7 16.71V17.94C10.02 17.98 10.35 18 10.69 18C14.95 18 18.03 15.82 21 13.25C21.49 13.65 23.51 14.62 23.92 15.04C21.11 17.4 14.56 19.3 10.74 19.3C10.38 19.3 10.04 19.28 9.7 19.24V21H24V4.75H9.7ZM9.7 15.44C7.42 14.74 6.79 11.57 6.79 11.57C6.79 11.57 7.87 9.81 9.7 9.6V7.9C6.13 8.19 3.09 11.22 3.09 11.22C3.09 11.22 4.82 16.21 9.7 16.71V15.44ZM0 11.33L1.75 9.73C4.04 7.77 6.86 6.84 9.7 6.73V4.75H0V11.33Z"
                      fill="#76B900"
                    />
                  </svg>
                </span>
                {/* Groq */}
                <span title="Groq" style={{ display: 'inline-flex', alignItems: 'center' }}>
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                    <path
                      d="M12 2.5C6.75 2.5 2.5 6.75 2.5 12C2.5 17.25 6.75 21.5 12 21.5C15.65 21.5 18.82 19.44 20.41 16.41L17.42 14.84C16.39 16.8 14.35 18.14 12 18.14C8.61 18.14 5.86 15.39 5.86 12C5.86 8.61 8.61 5.86 12 5.86C14.78 5.86 17.13 7.71 17.89 10.25H12.2V13.4H21.38C21.46 12.95 21.5 12.48 21.5 12C21.5 6.75 17.25 2.5 12 2.5Z"
                      fill="#F55036"
                    />
                  </svg>
                </span>
              </div>
            </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
              <kbd className="mono" style={{
                fontSize: 10, padding: '2px 5px', borderRadius: 4,
                background: 'var(--bg-2)', border: '1px solid var(--line)', color: 'var(--text-3)',
              }}>
                ↵ Enter
              </kbd>
            </div>
          </div>

          {/* Textarea Container */}
          <div style={{
            position: 'relative',
            borderRadius: 'var(--radius)',
            border: `1px solid ${isFocused ? 'var(--accent)' : 'var(--line)'}`,
            background: 'var(--bg)',
            boxShadow: isFocused ? '0 0 0 3px var(--accent-dim)' : 'inset 0 1px 2px rgba(0,0,0,0.02)',
            transition: 'border-color 150ms ease, box-shadow 150ms ease',
            padding: '10px 12px',
          }}>
            <textarea
              ref={textareaRef}
              rows={4}
              maxLength={MAX_PROMPT_LENGTH}
              value={value}
              disabled={disabled}
              onFocus={() => setIsFocused(true)}
              onBlur={() => setIsFocused(false)}
              onChange={(e) => onChange(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !e.shiftKey) {
                  e.preventDefault();
                  if (!disabled && value.trim().length > 0) onSubmit();
                }
              }}
              placeholder="Describe your desired fleet in plain English... or select any architecture template on the right to pre-fill a complete production configuration."
              style={{
                width: '100%',
                background: 'transparent',
                border: 'none',
                outline: 'none',
                resize: 'none',
                minHeight: 110,
                lineHeight: 1.6,
                fontSize: 13.5,
                color: 'var(--text)',
              }}
            />
          </div>
        </div>

        {/* Footer controls */}
        <div style={{
          display: 'flex', alignItems: 'center', justifyContent: 'space-between',
          gap: 10, flexWrap: 'wrap', paddingTop: 8, borderTop: '1px solid var(--line)',
        }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
            <Icons.Shield size={12} style={{ color: 'var(--text-3)' }} />
            <span style={{ fontSize: 11.5, color: 'var(--text-3)' }}>
              Reversible · Confirmed before mutate
            </span>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginLeft: 'auto' }}>
            {onProviderChange && (
              <ProviderSelect
                value={preferredProvider}
                onChange={onProviderChange}
                disabled={disabled}
              />
            )}
            <span className="mono" style={{ fontSize: 11, color: 'var(--text-3)' }}>
              {value.length}/{MAX_PROMPT_LENGTH}
            </span>
            <button
              className="btn btn-primary btn-sm"
              onClick={onSubmit}
              disabled={!canSubmit}
              style={{ display: 'inline-flex', alignItems: 'center', gap: 6, padding: '6px 14px' }}
            >
              <Icons.Zap size={13} />
              <span>Run</span>
              <span className="mono" style={{ fontSize: 10, opacity: 0.8 }}>↵</span>
            </button>
          </div>
        </div>
      </div>

      {/* Right Column: Pre-Configured Templates Card */}
      <div
        className="feature-card animate-slide-up"
        style={{
          padding: 'clamp(18px, 2.5vw, 22px)',
          display: 'flex',
          flexDirection: 'column',
          gap: 12,
          background: 'var(--bg-1)',
          border: '1px solid var(--line-2)',
          boxShadow: 'var(--shadow)',
          justifyContent: 'space-between',
          overflow: 'visible',
        }}
      >
        <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          {/* Header with Filter Tabs */}
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, flexWrap: 'wrap' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
              <Icons.Layers size={14} style={{ color: 'var(--accent)' }} />
              <span className="kicker" style={{ fontSize: 11, color: 'var(--text-2)' }}>ARCHITECTURE TEMPLATES</span>
            </div>

            {/* Filter Tabs */}
            <div style={{ display: 'inline-flex', background: 'var(--bg-2)', padding: 2, borderRadius: 6, border: '1px solid var(--line)' }}>
              <button
                type="button"
                onClick={() => setActiveTab('all')}
                style={{
                  padding: '3px 8px', borderRadius: 4, fontSize: 11, fontFamily: 'var(--mono)',
                  background: activeTab === 'all' ? 'var(--bg)' : 'transparent',
                  color: activeTab === 'all' ? 'var(--text)' : 'var(--text-3)',
                  boxShadow: activeTab === 'all' ? '0 1px 2px rgba(0,0,0,0.06)' : 'none',
                  cursor: 'pointer',
                }}
              >
                All (16)
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('lb')}
                style={{
                  padding: '3px 8px', borderRadius: 4, fontSize: 11, fontFamily: 'var(--mono)',
                  background: activeTab === 'lb' ? 'var(--bg)' : 'transparent',
                  color: activeTab === 'lb' ? 'var(--text)' : 'var(--text-3)',
                  boxShadow: activeTab === 'lb' ? '0 1px 2px rgba(0,0,0,0.06)' : 'none',
                  cursor: 'pointer',
                }}
              >
                LB (8)
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('gateway')}
                style={{
                  padding: '3px 8px', borderRadius: 4, fontSize: 11, fontFamily: 'var(--mono)',
                  background: activeTab === 'gateway' ? 'var(--bg)' : 'transparent',
                  color: activeTab === 'gateway' ? 'var(--text)' : 'var(--text-3)',
                  boxShadow: activeTab === 'gateway' ? '0 1px 2px rgba(0,0,0,0.06)' : 'none',
                  cursor: 'pointer',
                }}
              >
                Gateway (8)
              </button>
            </div>
          </div>

          <div style={{ fontSize: 12, color: 'var(--text-3)' }}>
            Click any template to auto-fill complete parameters into the input studio:
          </div>

          {/* Scrollable Templates List */}
          <div
            className="no-scrollbar"
            style={{
              display: 'flex',
              flexDirection: 'column',
              gap: 8,
              maxHeight: 200,
              overflowY: 'auto',
              paddingRight: 2,
            }}
          >
            {filteredTemplates.map((tpl) => {
              const isApplied = appliedTitle === tpl.title;
              return (
                <div
                  key={tpl.title}
                  onClick={() => handleApplyTemplate(tpl)}
                  style={{
                    padding: '8px 12px',
                    borderRadius: 'var(--radius)',
                    background: isApplied ? 'var(--accent-dim)' : 'var(--bg)',
                    border: `1px solid ${isApplied ? 'var(--accent)' : 'var(--line)'}`,
                    cursor: 'pointer',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: 3,
                    transition: 'border-color 140ms ease, background 140ms ease',
                  }}
                  onMouseEnter={(e) => {
                    if (!isApplied) {
                      e.currentTarget.style.borderColor = 'var(--line-2)';
                      e.currentTarget.style.background = 'var(--bg-2)';
                    }
                  }}
                  onMouseLeave={(e) => {
                    if (!isApplied) {
                      e.currentTarget.style.borderColor = 'var(--line)';
                      e.currentTarget.style.background = 'var(--bg)';
                    }
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                      <span style={{
                        fontSize: 10, fontFamily: 'var(--mono)', padding: '1px 6px', borderRadius: 4,
                        background: 'var(--bg-3)', color: tpl.badgeColor || 'var(--accent)', fontWeight: 600,
                      }}>
                        {tpl.badge}
                      </span>
                      <span style={{ fontSize: 12.5, fontWeight: 500, color: 'var(--text)' }}>
                        {tpl.title}
                      </span>
                    </div>
                    {isApplied ? (
                      <span style={{ fontSize: 10, fontFamily: 'var(--mono)', color: 'var(--green)', fontWeight: 600 }}>
                        Applied ✓
                      </span>
                    ) : (
                      <span style={{ fontSize: 11, color: 'var(--text-3)' }}>
                        Use ↵
                      </span>
                    )}
                  </div>
                  <div style={{ fontSize: 11, color: 'var(--text-3)', lineHeight: 1.4 }}>
                    {tpl.summary}
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Templates Card Footer */}
        <div style={{
          display: 'flex', alignItems: 'center', justifyContent: 'space-between',
          paddingTop: 8, borderTop: '1px solid var(--line)', fontSize: 11, color: 'var(--text-3)',
        }}>
          <span>All required schemas & parameters included</span>
          <span className="mono" style={{ color: 'var(--accent)' }}>16 templates available</span>
        </div>
      </div>
    </div>
  );
}

// --- Agent modal ---

interface AiAgentModalProps {
  isOpen: boolean;
  run: AiRunState;
  /** Full conversation so far — every clarification round-trip stays visible. */
  messages: ConversationTurn[];
  preferredProvider?: AiProviderPreference;
  onProviderChange?: (provider: AiProviderPreference) => void;
  onCancel: () => void;
  onClose: () => void;
  onReply: (text: string) => void;
}

const THINKING_PHRASES = [
  'Brainstorming routing topology…',
  'Analyzing edge requirements…',
  'Formulating deployment strategy…',
  'Fighting against server latency…',
  'Struggling with edge complexities…',
  'Calibrating origin configurations…',
  'Negotiating with Cloudflare edge…',
  'Synthesizing worker rules…',
  'Fine-tuning health checks…',
  'Optimizing failover paths…',
  'Consulting edge documentation…',
  'Synthesizing response…',
];

function useThinkingPhrase(isRunning: boolean, activeStepLabel?: string): string {
  const [index, setIndex] = useState(0);

  useEffect(() => {
    if (!isRunning) return;
    const interval = window.setInterval(() => {
      setIndex((prev) => (prev + 1) % THINKING_PHRASES.length);
    }, 2400);
    return () => window.clearInterval(interval);
  }, [isRunning]);

  if (!isRunning) return '';
  if (activeStepLabel) return activeStepLabel;
  return THINKING_PHRASES[index];
}

function formatModelName(model: string | null): string {
  if (!model) return '';
  const clean = model.includes('/') ? model.split('/')[1] : model;
  return clean.replace(/:free$/, '');
}

function CasinoRollText({ text, className, style }: { text: string; className?: string; style?: React.CSSProperties }) {
  const [items, setItems] = useState<{ id: number; text: string; isNew: boolean }[]>([
    { id: 0, text, isNew: false },
  ]);
  const counterRef = useRef(1);

  useEffect(() => {
    setItems((prev) => {
      const last = prev[prev.length - 1];
      if (last && last.text === text) return prev;
      const nextId = counterRef.current++;
      return [
        { id: last ? last.id : 0, text: last ? last.text : text, isNew: false },
        { id: nextId, text, isNew: true },
      ];
    });

    const timer = setTimeout(() => {
      setItems([{ id: counterRef.current, text, isNew: false }]);
    }, 450);

    return () => clearTimeout(timer);
  }, [text]);

  return (
    <span
      style={{
        display: 'inline-grid',
        gridTemplateAreas: '"slot"',
        alignItems: 'center',
        height: '1.25em',
        lineHeight: '1.25em',
        overflow: 'hidden',
        position: 'relative',
        verticalAlign: 'middle',
        ...style,
      }}
      className={className}
    >
      {items.map((item) => (
        <span
          key={item.id}
          style={{
            gridArea: 'slot',
            display: 'inline-flex',
            alignItems: 'center',
            whiteSpace: 'nowrap',
            animation: item.isNew
              ? 'casinoSlotIn 420ms cubic-bezier(0.16, 1, 0.3, 1.15) forwards'
              : items.length > 1
                ? 'casinoSlotOut 420ms cubic-bezier(0.16, 1, 0.3, 1.15) forwards'
                : 'none',
          }}
        >
          {item.text}
        </span>
      ))}
    </span>
  );
}

/** Smoothly reveals incoming streamed text character-by-character without snapping whole chunks. */
function useSmoothTyping(targetText: string | null, active: boolean): string {
  const [visibleLen, setVisibleLen] = useState(0);

  useEffect(() => {
    if (!active || !targetText) {
      setVisibleLen(0);
      return;
    }
    if (visibleLen > targetText.length) {
      setVisibleLen(targetText.length);
    }
  }, [active, targetText, visibleLen]);

  useEffect(() => {
    if (!active || !targetText || visibleLen >= targetText.length) return;

    const timer = window.setInterval(() => {
      setVisibleLen((prev) => {
        if (prev >= targetText.length) {
          window.clearInterval(timer);
          return prev;
        }
        const remaining = targetText.length - prev;
        const step = Math.max(1, Math.min(8, Math.ceil(remaining / 18)));
        return Math.min(targetText.length, prev + step);
      });
    }, 18);

    return () => window.clearInterval(timer);
  }, [active, targetText, visibleLen]);

  if (!targetText) return '';
  return targetText.slice(0, visibleLen);
}

export function AiAgentModal({
  isOpen,
  run,
  messages,
  preferredProvider = 'auto',
  onProviderChange,
  onCancel,
  onClose,
  onReply,
}: AiAgentModalProps) {
  const finished = run.phase === 'done';
  const succeeded = run.outcome === 'success';

  const [followUpUsed, setFollowUpUsed] = useState(false);
  const threadRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (run.phase === 'running') {
      setFollowUpUsed(false);
    }
  }, [run.phase]);

  const activeStep = run.steps.find((s) => s.state === 'running')?.label;
  const isRca = run.statusMessage.toLowerCase().includes('wrong') || run.statusMessage.toLowerCase().includes('problem');
  const thinkingPhrase = useThinkingPhrase(!finished, activeStep || (isRca ? run.statusMessage : undefined));

  const displayStatus = !finished
    ? thinkingPhrase
    : succeeded
      ? 'All tasks completed successfully'
      : 'Run stopped with issues';

  const statusLabel = finished
    ? (succeeded ? 'Delivered' : 'Failed')
    : (activeStep ? 'Working' : 'Thinking');

  const statusTheme = finished
    ? (succeeded
        ? { bg: 'var(--green-dim)', color: 'var(--green)', border: '1px solid rgba(52, 199, 89, 0.28)' }
        : { bg: 'rgba(255, 59, 48, 0.12)', color: 'var(--red)', border: '1px solid rgba(255, 59, 48, 0.28)' })
    : (activeStep
        ? { bg: 'rgba(255, 149, 0, 0.12)', color: 'var(--orange)', border: '1px solid rgba(255, 149, 0, 0.28)' }
        : { bg: 'var(--accent-dim)', color: 'var(--accent)', border: '1px solid rgba(0, 113, 227, 0.28)' });

  const rawModel = run.activeModel;
  const isChangingModel = Boolean(run.isChangingModel);
  const formattedModel = formatModelName(rawModel);
  const modelDisplayText = isChangingModel ? 'Switching model…' : formattedModel;

  const lastIsAssistant = messages.length > 0 && messages[messages.length - 1].role === 'assistant';
  const historyMessages = lastIsAssistant ? messages.slice(0, -1) : messages;
  const latestAssistantMessage = lastIsAssistant ? messages[messages.length - 1] : null;
  const finalMessageText = latestAssistantMessage?.content || (run.message ? run.message : null);
  const typedMessage = useSmoothTyping(finalMessageText, isOpen);

  useEffect(() => {
    const el = threadRef.current;
    if (!el) return;
    el.scrollTo({ top: el.scrollHeight, behavior: 'smooth' });
  }, [run.steps.length, messages.length, typedMessage]);

  const inputLocked = !finished || followUpUsed;
  const placeholder = !finished
    ? 'Edge Ai is executing…'
    : followUpUsed
      ? 'Follow-up used — start a new chat.'
      : 'Ask Edge Ai for a follow-up or adjustment…';

  const handleSendReply = (text: string) => {
    onReply(text);
    setFollowUpUsed(true);
  };

  return (
    <MotionConfig reducedMotion="user">
      <AnimatePresence>
        {isOpen && (
          <motion.div
            key="edge-ai-backdrop"
            className="edge-ai-backdrop"
            role="dialog"
            aria-modal="true"
            aria-label="Edge Ai"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
          >
            <motion.div
              key="edge-ai-dialog"
              className="edge-ai-dialog"
              initial={{ opacity: 0, y: 20, scale: 0.97 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 16, scale: 0.97 }}
              transition={{ type: 'spring', stiffness: 360, damping: 32, mass: 0.85 }}
            >
              {/* Header */}
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: 12,
                  padding: 'clamp(14px, 2.2vw, 18px) clamp(16px, 3vw, 22px)',
                  borderBottom: '1px solid var(--line)',
                  background: 'var(--glass)',
                  backdropFilter: 'blur(20px) saturate(180%)',
                  WebkitBackdropFilter: 'blur(20px) saturate(180%)',
                  position: 'relative',
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: 12, minWidth: 0, flex: 1 }}>
                  {/* Edge Ai Emblem */}
                  <motion.div
                    animate={!finished ? { scale: [1, 1.06, 1] } : { scale: 1 }}
                    transition={!finished ? { duration: 2, repeat: Infinity, ease: 'easeInOut' } : { duration: 0.2 }}
                    style={{
                      width: 34,
                      height: 34,
                      borderRadius: 10,
                      background: 'linear-gradient(135deg, var(--accent-dim) 0%, rgba(175, 82, 222, 0.12) 100%)',
                      border: '1px solid var(--line-2)',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      flexShrink: 0,
                      boxShadow: 'var(--shadow-sm)',
                    }}
                  >
                    <LogoMark size={19} />
                  </motion.div>

                  <div style={{ minWidth: 0, flex: 1 }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'nowrap', minWidth: 0 }}>
                      <span style={{ fontSize: 15, fontWeight: 600, letterSpacing: '-0.015em', color: 'var(--text)', flexShrink: 0 }}>
                        Edge Ai
                      </span>

                      {/* Status Pill */}
                      <span
                        style={{
                          fontSize: 10,
                          fontWeight: 600,
                          textTransform: 'uppercase',
                          letterSpacing: '0.05em',
                          padding: '2px 8px',
                          borderRadius: 999,
                          background: statusTheme.bg,
                          color: statusTheme.color,
                          border: statusTheme.border,
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: 5,
                          flexShrink: 0,
                          transition: 'background 0.25s ease, color 0.25s ease, border-color 0.25s ease',
                        }}
                      >
                        {!finished && (
                          <motion.span
                            animate={{ opacity: [0.4, 1, 0.4] }}
                            transition={{ duration: 1.4, repeat: Infinity, ease: 'easeInOut' }}
                            style={{
                              width: 5,
                              height: 5,
                              borderRadius: '50%',
                              background: statusTheme.color,
                              flexShrink: 0,
                            }}
                          />
                        )}
                        <CasinoRollText text={statusLabel} />
                      </span>

                      {/* Model Badge (tablet/desktop inline) */}
                      {modelDisplayText && (
                        <span
                          title={rawModel ?? ''}
                          className="mono hide-sm"
                          style={{
                            fontSize: 10.5,
                            fontWeight: 500,
                            letterSpacing: '0.01em',
                            padding: '2px 8px',
                            borderRadius: 999,
                            background: isChangingModel ? 'rgba(255, 149, 0, 0.12)' : 'var(--bg-2)',
                            color: isChangingModel ? 'var(--orange)' : 'var(--text-2)',
                            border: `1px solid ${isChangingModel ? 'rgba(255, 149, 0, 0.3)' : 'var(--line)'}`,
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: 4,
                            flexShrink: 1,
                            minWidth: 0,
                            transition: 'all 0.25s ease',
                          }}
                        >
                          <Icons.Zap size={10} style={{ color: isChangingModel ? 'var(--orange)' : 'var(--accent)', flexShrink: 0 }} />
                          <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                            <CasinoRollText text={modelDisplayText} />
                          </span>
                        </span>
                      )}
                    </div>

                    {/* Subtitle */}
                    <div
                      style={{
                        fontSize: 12,
                        color: 'var(--text-3)',
                        marginTop: 2,
                        display: 'flex',
                        alignItems: 'center',
                        gap: 6,
                        minHeight: 18,
                      }}
                    >
                      {!finished && (
                        <span
                          style={{
                            display: 'inline-block',
                            width: 5,
                            height: 5,
                            borderRadius: '50%',
                            background: 'var(--accent)',
                            flexShrink: 0,
                          }}
                          className="animate-pulse"
                        />
                      )}
                      <span
                        key={displayStatus}
                        className="animate-fade-in"
                        style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}
                      >
                        {displayStatus}
                      </span>
                    </div>

                    {/* Model Badge on mobile */}
                    {modelDisplayText && (
                      <div className="show-sm" style={{ marginTop: 5, alignItems: 'center' }}>
                        <span
                          title={rawModel ?? ''}
                          className="mono"
                          style={{
                            fontSize: 10,
                            fontWeight: 500,
                            padding: '2px 7px',
                            borderRadius: 999,
                            background: isChangingModel ? 'rgba(255, 149, 0, 0.12)' : 'var(--bg-2)',
                            color: isChangingModel ? 'var(--orange)' : 'var(--text-2)',
                            border: `1px solid ${isChangingModel ? 'rgba(255, 149, 0, 0.3)' : 'var(--line)'}`,
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: 4,
                            maxWidth: '100%',
                          }}
                        >
                          <Icons.Zap size={10} style={{ color: isChangingModel ? 'var(--orange)' : 'var(--accent)', flexShrink: 0 }} />
                          <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                            <CasinoRollText text={modelDisplayText} />
                          </span>
                        </span>
                      </div>
                    )}
                  </div>
                </div>

                {/* Action Button */}
                <div style={{ flexShrink: 0 }}>
                  {!finished ? (
                    <motion.button
                      whileHover={{ scale: 1.02 }}
                      whileTap={{ scale: 0.96 }}
                      type="button"
                      className="btn btn-ghost btn-sm"
                      onClick={onCancel}
                      style={{ color: 'var(--text-2)', minHeight: 34 }}
                    >
                      Cancel
                    </motion.button>
                  ) : (
                    <motion.button
                      whileHover={{ scale: 1.02 }}
                      whileTap={{ scale: 0.96 }}
                      type="button"
                      className="btn btn-ghost btn-sm"
                      onClick={onClose}
                      style={{ minHeight: 34 }}
                    >
                      Close
                    </motion.button>
                  )}
                </div>

                {/* Live Progress Seam */}
                {!finished && (
                  <div
                    style={{
                      position: 'absolute',
                      left: 0,
                      right: 0,
                      bottom: 0,
                      height: 2,
                      background: 'var(--bg-3)',
                      overflow: 'hidden',
                    }}
                  >
                    <motion.div
                      initial={{ width: '8%' }}
                      animate={{ width: `${Math.max(run.progress, 10)}%` }}
                      transition={{ duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
                      style={{
                        height: '100%',
                        background: 'linear-gradient(90deg, var(--accent) 0%, var(--green) 100%)',
                      }}
                    />
                  </div>
                )}
              </div>

              {/* Scrollable Thread */}
              <div
                ref={threadRef}
                style={{
                  flex: 1,
                  overflowY: 'auto',
                  padding: 'clamp(14px, 2.5vw, 22px) clamp(14px, 3vw, 24px)',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 14,
                  background: 'var(--bg-1)',
                }}
              >
                {/* Previous conversation turns (with preserved per-turn execution history) */}
                {historyMessages.length > 0 && (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 12, flexShrink: 0 }}>
                    {historyMessages.map((turn, i) => {
                      const isUser = turn.role === 'user';
                      return (
                        <div
                          key={`${turn.role}-${i}`}
                          style={{
                            display: 'flex',
                            flexDirection: 'column',
                            gap: 8,
                            alignItems: isUser ? 'flex-end' : 'stretch',
                          }}
                        >
                          {!isUser && turn.steps && turn.steps.length > 0 && (
                            <StepList steps={turn.steps} finished={true} hasFinalMessage={true} />
                          )}
                          <motion.div
                            initial={{ opacity: 0, y: 10, scale: 0.98 }}
                            animate={{ opacity: 1, y: 0, scale: 1 }}
                            transition={{ duration: 0.25, ease: [0.16, 1, 0.3, 1] }}
                            style={{
                              alignSelf: isUser ? 'flex-end' : 'flex-start',
                              maxWidth: isUser ? 'min(88%, 620px)' : '100%',
                              width: isUser ? undefined : '100%',
                              padding: isUser ? '10px 14px' : '12px 15px',
                              borderRadius: isUser ? '16px 16px 4px 16px' : 'var(--radius-lg)',
                              fontSize: 13.5,
                              lineHeight: 1.55,
                              whiteSpace: isUser ? 'pre-wrap' : undefined,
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
                          {!isUser && turn.loadBalancers && turn.loadBalancers.length > 0 && (
                            <LoadBalancerResultList loadBalancers={turn.loadBalancers} />
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}

                {/* Current Turn Execution Timeline */}
                <StepList steps={run.steps} finished={finished} hasFinalMessage={Boolean(typedMessage)} />

                {/* WhatsApp-style typing indicator before first token arrives */}
                {!finished && !typedMessage && (
                  <div
                    aria-label="Edge Ai is typing"
                    style={{
                      alignSelf: 'flex-start',
                      padding: '12px 16px',
                      borderRadius: 'var(--radius-lg)',
                      background: 'var(--bg)',
                      border: '1px solid var(--line-2)',
                      boxShadow: 'var(--shadow-sm)',
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: 5,
                    }}
                  >
                    {[0, 1, 2].map((dot) => (
                      <motion.span
                        key={dot}
                        animate={{ opacity: [0.3, 1, 0.3], y: [0, -3, 0] }}
                        transition={{
                          duration: 0.9,
                          repeat: Infinity,
                          delay: dot * 0.16,
                          ease: 'easeInOut',
                        }}
                        style={{
                          width: 6,
                          height: 6,
                          borderRadius: '50%',
                          background: 'var(--text-3)',
                          display: 'inline-block',
                        }}
                      />
                    ))}
                  </div>
                )}

                {/* Latest Assistant Response */}
                {typedMessage && (
                  <motion.div
                    initial={{ opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.16, ease: [0.22, 1, 0.36, 1] }}
                    style={{
                      alignSelf: 'flex-start',
                      width: '100%',
                      flexShrink: 0,
                      padding: '14px 16px',
                      borderRadius: 'var(--radius-lg)',
                      fontSize: 13.5,
                      lineHeight: 1.6,
                      userSelect: 'text',
                      WebkitUserSelect: 'text',
                      background: 'var(--bg)',
                      border: `1px solid ${finished && !succeeded ? 'rgba(255, 59, 48, 0.35)' : 'var(--line-2)'}`,
                      color: finished && !succeeded ? 'var(--red)' : 'var(--text)',
                      boxShadow: 'var(--shadow-sm)',
                    }}
                  >
                    <FormattedMessage content={typedMessage} />
                  </motion.div>
                )}

                {/* Deployed Load Balancers */}
                {succeeded && run.loadBalancers.length > 0 && (
                  <LoadBalancerResultList loadBalancers={run.loadBalancers} />
                )}
              </div>

              {/* Isolated Reply Composer */}
              <AiReplyInput
                inputLocked={inputLocked}
                placeholder={placeholder}
                contextTokens={run.contextTokens ?? 0}
                tokenBudget={run.tokenBudget ?? 7000}
                isCompacting={Boolean(run.isCompacting)}
                preferredProvider={preferredProvider}
                onProviderChange={onProviderChange}
                onSend={handleSendReply}
              />
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </MotionConfig>
  );
}

interface AiReplyInputProps {
  inputLocked: boolean;
  placeholder: string;
  contextTokens: number;
  tokenBudget: number;
  isCompacting: boolean;
  preferredProvider: AiProviderPreference;
  onProviderChange?: (provider: AiProviderPreference) => void;
  onSend: (text: string) => void;
}

function ContextRing({
  tokens,
  budget,
  isCompacting,
  disabled,
  onCompact,
}: {
  tokens: number;
  budget: number;
  isCompacting: boolean;
  disabled: boolean;
  onCompact: () => void;
}) {
  const safeBudget = budget > 0 ? budget : 7000;
  const ratio = Math.min(1, Math.max(0, tokens / safeBudget));
  const pct = Math.round(ratio * 100);
  const size = 36;
  const stroke = 3;
  const radius = (size - stroke) / 2;
  const circumference = 2 * Math.PI * radius;
  const offset = isCompacting ? circumference * 0.65 : circumference * (1 - ratio);
  const color = isCompacting
    ? 'var(--accent)'
    : ratio >= 0.85
      ? 'var(--red)'
      : ratio >= 0.6
        ? 'var(--orange)'
        : 'var(--accent)';
  const canClick = !disabled && !isCompacting && tokens > 0;
  const label = isCompacting
    ? 'Compacting chat history…'
    : `${tokens.toLocaleString()} / ${safeBudget.toLocaleString()} tokens (${pct}%) — click to compact chat`;

  return (
    <motion.button
      type="button"
      whileHover={canClick ? { scale: 1.06 } : undefined}
      whileTap={canClick ? { scale: 0.94 } : undefined}
      onClick={canClick ? onCompact : undefined}
      disabled={!canClick}
      title={label}
      aria-label={label}
      style={{
        position: 'relative',
        width: size,
        height: size,
        padding: 0,
        border: 'none',
        background: 'transparent',
        flexShrink: 0,
        display: 'inline-flex',
        alignItems: 'center',
        justifyContent: 'center',
        marginBottom: 4,
        cursor: canClick ? 'pointer' : 'default',
        opacity: disabled && !isCompacting ? 0.55 : 1,
      }}
    >
      <svg
        width={size}
        height={size}
        className={isCompacting ? 'animate-spin' : undefined}
        style={{ transform: isCompacting ? undefined : 'rotate(-90deg)' }}
        aria-hidden="true"
      >
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke="var(--line-2)"
          strokeWidth={stroke}
        />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke={color}
          strokeWidth={stroke}
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={offset}
          style={{ transition: 'stroke-dashoffset 0.35s ease, stroke 0.25s ease' }}
        />
      </svg>
      <span
        className="mono"
        style={{
          position: 'absolute',
          fontSize: 8.5,
          fontWeight: 600,
          color: 'var(--text-2)',
          lineHeight: 1,
          letterSpacing: '-0.04em',
        }}
      >
        {isCompacting ? '…' : `${pct}%`}
      </span>
    </motion.button>
  );
}

const AiReplyInput = memo(function AiReplyInput({
  inputLocked,
  placeholder,
  contextTokens,
  tokenBudget,
  isCompacting,
  preferredProvider,
  onProviderChange,
  onSend,
}: AiReplyInputProps) {
  const [reply, setReply] = useState('');
  const [isFocused, setIsFocused] = useState(false);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const canSend = !inputLocked && reply.trim().length > 0;

  useEffect(() => {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = 'auto';
    const nextHeight = Math.min(Math.max(el.scrollHeight, 44), 120);
    el.style.height = `${nextHeight}px`;
    el.style.overflowY = el.scrollHeight > 120 ? 'auto' : 'hidden';
  }, [reply, placeholder]);

  const submit = () => {
    if (!canSend) return;
    onSend(reply.trim());
    setReply('');
  };

  return (
    <div
      style={{
        borderTop: '1px solid var(--line)',
        padding: '10px clamp(12px, 3vw, 22px)',
        background: 'var(--bg)',
      }}
    >
      <div
        style={{
          display: 'flex',
          gap: 8,
          alignItems: 'flex-end',
          padding: '6px 8px 6px 10px',
          borderRadius: 'var(--radius-xl)',
          background: 'var(--bg-2)',
          border: `1px solid ${isFocused ? 'var(--accent)' : 'var(--line)'}`,
          boxShadow: isFocused ? '0 0 0 3px var(--accent-dim)' : 'none',
          transition: 'border-color 0.2s ease, box-shadow 0.2s ease',
        }}
      >
        <ContextRing
          tokens={contextTokens}
          budget={tokenBudget}
          isCompacting={isCompacting}
          disabled={inputLocked}
          onCompact={() => onSend('compact')}
        />
        <textarea
          ref={textareaRef}
          rows={1}
          maxLength={MAX_PROMPT_LENGTH}
          value={reply}
          disabled={inputLocked}
          onFocus={() => setIsFocused(true)}
          onBlur={() => setIsFocused(false)}
          onChange={(e) => setReply(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && !e.shiftKey) {
              e.preventDefault();
              submit();
            }
          }}
          placeholder={placeholder}
          style={{
            flex: 1,
            minWidth: 0,
            resize: 'none',
            overflowY: 'hidden',
            minHeight: 44,
            maxHeight: 120,
            fontSize: 16,
            lineHeight: 1.4,
            padding: '10px 6px',
            background: 'transparent',
            border: 'none',
            outline: 'none',
            color: 'var(--text)',
          }}
        />
        {onProviderChange && (
          <div className="hide-sm" style={{ marginBottom: 6, flexShrink: 0 }}>
            <ProviderSelect
              value={preferredProvider}
              onChange={onProviderChange}
              disabled={inputLocked}
              placement="up"
            />
          </div>
        )}
        <motion.button
          type="button"
          whileHover={canSend ? { scale: 1.03 } : undefined}
          whileTap={canSend ? { scale: 0.95 } : undefined}
          className="btn btn-primary btn-sm"
          onClick={submit}
          disabled={!canSend}
          style={{
            height: 40,
            marginBottom: 2,
            paddingInline: 14,
            flexShrink: 0,
            borderRadius: 'var(--radius-lg)',
            opacity: canSend ? 1 : 0.45,
          }}
        >
          <span>Send</span>
          <Icons.Arrow size={14} />
        </motion.button>
      </div>
    </div>
  );
});

function StepList({
  steps,
  finished,
  hasFinalMessage,
}: {
  steps: AiStep[];
  finished: boolean;
  hasFinalMessage: boolean;
}) {
  const shouldAutoCollapse = finished && hasFinalMessage;
  const [expanded, setExpanded] = useState(!shouldAutoCollapse);

  useEffect(() => {
    setExpanded(!shouldAutoCollapse);
  }, [shouldAutoCollapse]);

  if (steps.length === 0) return null;

  const okCount = steps.filter((s) => s.state === 'ok').length;
  const failCount = steps.filter((s) => s.state === 'failed').length;
  const summaryText = failCount > 0
    ? `${okCount} completed · ${failCount} failed`
    : `${steps.length} ${steps.length === 1 ? 'step' : 'steps'} completed`;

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
      {/* Interactive Summary Bar */}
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
          {!finished ? (
            <div
              style={{
                width: 12,
                height: 12,
                borderRadius: '50%',
                border: '2px solid var(--accent)',
                borderTopColor: 'transparent',
                flexShrink: 0,
              }}
              className="animate-spin"
            />
          ) : failCount > 0 ? (
            <Icons.X size={13} style={{ color: 'var(--red)', flexShrink: 0 }} />
          ) : (
            <Icons.Check size={13} style={{ color: 'var(--green)', flexShrink: 0 }} />
          )}
          <span style={{ fontSize: 12.5, fontWeight: 500, color: 'var(--text-2)' }}>
            {!finished ? `Executing (${steps.length} ${steps.length === 1 ? 'step' : 'steps'})` : summaryText}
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

      {/* Collapsible Timeline */}
      <AnimatePresence initial={false}>
        {expanded && (
          <motion.div
            key="step-timeline"
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.25, ease: [0.16, 1, 0.3, 1] }}
            style={{ overflow: 'hidden' }}
          >
            <div style={{ padding: '10px 14px', display: 'flex', flexDirection: 'column', gap: 2 }}>
              {steps.map((step, index) => {
                const isOk = step.state === 'ok';
                const isFailed = step.state === 'failed';
                const isRunning = step.state === 'running';
                const isLast = index === steps.length - 1;

                return (
                  <motion.div
                    key={`${step.label}-${index}`}
                    initial={{ opacity: 0, x: -6 }}
                    animate={{ opacity: 1, x: 0 }}
                    transition={{ duration: 0.22, delay: Math.min(index * 0.025, 0.2) }}
                    style={{
                      display: 'flex',
                      alignItems: 'stretch',
                      gap: 10,
                    }}
                  >
                    {/* Timeline Rail & Node */}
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
                          background: isRunning
                            ? 'var(--accent-dim)'
                            : isFailed
                              ? 'rgba(255, 59, 48, 0.12)'
                              : 'var(--green-dim)',
                          flexShrink: 0,
                        }}
                      >
                        {isOk ? (
                          <Icons.Check size={10} style={{ color: 'var(--green)' }} />
                        ) : isFailed ? (
                          <Icons.X size={10} style={{ color: 'var(--red)' }} />
                        ) : (
                          <div
                            style={{
                              width: 9,
                              height: 9,
                              borderRadius: '50%',
                              border: '1.5px solid var(--accent)',
                              borderTopColor: 'transparent',
                            }}
                            className="animate-spin"
                          />
                        )}
                      </div>
                      {!isLast && (
                        <div
                          style={{
                            width: 1,
                            flex: 1,
                            minHeight: 10,
                            marginTop: 3,
                            marginBottom: 2,
                            background: 'var(--line)',
                          }}
                        />
                      )}
                    </div>

                    {/* Step Content */}
                    <div
                      style={{
                        minWidth: 0,
                        flex: 1,
                        paddingBottom: isLast ? 2 : 8,
                        display: 'flex',
                        flexWrap: 'wrap',
                        alignItems: 'baseline',
                        justifyContent: 'space-between',
                        gap: '2px 10px',
                      }}
                    >
                      <span
                        style={{
                          fontSize: 12.5,
                          color: isRunning ? 'var(--text)' : 'var(--text-2)',
                          fontWeight: isRunning ? 500 : 400,
                        }}
                      >
                        {step.label}
                      </span>
                      {step.detail && (
                        <span
                          className="mono"
                          style={{
                            fontSize: 11,
                            color: isFailed ? 'var(--red)' : 'var(--text-3)',
                            wordBreak: 'break-word',
                          }}
                        >
                          {step.detail}
                        </span>
                      )}
                    </div>
                  </motion.div>
                );
              })}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

function LoadBalancerResultList({ loadBalancers }: { loadBalancers: LoadBalancer[] }) {
  if (loadBalancers.length === 0) return null;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
      {loadBalancers.map((lb, idx) => (
        <motion.div
          key={lb.id}
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: idx * 0.05, duration: 0.24, ease: [0.16, 1, 0.3, 1] }}
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 10,
            flexWrap: 'wrap',
            padding: '10px 14px',
            borderRadius: 'var(--radius-lg)',
            border: '1px solid var(--line)',
            background: 'var(--bg)',
            boxShadow: 'var(--shadow-sm)',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 9, minWidth: 0 }}>
            <span
              style={{
                width: 8,
                height: 8,
                borderRadius: '50%',
                background: 'var(--green)',
                boxShadow: '0 0 8px var(--green)',
                flexShrink: 0,
              }}
            />
            <span style={{ fontSize: 13.5, fontWeight: 500, color: 'var(--text)' }}>{lb.name}</span>
          </div>
          <span className="mono" style={{ fontSize: 12, color: 'var(--text-3)' }}>
            {lb.fullDomain}
          </span>
        </motion.div>
      ))}
    </div>
  );
}
