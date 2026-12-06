import Link from 'next/link';
import { Nav } from '@/components/landing/Nav';
import { Footer } from '@/components/landing/Footer';
import { CTAButton } from '@/components/landing/CTAButton';
import { Icons } from '@/components/shared/Icons';
import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Features — EdgeBalancer',
  description:
    'EdgeBalancer features: 7 load balancing strategies, API Gateway (JWT, RBAC, caching, canary, traffic shadowing, BFF fan-out, schema & body shaping, IP CIDR), Edge Ai, and MCP server.',
  alternates: { canonical: 'https://edge.nexoral.in/features' },
};

type FeatureCard = {
  icon: keyof typeof Icons;
  title: string;
  desc: string;
  tag?: string;
};

const LB_STRATEGIES: FeatureCard[] = [
  { icon: 'Refresh', title: 'Round Robin', desc: 'Edge-local rotating cursor for even distribution across healthy origins.' },
  { icon: 'Activity', title: 'Weighted Round Robin', desc: 'Weighted selection so higher-capacity origins serve proportionally more traffic.' },
  { icon: 'Key', title: 'IP Hash', desc: 'Deterministic affinity using CF-Connecting-IP without requiring cookies.' },
  { icon: 'Link', title: 'Cookie Sticky', desc: 'Assigns an origin on first visit and pins the session via an httpOnly eb_lb cookie.' },
  { icon: 'Layers', title: 'Weighted Cookie Sticky', desc: 'Combines weighted initial selection with cookie-backed session affinity.' },
  { icon: 'Shield', title: 'Failover', desc: 'Primary-backup routing that retries the next healthy origin on 5xx or connection failure.' },
  { icon: 'Globe', title: 'Geo Steering', desc: 'Matches visitor colo → country → continent, with automatic round-robin fallback.' },
];

const LB_PLATFORM: FeatureCard[] = [
  { icon: 'Activity', title: 'Active Health Checks', desc: 'Periodic HTTP probes mark failing origins unhealthy and restore them on recovery.' },
  { icon: 'Refresh', title: 'Pause & Resume Modes', desc: 'Pause with keep-domain (503 maintenance) or release-domain (detach hostname); resume in one click.' },
  { icon: 'Server', title: 'Raw IP → DNS Conversion', desc: 'Numeric IPv4 origins automatically get unproxied Cloudflare DNS A-records so Workers can fetch them.' },
  { icon: 'Shield', title: 'Worker Versions & Rollback', desc: 'Updates deploy via Cloudflare Worker Versions with immutable Session snapshots for instant rollback.' },
  { icon: 'Flow', title: 'Path Routing & Rate Limits', desc: 'Priority-based path rules and per-path requests-per-minute limits at the edge.' },
  { icon: 'Globe', title: 'Smart Placement', desc: 'Toggle Cloudflare Smart Placement or pin compute regions closer to backend origins.' },
];

const GATEWAY_FEATURES: FeatureCard[] = [
  { icon: 'Flow', title: 'Path Routing & Rewrites', desc: 'Priority prefix rules (/api/*, /admin/*, /*) with upstream path rewriting.' },
  { icon: 'Key', title: 'JWT Auth (HS256 / 384 / 512)', desc: 'Verify Bearer token signatures, exp, iss, and aud at the edge before origins are touched.', tag: 'Student+' },
  { icon: 'Shield', title: 'Edge RBAC', desc: 'Require specific JWT role or scope claims per route; unauthorized calls get HTTP 403 at the edge.', tag: 'Student+' },
  { icon: 'Settings', title: 'Header Transforms & Injection', desc: 'Add, override, or strip request/response headers and inject downstream auth headers.', tag: 'Pro (Injection)' },
  { icon: 'Cloud', title: 'Edge Micro-Caching', desc: 'Cache GET responses via Cloudflare Cache API with per-route TTLs and private-header bypass.', tag: 'Student+' },
  { icon: 'Layers', title: 'Canary & Traffic Shadowing', desc: 'Split traffic percentages to canary upstreams or asynchronously mirror live requests.', tag: 'Pro' },
  { icon: 'Server', title: 'BFF Fan-Out Aggregation', desc: 'Fan out parallel upstream microservice calls from one route and merge JSON responses at the edge.', tag: 'Pro' },
  { icon: 'Lock', title: 'IP Allow / Deny (CIDR)', desc: 'Permit or block IPv4/IPv6 CIDR ranges per route at the edge perimeter.' },
  { icon: 'Activity', title: 'Global & Identity Rate Limits', desc: 'Enforce per-route limits globally or keyed by X-API-Key / JWT identity with 429 Retry-After.', tag: 'Student+ (Identity)' },
  { icon: 'Shield', title: 'Schema & Body Shaping', desc: 'Validate JSON payloads and strip sensitive fields (e.g. password_hash) before returning responses.' },
  { icon: 'Copy', title: 'Mock Routes & Custom 502/503', desc: 'Serve static JSON stubs or branded JSON/HTML maintenance payloads when origins are offline.' },
  { icon: 'Globe', title: 'WebSockets, HTTP/2 & gRPC', desc: 'Pass through WebSocket upgrades, CORS preflight caching, and multiplexed gRPC streams.' },
];

function BentoCard({ feature }: { feature: FeatureCard }) {
  const Ico = Icons[feature.icon];
  return (
    <div className="feature-card feature-card-lift p-6 flex flex-col justify-between">
      <div>
        <div className="flex items-center justify-between gap-3 mb-5">
          <div className="w-10 h-10 rounded-xl bg-[var(--accent)]/10 border border-[var(--accent)]/25 flex items-center justify-center">
            <Ico size={18} stroke="var(--accent)" />
          </div>
          {feature.tag && (
            <span className="font-mono text-[10px] uppercase tracking-wider px-2.5 py-0.5 rounded-full bg-[var(--bg-2)] border border-[var(--line)] text-[var(--text-3)]">
              {feature.tag}
            </span>
          )}
        </div>
        <h3 className="text-base font-semibold tracking-tight text-[var(--text)]">{feature.title}</h3>
        <p className="text-sm text-[var(--text-2)] mt-2 leading-relaxed">{feature.desc}</p>
      </div>
    </div>
  );
}

export default function FeaturesPage() {
  return (
    <div className="min-h-screen bg-[var(--bg)] text-[var(--text)]">
      <Nav />

      <main className="w-full">
        {/* Header */}
        <section className="px-6 sm:px-10 lg:px-16 xl:px-20 py-14 sm:py-20">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full border border-[var(--line)] bg-[var(--bg-2)] font-mono text-[11px] text-[var(--text-2)] mb-5">
            <span>Load Balancers · Gateways · Edge Ai · MCP</span>
          </div>
          <h1 className="text-3xl sm:text-5xl lg:text-6xl font-bold tracking-tight leading-[1.05]">
            Everything at the edge
          </h1>
          <p className="mt-5 text-base sm:text-lg text-[var(--text-2)] max-w-3xl leading-relaxed">
            Load balancers and API gateways deployed directly as Cloudflare Workers inside your own account.
            No proxy servers, no traffic inspection, and zero cold starts across 330+ PoPs.
          </p>
          <div className="mt-8 flex flex-wrap gap-3">
            <CTAButton />
            <Link href="/strategies" className="btn btn-ghost btn-sm">Compare 7 strategies →</Link>
            <Link href="/pricing" className="btn btn-ghost btn-sm">View plan limits →</Link>
          </div>
        </section>

        {/* Load Balancer Strategies */}
        <section className="border-t border-[var(--line)] px-6 sm:px-10 lg:px-16 xl:px-20 py-16 sm:py-20">
          <div className="mb-10">
            <div className="kicker mb-2">// load balancing</div>
            <h2 className="text-2xl sm:text-4xl font-bold tracking-tight">Seven routing strategies. One Worker.</h2>
            <p className="mt-3 text-sm sm:text-base text-[var(--text-2)] max-w-2xl leading-relaxed">
              Available on every plan including Free. Switch strategies anytime with Cloudflare Worker Versions and one-click Session rollback.
            </p>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-5">
            {LB_STRATEGIES.map((f) => (
              <BentoCard key={f.title} feature={f} />
            ))}
          </div>
        </section>

        {/* Control Plane & Resilience */}
        <section className="border-t border-[var(--line)] px-6 sm:px-10 lg:px-16 xl:px-20 py-16 sm:py-20 bg-[var(--surface,var(--bg-1))]/30">
          <div className="mb-10">
            <div className="kicker mb-2">// resilience &amp; lifecycle</div>
            <h2 className="text-2xl sm:text-4xl font-bold tracking-tight">Built for zero-downtime operations.</h2>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-5">
            {LB_PLATFORM.map((f) => (
              <BentoCard key={f.title} feature={f} />
            ))}
          </div>
        </section>

        {/* API Gateway */}
        <section className="border-t border-[var(--line)] px-6 sm:px-10 lg:px-16 xl:px-20 py-16 sm:py-20">
          <div className="mb-10">
            <div className="kicker mb-2">// edge api gateway</div>
            <h2 className="text-2xl sm:text-4xl font-bold tracking-tight">Security, caching &amp; traffic control at the edge.</h2>
            <p className="mt-3 text-sm sm:text-base text-[var(--text-2)] max-w-2xl leading-relaxed">
              Protect origins and shape requests before they leave Cloudflare&apos;s network.
            </p>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4 sm:gap-5">
            {GATEWAY_FEATURES.map((f) => (
              <BentoCard key={f.title} feature={f} />
            ))}
          </div>
        </section>

        {/* Edge AI & MCP */}
        <section className="border-t border-[var(--line)] px-6 sm:px-10 lg:px-16 xl:px-20 py-16 sm:py-20 bg-[var(--surface,var(--bg-1))]/30">
          <div className="mb-10">
            <div className="kicker mb-2">// ai &amp; automation</div>
            <h2 className="text-2xl sm:text-4xl font-bold tracking-tight">AI-native control plane.</h2>
          </div>
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="feature-card p-8">
              <div className="flex items-center justify-between mb-4">
                <span className="font-mono text-xs uppercase tracking-wider text-[var(--accent)] font-bold">Edge Ai</span>
                <span className="font-mono text-[11px] px-2.5 py-0.5 rounded-full bg-[var(--accent)]/10 text-[var(--accent)]">30 Tools · Pro</span>
              </div>
              <h3 className="text-xl font-semibold mb-3">Autonomous infrastructure orchestration</h3>
              <p className="text-sm text-[var(--text-2)] leading-relaxed mb-5">
                Deploy, update, pause, resume, inspect analytics, check origin IPs, and debug errors using natural language.
                Streams live SSE steps across a 4-provider failover ladder (OpenRouter → Gemini → NVIDIA NIM → Groq),
                tracks the 4,000-token compaction budget, and switches to read-only Root Cause Analysis if any tool fails.
              </p>
              <Link href="/developers" className="text-xs font-mono text-[var(--accent)] hover:underline">View API &amp; trace docs →</Link>
            </div>

            <div className="feature-card p-8">
              <div className="flex items-center justify-between mb-4">
                <span className="font-mono text-xs uppercase tracking-wider text-[var(--green)] font-bold">MCP Server</span>
                <span className="font-mono text-[11px] px-2.5 py-0.5 rounded-full bg-[var(--green)]/10 text-[var(--green)]">26 Tools · OAuth 2.0 + PKCE</span>
              </div>
              <h3 className="text-xl font-semibold mb-3">Connect Claude Code, Cursor, Codex &amp; more</h3>
              <p className="text-sm text-[var(--text-2)] leading-relaxed mb-5">
                Streamable HTTP endpoint at <code className="font-mono text-xs px-1.5 py-0.5 rounded bg-[var(--bg-2)]">https://apiedge.nexoral.in/mcp</code>{' '}
                with Dynamic Client Registration and <code className="font-mono text-xs">mcp:read</code> / <code className="font-mono text-xs">mcp:write</code> scopes.
                Every mutating call uses the same Redis create locks, automatic rollback, and Session snapshots as the dashboard.
              </p>
              <Link href="/developers#mcp" className="text-xs font-mono text-[var(--accent)] hover:underline">Read MCP setup docs →</Link>
            </div>
          </div>
        </section>
      </main>

      <Footer />
    </div>
  );
}
