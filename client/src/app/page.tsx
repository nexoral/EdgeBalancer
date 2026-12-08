import Link from 'next/link';
import { Icons } from '@/components/shared/Icons';
import { WebSiteSchema, SoftwareApplicationSchema, FAQPageSchema, OrganizationSchema } from '@/components/shared/JsonLd';
import { Nav } from '@/components/landing/Nav';
import { Footer } from '@/components/landing/Footer';
import { ScrollAnimator } from '@/components/landing/ScrollAnimator';
import { CTAButton } from '@/components/landing/CTAButton';
import { HeroStats } from '@/components/landing/HeroStats';
import { CostComparisonCard } from '@/components/landing/CostComparisonCard';
import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'EdgeBalancer — Deploy Cloudflare Load Balancers & API Gateways in 60 Seconds',
  description:
    'No-code control plane for Cloudflare Workers: 7 load balancing strategies, API gateway policies (JWT, RBAC, caching, canary, BFF, IP rules), Edge Ai, and MCP server on 330+ PoPs.',
  alternates: { canonical: 'https://edge.nexoral.in' },
  keywords: [
    'cloudflare workers',
    'load balancer',
    'api gateway',
    'cloudflare load balancing alternative',
    'mcp server',
    'edge computing',
  ],
};

const FAQS = [
  {
    question: 'How is EdgeBalancer different from Cloudflare Load Balancing?',
    answer:
      'Cloudflare Load Balancing is DNS-based ($5/balancer + per-query fees). EdgeBalancer generates and deploys a Cloudflare Worker directly to your account for request-level routing, gateway policies, and health checks with zero per-query DNS fees (Cloudflare Workers includes 100k requests/day free).',
  },
  {
    question: 'What happens if EdgeBalancer goes down?',
    answer:
      'Your Workers keep running without interruption. Once deployed, the Worker script lives inside your Cloudflare account. EdgeBalancer is strictly the control plane — all production traffic flows directly from Cloudflare edge to your origins.',
  },
  {
    question: 'Can I control EdgeBalancer from Claude Code, Cursor, or AI?',
    answer:
      'Yes. EdgeBalancer exposes a Streamable HTTP MCP server at https://apiedge.nexoral.in/mcp with 26 tools secured by OAuth 2.0 + PKCE, plus an autonomous in-app Edge Ai agent (Pro) with 35 tools, Redis locks, automatic rollback, and read-only Root Cause Analysis.',
  },
  {
    question: 'How do zero-downtime updates and rollbacks work?',
    answer:
      'Updates use the Cloudflare Worker Versions + Deployments API rather than destructive script overwrites. Every create or edit saves an immutable Session snapshot so you can restore any previous working version in one click.',
  },
  {
    question: 'Do you see or proxy my production traffic?',
    answer:
      'No. We store only encrypted Cloudflare credentials (AES-256-GCM) and deployment metadata in MongoDB. Your traffic flows directly between Cloudflare edge PoPs and your backend origins.',
  },
];

const LB_STRATEGIES = [
  { name: 'Round Robin', desc: 'Even distribution across active origins' },
  { name: 'Weighted Round Robin', desc: 'Proportional traffic split by origin weight' },
  { name: 'IP Hash', desc: 'Deterministic affinity via CF-Connecting-IP' },
  { name: 'Cookie Sticky', desc: 'HttpOnly eb_lb cookie session pinning' },
  { name: 'Weighted Sticky', desc: 'Weighted first landing + cookie affinity' },
  { name: 'Failover', desc: 'Primary origin with automatic healthy backup' },
  { name: 'Geographic Steering', desc: 'Route by colo, country, or continent' },
];

const GATEWAY_CAPABILITIES = [
  { name: 'Path Routing & Header Transforms', desc: 'Prefix rules, path rewrites, and header injection/stripping' },
  { name: 'JWT Auth & RBAC', desc: 'Edge HS256/HS384/HS512 verification and claim-based access' },
  { name: 'Edge Micro-Caching', desc: 'Cache API GET caching with per-route TTL controls' },
  { name: 'Canary & Traffic Shadowing', desc: 'Weighted split rollouts and async dark launches' },
  { name: 'BFF Fan-Out Aggregation', desc: 'Parallel upstream microservice calls merged at the edge' },
  { name: 'Rate Limiting & IP Firewall', desc: 'Global or identity limits (X-API-Key/JWT) + IPv4/IPv6 CIDR rules' },
  { name: 'Mock Routes & Custom Fallbacks', desc: 'Static JSON stubs plus branded 502/503 maintenance pages' },
  { name: 'WebSockets, HTTP/2 & gRPC', desc: 'Full duplex upgrades, schema validation, and body shaping' },
];

const MCP_CLIENTS = ['Claude Code', 'Cursor', 'Codex', 'OpenCode', 'Antigravity', 'Cline', 'Kiro CLI'];

export default function LandingPage() {
  return (
    <div className="w-full min-h-screen bg-[var(--bg)] text-[var(--text)] transition-colors duration-200">
      <WebSiteSchema />
      <SoftwareApplicationSchema />
      <OrganizationSchema />
      <FAQPageSchema faqs={FAQS} />
      <ScrollAnimator />

      <Nav />

      <main className="w-full">
        {/* Hero */}
        <section className="grid grid-cols-1 lg:grid-cols-[1.1fr_0.9fr] items-center gap-12 sm:gap-16 w-full px-6 sm:px-10 lg:px-16 xl:px-20 py-14 sm:py-20 lg:py-24">
          <div>
            <div className="flex flex-wrap items-center gap-2.5 mb-6">
              <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full border border-[var(--line)] bg-[var(--bg-2)] text-xs font-mono text-[var(--text-2)] shadow-2xs">
                <span className="w-2 h-2 rounded-full bg-[var(--green)] shadow-[0_0_8px_var(--green)]" />
                <span>330+ Cloudflare Edge PoPs · Zero Traffic Proxying</span>
              </div>
              <Link
                href="/privacy"
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full border border-[var(--green)]/35 bg-[var(--green)]/10 text-xs font-mono text-[var(--green)] hover:bg-[var(--green)]/15 transition-colors shadow-2xs"
                title="DPDP Act 2023 Compliant — View Privacy Policy"
              >
                <Icons.Shield size={12} />
                <span>DPDP Act 2023 Compliant</span>
              </Link>
            </div>

            <h1 className="text-4xl sm:text-5xl md:text-6xl lg:text-[64px] font-bold tracking-tight text-[var(--text)] leading-[1.04]">
              Load balancers<br />
              &amp; API gateways<br />
              <span className="text-[var(--accent)]">in 60 seconds.</span>
            </h1>

            <p className="mt-6 text-base sm:text-lg text-[var(--text-2)] leading-relaxed max-w-2xl">
              Connect your Cloudflare account, pick origins and policies, and deploy Workers directly to your own
              account. Manage everything from the dashboard, our <strong className="text-[var(--text)]">Edge Ai</strong>,
              or your coding agent via <strong className="text-[var(--text)]">MCP</strong>.
            </p>

            <div className="mt-8 flex flex-wrap items-center gap-3">
              <CTAButton />
              <Link href="/developers" className="btn btn-ghost btn-sm">
                <Icons.Server size={14} />
                <span>API &amp; MCP Docs</span>
              </Link>
              <Link href="/stats" className="btn btn-ghost btn-sm">
                <Icons.Activity size={14} />
                <span>Live Stats</span>
              </Link>
            </div>

            <HeroStats />
          </div>

          <div className="w-full">
            <CostComparisonCard />
          </div>
        </section>

        {/* Proof Metrics Strip */}
        <section className="w-full border-y border-[var(--line)] bg-[var(--surface,var(--bg-1))]/60 backdrop-blur-md px-6 sm:px-10 lg:px-16 xl:px-20 py-10">
          <div className="grid grid-cols-2 md:grid-cols-4 gap-8 text-center">
            {[
              { value: '330+', label: 'Cloudflare Edge PoPs' },
              { value: '7', label: 'Load Balancing Strategies' },
              { value: '26 / 30', label: 'MCP & Edge Ai Tools' },
              { value: '₹0', label: 'Free Tier (5 Balancers)' },
            ].map((stat) => (
              <div key={stat.label} className="p-2">
                <div className="text-3xl sm:text-4xl font-bold tracking-tight text-[var(--accent)]">{stat.value}</div>
                <div className="mt-1.5 text-xs font-mono uppercase tracking-wider text-[var(--text-3)]">{stat.label}</div>
              </div>
            ))}
          </div>
        </section>

        {/* How It Works */}
        <section className="w-full px-6 sm:px-10 lg:px-16 xl:px-20 py-20 sm:py-24">
          <div className="mb-12">
            <div className="kicker mb-3">// how it works</div>
            <h2 className="text-3xl sm:text-5xl font-bold tracking-tight text-[var(--text)]">
              Three steps. No servers to manage.
            </h2>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6 sm:gap-8 w-full">
            {[
              {
                num: '01',
                title: 'Connect Cloudflare',
                desc: 'Authorize via Cloudflare OAuth 2.0 or paste a scoped API token. Credentials are encrypted with AES-256-GCM at rest.',
              },
              {
                num: '02',
                title: 'Configure or Prompt',
                desc: 'Pick a routing strategy, gateway rules, or describe your topology to Edge AI or your MCP client in plain English.',
              },
              {
                num: '03',
                title: 'Deploy to Your Account',
                desc: 'Deploys straight to your Cloudflare account in under a minute, with instant one-click rollback if anything breaks.',
              },
            ].map((step) => (
              <div key={step.num} className="feature-card feature-card-lift p-8">
                <div className="font-mono text-xs font-bold text-[var(--accent)] mb-3">{step.num}</div>
                <h3 className="text-lg font-semibold tracking-tight text-[var(--text)] mb-2">{step.title}</h3>
                <p className="text-sm text-[var(--text-2)] leading-relaxed m-0">{step.desc}</p>
              </div>
            ))}
          </div>
        </section>

        {/* Core Capabilities Bento */}
        <section className="w-full border-t border-[var(--line)] px-6 sm:px-10 lg:px-16 xl:px-20 py-20 sm:py-24">
          <div className="mb-12 flex flex-col md:flex-row md:items-end md:justify-between gap-6">
            <div>
              <div className="kicker mb-3">// platform capabilities</div>
              <h2 className="text-3xl sm:text-5xl font-bold tracking-tight text-[var(--text)]">
                Everything at the edge.
              </h2>
            </div>
            <div className="flex flex-wrap gap-3">
              <Link href="/features" className="btn btn-ghost btn-sm">All features →</Link>
              <Link href="/strategies" className="btn btn-ghost btn-sm">7 strategies →</Link>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 w-full">
            <div className="feature-card p-8 sm:p-10">
              <div className="flex items-center justify-between mb-6">
                <h3 className="text-xs font-mono uppercase tracking-widest text-[var(--accent)] font-bold">
                  Load Balancer Strategies &amp; Resilience
                </h3>
                <span className="font-mono text-[11px] px-2.5 py-0.5 rounded-full bg-[var(--bg-2)] border border-[var(--line)] text-[var(--text-3)]">
                  7 strategies
                </span>
              </div>
              <div className="space-y-4">
                {LB_STRATEGIES.map((s) => (
                  <div key={s.name} className="flex items-baseline gap-3 text-sm">
                    <span className="text-[var(--accent)] font-bold">→</span>
                    <div>
                      <span className="font-semibold text-[var(--text)]">{s.name}</span>
                      <span className="text-[var(--text-3)] ml-2">{s.desc}</span>
                    </div>
                  </div>
                ))}
              </div>
              <div className="mt-6 pt-5 border-t border-[var(--line)] text-xs text-[var(--text-3)] leading-relaxed">
                Includes active origin health checks, automatic raw IP → DNS A-record conversion, Smart Placement, and
                keep-domain / release-domain pause modes.
              </div>
            </div>

            <div className="feature-card p-8 sm:p-10">
              <div className="flex items-center justify-between mb-6">
                <h3 className="text-xs font-mono uppercase tracking-widest text-[var(--accent)] font-bold">
                  Edge API Gateway Policies
                </h3>
                <span className="font-mono text-[11px] px-2.5 py-0.5 rounded-full bg-[var(--bg-2)] border border-[var(--line)] text-[var(--text-3)]">
                  Zero origin overhead
                </span>
              </div>
              <div className="space-y-4">
                {GATEWAY_CAPABILITIES.map((f) => (
                  <div key={f.name} className="flex items-baseline gap-3 text-sm">
                    <span className="text-[var(--accent)] font-bold">→</span>
                    <div>
                      <span className="font-semibold text-[var(--text)]">{f.name}</span>
                      <span className="text-[var(--text-3)] ml-2">{f.desc}</span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Edge AI + MCP Strip */}
          <div className="mt-8 grid grid-cols-1 lg:grid-cols-2 gap-8 w-full">
            <div className="feature-card p-8 flex flex-col justify-between gap-6">
              <div>
                <div className="flex items-center justify-between gap-3 mb-4">
                  <span className="font-mono text-xs uppercase tracking-widest text-[var(--accent)] font-bold">
                    Autonomous Edge Ai
                  </span>
                  <span className="font-mono text-[11px] px-2.5 py-0.5 rounded-full bg-[var(--accent)]/10 text-[var(--accent)] border border-[var(--accent)]/30">
                    30 Tools · Pro
                  </span>
                </div>
                <h3 className="text-xl font-semibold text-[var(--text)] mb-2">
                  Provision, inspect, and debug in plain English
                </h3>
                <p className="text-sm text-[var(--text-2)] leading-relaxed">
                  Streams live SSE execution traces across a 4-provider model ladder (OpenRouter → Gemini → NVIDIA NIM → Groq),
                  executes real orchestrators with Redis locks and automatic rollback, and switches to read-only Root Cause Analysis
                  if a tool fails.
                </p>
              </div>
              <div className="flex flex-wrap gap-2 text-xs font-mono text-[var(--text-3)]">
                {['SSE traces', '4k-token compaction', 'Redis create locks', 'Read-only RCA'].map((tag) => (
                  <span key={tag} className="px-2.5 py-1 rounded-md bg-[var(--bg-2)] border border-[var(--line)]">
                    {tag}
                  </span>
                ))}
              </div>
            </div>

            <div className="feature-card p-8 flex flex-col justify-between gap-6">
              <div>
                <div className="flex items-center justify-between gap-3 mb-4">
                  <span className="font-mono text-xs uppercase tracking-widest text-[var(--green)] font-bold">
                    Native MCP Server
                  </span>
                  <span className="font-mono text-[11px] px-2.5 py-0.5 rounded-full bg-[var(--green)]/10 text-[var(--green)] border border-[var(--green)]/30">
                    26 Tools · OAuth 2.0 + PKCE
                  </span>
                </div>
                <h3 className="text-xl font-semibold text-[var(--text)] mb-2">
                  Operate your edge fleet from your AI coding assistant
                </h3>
                <p className="text-sm text-[var(--text-2)] leading-relaxed">
                  Connect directly to <code className="font-mono text-xs px-1.5 py-0.5 rounded bg-[var(--bg-2)] text-[var(--accent)]">https://apiedge.nexoral.in/mcp</code>{' '}
                  with Dynamic Client Registration and scoped <code className="font-mono text-xs">mcp:read</code> /{' '}
                  <code className="font-mono text-xs">mcp:write</code> permissions.
                </p>
              </div>
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex flex-wrap gap-1.5">
                  {MCP_CLIENTS.map((client) => (
                    <span key={client} className="px-2 py-0.5 rounded bg-[var(--bg-2)] border border-[var(--line)] font-mono text-[11px] text-[var(--text-2)]">
                      {client}
                    </span>
                  ))}
                </div>
                <Link href="/developers#mcp" className="text-xs font-mono text-[var(--accent)] hover:underline shrink-0">
                  Setup guide →
                </Link>
              </div>
            </div>
          </div>
        </section>

        {/* Pricing Teaser */}
        <section className="w-full border-t border-[var(--line)] px-6 sm:px-10 lg:px-16 xl:px-20 py-20 sm:py-24">
          <div className="mb-12 flex flex-col md:flex-row md:items-end md:justify-between gap-6">
            <div>
              <div className="kicker mb-3">// pricing</div>
              <h2 className="text-3xl sm:text-5xl font-bold tracking-tight text-[var(--text)]">
                Simple. One-time payments.
              </h2>
            </div>
            <Link href="/pricing" className="btn btn-ghost btn-sm self-start md:self-auto">
              Compare all plans &amp; annual pricing →
            </Link>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6 sm:gap-8 w-full">
            <div className="feature-card feature-card-lift p-8 flex flex-col justify-between">
              <div>
                <div className="kicker mb-2">free</div>
                <div className="text-4xl font-bold text-[var(--text)]">₹0</div>
                <div className="text-xs text-[var(--text-3)] mb-6">forever · no card required</div>
                <div className="border-t border-[var(--line)] pt-5 space-y-3 text-sm text-[var(--text-2)]">
                  {[
                    'Up to 5 load balancers',
                    '1 API Gateway (5 routes)',
                    'All 7 routing strategies',
                    'Health checks (up to 2 LBs)',
                    'Immutable session history & rollback',
                  ].map((f) => (
                    <div key={f} className="flex items-center gap-2.5">
                      <span className="text-[var(--green)]">✓</span>
                      <span>{f}</span>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            <div className="feature-card feature-card-lift p-8 border-2 border-[var(--accent)]/50 shadow-md flex flex-col justify-between">
              <div>
                <div className="flex items-center justify-between mb-2">
                  <span className="kicker text-[var(--accent)]">student&apos;s support</span>
                  <span className="font-mono text-[10px] px-2 py-0.5 rounded-full bg-[var(--accent)]/10 text-[var(--accent)]">14-DAY FREE TRIAL</span>
                </div>
                <div className="text-4xl font-bold text-[var(--text)]">
                  ₹49<span className="text-base font-normal text-[var(--text-3)]">/mo</span>
                </div>
                <div className="text-xs text-[var(--text-3)] mb-6">30 days · or ₹470/yr (save 20%)</div>
                <div className="border-t border-[var(--line)] pt-5 space-y-3 text-sm text-[var(--text-2)]">
                  {[
                    'Up to 10 load balancers',
                    'Up to 3 API Gateways (20 routes each)',
                    'JWT Auth, RBAC & Edge Caching',
                    'Identity rate limiting (X-API-Key / JWT)',
                    'Analytics, script download & placement',
                  ].map((f) => (
                    <div key={f} className="flex items-center gap-2.5">
                      <span className="text-[var(--accent)] font-bold">✓</span>
                      <span>{f}</span>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            <div className="feature-card feature-card-lift p-8 border-2 border-[var(--accent)] shadow-xl flex flex-col justify-between">
              <div>
                <div className="kicker mb-2 text-[var(--accent)]">pro</div>
                <div className="text-4xl font-bold text-[var(--text)]">
                  ₹299<span className="text-base font-normal text-[var(--text-3)]">/mo</span>
                </div>
                <div className="text-xs text-[var(--text-3)] mb-6">30 days · or ₹2,870/yr (save 20%)</div>
                <div className="border-t border-[var(--line)] pt-5 space-y-3 text-sm text-[var(--text-2)]">
                  {[
                    'Unlimited load balancers & gateways',
                    'Unlimited health checks & routes',
                    'Autonomous Edge Ai (35 tools)',
                    'Canary, Traffic Shadowing & BFF Fan-Out',
                    'Header injection & full analytics',
                  ].map((f) => (
                    <div key={f} className="flex items-center gap-2.5">
                      <span className="text-[var(--accent)] font-bold">✓</span>
                      <span>{f}</span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* FAQ Section */}
        <section className="w-full border-t border-[var(--line)] px-6 sm:px-10 lg:px-16 xl:px-20 py-20 sm:py-24">
          <div className="mb-12 flex flex-col md:flex-row md:items-end md:justify-between gap-4">
            <div>
              <div className="kicker mb-3">// faq</div>
              <h2 className="text-3xl sm:text-5xl font-bold tracking-tight text-[var(--text)]">
                Frequently asked questions
              </h2>
            </div>
            <Link href="/faq" className="btn btn-ghost btn-sm self-start md:self-auto">
              All FAQs →
            </Link>
          </div>

          <div className="space-y-4 w-full">
            {FAQS.map((faq, i) => (
              <details key={i} className="feature-card p-6 group cursor-pointer transition-all w-full">
                <summary className="text-base sm:text-lg font-semibold list-none flex justify-between items-center gap-4 text-[var(--text)]">
                  <span>{faq.question}</span>
                  <Icons.ChevronDown size={18} className="shrink-0 text-[var(--text-3)] transition-transform group-open:rotate-180" />
                </summary>
                <div className="mt-4 pt-4 border-t border-[var(--line)] text-sm text-[var(--text-2)] leading-relaxed">
                  {faq.answer}
                </div>
              </details>
            ))}
          </div>
        </section>

        {/* Final CTA */}
        <section className="w-full border-t border-[var(--line)] px-6 sm:px-10 lg:px-16 xl:px-20 py-20 sm:py-28 text-center bg-[var(--surface,var(--bg-1))]/30">
          <h2 className="text-3xl sm:text-5xl lg:text-6xl font-bold tracking-tight text-[var(--text)]">
            Start free. No credit card required.
          </h2>
          <p className="mt-5 mb-10 text-base sm:text-lg text-[var(--text-2)] max-w-xl mx-auto leading-relaxed">
            Deploy your first edge load balancer or API gateway in 60 seconds across 330+ Cloudflare PoPs.
          </p>
          <CTAButton />
        </section>
      </main>

      <Footer />
    </div>
  );
}
