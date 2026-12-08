import Link from 'next/link';
import { Nav } from '@/components/landing/Nav';
import { Footer } from '@/components/landing/Footer';
import { CopyButton } from '@/components/shared/CopyButton';
import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Developer Portal — EdgeBalancer',
  description:
    'EdgeBalancer Developer Portal: REST API reference, Firebase + 2FA cookie auth, Idempotency-Key headers, Edge AI SSE API, and OAuth 2.0 + PKCE MCP server.',
  alternates: { canonical: 'https://edge.nexoral.in/developers' },
};

const ENDPOINT_GROUPS = [
  {
    group: 'Load Balancers & Health Checks',
    prefix: '/api/loadbalancers',
    items: [
      { method: 'GET', path: '/api/loadbalancers', desc: 'List deployed load balancers' },
      { method: 'POST', path: '/api/loadbalancers', desc: 'Create & deploy Worker (Idempotency-Key)' },
      { method: 'PUT', path: '/api/loadbalancers/:id', desc: 'Update via Worker Versions + rollback' },
      { method: 'DELETE', path: '/api/loadbalancers/:id', desc: 'Delete Worker & records' },
      { method: 'POST', path: '/api/loadbalancers/:id/pause', desc: 'Pause (keep-domain or release-domain)' },
      { method: 'POST', path: '/api/loadbalancers/:id/resume', desc: 'Resume paused load balancer' },
      { method: 'POST', path: '/api/loadbalancers/:id/health-check/restart', desc: 'Reset origin health state' },
    ],
  },
  {
    group: 'Edge API Gateways',
    prefix: '/api/gateways',
    items: [
      { method: 'GET', path: '/api/gateways', desc: 'List deployed API gateways' },
      { method: 'POST', path: '/api/gateways', desc: 'Create & deploy gateway Worker' },
      { method: 'PUT', path: '/api/gateways/:id', desc: 'Update gateway routes & policies' },
      { method: 'DELETE', path: '/api/gateways/:id', desc: 'Delete gateway Worker' },
      { method: 'POST', path: '/api/gateways/:id/pause', desc: 'Pause gateway' },
      { method: 'POST', path: '/api/gateways/:id/resume', desc: 'Resume gateway' },
    ],
  },
  {
    group: 'Edge AI, Sessions & Public Telemetry',
    prefix: '/api/ai · /api/sessions · /api/stats',
    items: [
      { method: 'POST', path: '/api/ai/generate', desc: 'Autonomous Edge AI agent (SSE stream, Pro)' },
      { method: 'GET', path: '/api/ai/runs', desc: 'List AI execution runs & traces' },
      { method: 'GET', path: '/api/sessions', desc: 'Immutable deployment history snapshots' },
      { method: 'GET', path: '/api/cloudflare/zones', desc: 'List connected Cloudflare zones' },
      { method: 'GET', path: '/api/stats/public', desc: 'Public aggregate platform counts' },
      { method: 'GET', path: '/health', desc: 'API health check' },
    ],
  },
  {
    group: 'Authentication & 2FA',
    prefix: '/api/auth',
    items: [
      { method: 'POST', path: '/api/auth/google', desc: 'Exchange Firebase ID token (Google/GitHub) for JWT cookie' },
      { method: 'GET', path: '/api/auth/me', desc: 'Fetch authenticated user & plan state' },
      { method: 'POST', path: '/api/auth/logout', desc: 'Clear session cookie' },
      { method: 'POST', path: '/api/auth/2fa/verify', desc: 'Complete TOTP 2FA challenge (90s single-use lock)' },
      { method: 'POST', path: '/api/auth/2fa/passkey/auth/options', desc: 'Get WebAuthn passkey challenge' },
      { method: 'POST', path: '/api/auth/2fa/passkey/auth/verify', desc: 'Verify WebAuthn passkey assertion' },
    ],
  },
];

const MCP_READ_TOOLS = [
  'list_load_balancers',
  'get_load_balancer',
  'get_origin_ip',
  'list_gateways',
  'get_gateway',
  'get_analytics',
  'get_health_status',
  'probe_origin_url',
  'check_cloudflare_status',
  'get_user_details',
  'get_current_plan',
  'list_sessions',
  'get_session_script',
  'diff_sessions',
  'list_payments',
  'list_zones',
  'list_dns_records',
  'validate_hostname',
  'search_knowledge_base',
];

const MCP_WRITE_TOOLS = [
  'create_load_balancer',
  'update_load_balancer',
  'delete_load_balancer',
  'pause_load_balancer',
  'resume_load_balancer',
  'restart_origin_health',
  'rollback_to_session',
  'create_gateway',
  'update_gateway',
  'delete_gateway',
  'pause_gateway',
  'resume_gateway',
];

const MCP_CLIENTS = [
  { name: 'Claude Code', code: 'claude mcp add edgebalancer --transport http https://apiedge.nexoral.in/mcp' },
  { name: 'Codex', code: 'codex mcp add edgebalancer --url https://apiedge.nexoral.in/mcp\ncodex mcp login edgebalancer' },
  { name: 'Kiro CLI', code: 'kiro-cli mcp add --name edgebalancer --url https://apiedge.nexoral.in/mcp' },
  { name: 'Cursor', code: '{\n  "mcpServers": {\n    "edgebalancer": { "url": "https://apiedge.nexoral.in/mcp" }\n  }\n}' },
  { name: 'OpenCode', code: '{\n  "mcp": {\n    "edgebalancer": { "type": "http", "url": "https://apiedge.nexoral.in/mcp" }\n  }\n}' },
  { name: 'Antigravity (AGY)', code: '{\n  "mcpServers": {\n    "edgebalancer": { "serverUrl": "https://apiedge.nexoral.in/mcp" }\n  }\n}' },
  { name: 'Cline', code: '{\n  "mcpServers": {\n    "edgebalancer": { "type": "streamableHttp", "url": "https://apiedge.nexoral.in/mcp" }\n  }\n}' },
];

function MethodBadge({ method }: { method: string }) {
  const color =
    method === 'GET'
      ? 'text-[var(--green)] bg-[var(--green)]/10 border-[var(--green)]/30'
      : method === 'POST'
        ? 'text-[var(--accent)] bg-[var(--accent)]/10 border-[var(--accent)]/30'
        : method === 'PUT'
          ? 'text-blue-400 bg-blue-500/10 border-blue-500/30'
          : 'text-[var(--red)] bg-[var(--red)]/10 border-[var(--red)]/30';

  return (
    <span className={`font-mono text-[10px] font-bold px-2 py-0.5 rounded border ${color}`}>
      {method}
    </span>
  );
}

export default function DevelopersPage() {
  return (
    <div className="min-h-screen bg-[var(--bg)] text-[var(--text)]">
      <Nav />

      <main className="w-full">
        {/* Header */}
        <section className="px-6 sm:px-10 lg:px-16 xl:px-20 py-14 sm:py-20">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full border border-[var(--line)] bg-[var(--bg-2)] font-mono text-[11px] text-[var(--text-2)] mb-5">
            <span>REST API · SSE · Streamable HTTP MCP</span>
          </div>
          <h1 className="text-3xl sm:text-5xl lg:text-6xl font-bold tracking-tight leading-[1.05]">
            Developer Portal
          </h1>
          <p className="mt-5 text-base sm:text-lg text-[var(--text-2)] max-w-3xl leading-relaxed">
            Every dashboard action maps 1:1 to a Fastify REST endpoint, an Edge Ai tool, or an MCP tool.
            Authenticate with Firebase OAuth + httpOnly cookies or OAuth 2.0 + PKCE for MCP clients.
          </p>

          <div className="mt-8 flex flex-wrap gap-3">
            <a href="/openapi.json" className="btn btn-primary btn-sm">OpenAPI 3.1 Spec (JSON)</a>
            <a href="/llms.txt" className="btn btn-ghost btn-sm">llms.txt</a>
            <a href="/llms-full.txt" className="btn btn-ghost btn-sm">llms-full.txt</a>
            <a href="#mcp" className="btn btn-ghost btn-sm">MCP Server (31 tools) ↓</a>
          </div>
        </section>

        {/* Base URLs & Auth Overview */}
        <section className="border-t border-[var(--line)] px-6 sm:px-10 lg:px-16 xl:px-20 py-14">
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            <div className="feature-card p-6">
              <div className="font-mono text-xs uppercase tracking-wider text-[var(--accent)] font-bold mb-2">01 · Base URLs</div>
              <div className="space-y-3 text-sm mt-3">
                <div>
                  <div className="text-xs text-[var(--text-3)] font-mono">Control Plane UI</div>
                  <code className="font-mono text-xs text-[var(--text)]">https://edge.nexoral.in</code>
                </div>
                <div>
                  <div className="text-xs text-[var(--text-3)] font-mono">REST API</div>
                  <code className="font-mono text-xs text-[var(--text)]">https://apiedge.nexoral.in/api</code>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <div className="text-xs text-[var(--text-3)] font-mono">MCP (Streamable HTTP)</div>
                    <code className="font-mono text-xs text-[var(--green)]">https://apiedge.nexoral.in/mcp</code>
                  </div>
                  <CopyButton text="https://apiedge.nexoral.in/mcp" />
                </div>
              </div>
            </div>

            <div className="feature-card p-6">
              <div className="font-mono text-xs uppercase tracking-wider text-[var(--accent)] font-bold mb-2">02 · Authentication &amp; 2FA</div>
              <p className="text-sm text-[var(--text-2)] leading-relaxed mt-3">
                Sign in via Firebase OAuth (<strong>Google or GitHub</strong>) and exchange the ID token at{' '}
                <code className="font-mono text-xs px-1 py-0.5 rounded bg-[var(--bg-2)]">POST /api/auth/google</code> for a 24h httpOnly{' '}
                <code className="font-mono text-xs">SameSite=Strict</code> JWT cookie.
              </p>
              <p className="text-xs text-[var(--text-3)] leading-relaxed mt-2">
                When 2FA is active, login returns <code className="font-mono">twoFactorRequired: true</code> with a 5-min{' '}
                <code className="font-mono">eb_2fa</code> challenge token; complete via TOTP or WebAuthn Passkey.
              </p>
            </div>

            <div className="feature-card p-6">
              <div className="font-mono text-xs uppercase tracking-wider text-[var(--accent)] font-bold mb-2">03 · Contract &amp; Safety</div>
              <ul className="text-sm text-[var(--text-2)] space-y-2 mt-3">
                <li>
                  • Standard envelope: <code className="font-mono text-xs">{`{ success, data, message }`}</code>
                </li>
                <li>
                  • Send <code className="font-mono text-xs">Idempotency-Key</code> on <code className="font-mono text-xs">POST</code> /{' '}
                  <code className="font-mono text-xs">PUT</code> mutations
                </li>
                <li>
                  • Rate headers: <code className="font-mono text-xs">X-RateLimit-Limit</code>,{' '}
                  <code className="font-mono text-xs">Remaining</code>, <code className="font-mono text-xs">Reset</code>
                </li>
              </ul>
            </div>
          </div>
        </section>

        {/* REST Endpoints Reference */}
        <section className="border-t border-[var(--line)] px-6 sm:px-10 lg:px-16 xl:px-20 py-16">
          <div className="mb-10">
            <div className="kicker mb-2">// rest api</div>
            <h2 className="text-2xl sm:text-4xl font-bold tracking-tight">Endpoints overview</h2>
            <p className="mt-2 text-sm text-[var(--text-2)]">
              Default rate limit: 100 req/min per IP (60/min on relaxed auth routes, 5 req/15min on strict auth/mutating checks, 30 req/15min on Edge AI).
            </p>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {ENDPOINT_GROUPS.map((group) => (
              <div key={group.group} className="feature-card p-6">
                <div className="flex items-center justify-between gap-2 mb-4 pb-3 border-b border-[var(--line)]">
                  <h3 className="text-base font-semibold text-[var(--text)]">{group.group}</h3>
                  <code className="font-mono text-[11px] text-[var(--text-3)]">{group.prefix}</code>
                </div>
                <div className="space-y-3">
                  {group.items.map((ep) => (
                    <div key={`${ep.method}-${ep.path}`} className="flex items-start justify-between gap-3 text-xs">
                      <div className="flex items-center gap-2.5 min-w-0">
                        <MethodBadge method={ep.method} />
                        <code className="font-mono text-[var(--text)] truncate">{ep.path}</code>
                      </div>
                      <span className="text-[var(--text-3)] text-right shrink-0 max-w-[45%]">{ep.desc}</span>
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* Edge AI SSE Example */}
        <section className="border-t border-[var(--line)] px-6 sm:px-10 lg:px-16 xl:px-20 py-16 bg-[var(--surface,var(--bg-1))]/30">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 items-start">
            <div>
              <div className="kicker mb-2">// edge ai studio api</div>
              <h2 className="text-2xl sm:text-3xl font-bold tracking-tight mb-4">Natural-language orchestration over SSE</h2>
              <p className="text-sm sm:text-base text-[var(--text-2)] leading-relaxed mb-4">
                <code className="font-mono text-xs px-1.5 py-0.5 rounded bg-[var(--bg-2)]">POST /api/ai/generate</code> streams real-time Server-Sent Events
                as the agent discovers tools, acquires Redis create locks, deploys Workers, or falls back to read-only Root Cause Analysis on failure.
              </p>
              <div className="flex flex-wrap gap-2 text-xs font-mono text-[var(--text-3)]">
                <span className="px-2.5 py-1 rounded bg-[var(--bg-2)] border border-[var(--line)]">30 Tools</span>
                <span className="px-2.5 py-1 rounded bg-[var(--bg-2)] border border-[var(--line)]">Pro Plan</span>
                <span className="px-2.5 py-1 rounded bg-[var(--bg-2)] border border-[var(--line)]">30 req / 15 min</span>
              </div>
            </div>

            <div className="feature-card p-5 overflow-x-auto">
              <div className="flex items-center justify-between gap-2 mb-3">
                <span className="font-mono text-[11px] uppercase tracking-wider text-[var(--text-3)]">Example Request</span>
                <CopyButton
                  text={`curl -N -X POST https://apiedge.nexoral.in/api/ai/generate \\\n  -H "Content-Type: application/json" \\\n  -b "token=YOUR_JWT_COOKIE" \\\n  -d '{"prompt": "Create a round-robin load balancer for api.example.com with https://a.example.com and https://b.example.com"}'`}
                />
              </div>
              <pre className="font-mono text-xs text-[var(--text-2)] leading-relaxed whitespace-pre">{`curl -N -X POST https://apiedge.nexoral.in/api/ai/generate \\
  -H "Content-Type: application/json" \\
  -b "token=YOUR_JWT_COOKIE" \\
  -d '{
    "prompt": "Create a round-robin load balancer for api.example.com with https://a.example.com and https://b.example.com"
  }'`}</pre>
            </div>
          </div>
        </section>

        {/* MCP Server */}
        <section id="mcp" className="border-t border-[var(--line)] px-6 sm:px-10 lg:px-16 xl:px-20 py-16 scroll-mt-20">
          <div className="mb-10">
            <div className="kicker mb-2">// model context protocol</div>
            <h2 className="text-2xl sm:text-4xl font-bold tracking-tight">MCP Server (31 Tools)</h2>
            <p className="mt-3 text-sm sm:text-base text-[var(--text-2)] max-w-3xl leading-relaxed">
              Connect AI coding assistants to <code className="font-mono text-xs px-1.5 py-0.5 rounded bg-[var(--bg-2)] text-[var(--green)]">https://apiedge.nexoral.in/mcp</code>.
              Secured with OAuth 2.0 + PKCE and Dynamic Client Registration.
            </p>
          </div>

          {/* OAuth Discovery Strip */}
          <div className="feature-card p-6 mb-8">
            <div className="font-mono text-xs uppercase tracking-wider text-[var(--accent)] font-bold mb-4">
              OAuth 2.0 + PKCE Discovery Endpoints
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 text-xs font-mono">
              {[
                { label: 'Protected Resource', val: 'GET /.well-known/oauth-protected-resource' },
                { label: 'Auth Server', val: 'GET /.well-known/oauth-authorization-server' },
                { label: 'Dynamic Registration', val: 'POST /mcp/auth/register' },
                { label: 'Authorize', val: 'GET /mcp/auth/authorize' },
                { label: 'Token Exchange', val: 'POST /mcp/auth/token' },
              ].map((item) => (
                <div key={item.label} className="p-3 rounded-xl bg-[var(--bg-2)] border border-[var(--line)]">
                  <div className="text-[10px] text-[var(--text-3)] uppercase mb-1">{item.label}</div>
                  <div className="text-[var(--text)] break-all">{item.val}</div>
                </div>
              ))}
            </div>
          </div>

          {/* 31 Tools Breakdown */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-10">
            <div className="feature-card p-6">
              <div className="flex items-center justify-between mb-4">
                <h3 className="text-sm font-mono font-bold uppercase tracking-wider text-[var(--green)]">mcp:read ({MCP_READ_TOOLS.length} Tools)</h3>
                <span className="font-mono text-[11px] text-[var(--text-3)]">Read-only inspection</span>
              </div>
              <div className="flex flex-wrap gap-2">
                {MCP_READ_TOOLS.map((t) => (
                  <span key={t} className="px-2.5 py-1 rounded-md bg-[var(--bg-2)] border border-[var(--line)] font-mono text-xs text-[var(--text-2)]">
                    <span className="text-[var(--green)] mr-1.5">●</span>
                    {t}
                  </span>
                ))}
              </div>
            </div>

            <div className="feature-card p-6">
              <div className="flex items-center justify-between mb-4">
                <h3 className="text-sm font-mono font-bold uppercase tracking-wider text-[var(--accent)]">mcp:write ({MCP_WRITE_TOOLS.length} Tools)</h3>
                <span className="font-mono text-[11px] text-[var(--text-3)]">Redis-locked mutations</span>
              </div>
              <div className="flex flex-wrap gap-2">
                {MCP_WRITE_TOOLS.map((t) => (
                  <span key={t} className="px-2.5 py-1 rounded-md bg-[var(--bg-2)] border border-[var(--line)] font-mono text-xs text-[var(--text-2)]">
                    <span className="text-[var(--accent)] mr-1.5">●</span>
                    {t}
                  </span>
                ))}
              </div>
            </div>
          </div>

          {/* 7 Supported Clients */}
          <h3 className="text-lg font-semibold mb-4">Supported MCP Clients (7)</h3>
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
            {MCP_CLIENTS.map((client) => (
              <div key={client.name} className="feature-card p-4">
                <div className="flex items-center justify-between gap-2 mb-2">
                  <span className="font-mono text-[11px] font-bold uppercase tracking-wider text-[var(--text-3)]">
                    {client.name}
                  </span>
                  <CopyButton text={client.code} />
                </div>
                <pre className="font-mono text-xs text-[var(--accent)] whitespace-pre-wrap break-all leading-relaxed">
                  {client.code}
                </pre>
              </div>
            ))}
          </div>
        </section>

        {/* Machine-Readable & Related Links */}
        <section className="border-t border-[var(--line)] px-6 sm:px-10 lg:px-16 xl:px-20 py-14 bg-[var(--surface,var(--bg-1))]/30">
          <h2 className="text-xl font-bold mb-6">Specifications &amp; Documentation</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 text-sm">
            {[
              { href: '/openapi.json', title: 'OpenAPI 3.1 Spec', desc: 'Complete JSON schema for REST endpoints' },
              { href: '/llms.txt', title: 'llms.txt', desc: 'Concise agent-readable platform index' },
              { href: '/llms-full.txt', title: 'llms-full.txt', desc: 'Full agent technical reference' },
              { href: '/security', title: 'Security Architecture', desc: 'AES-256-GCM, 2FA & cookie hardening' },
            ].map((item) => (
              <a key={item.href} href={item.href} className="feature-card feature-card-lift p-5 block">
                <div className="font-semibold text-[var(--accent)]">{item.title} →</div>
                <div className="text-xs text-[var(--text-3)] mt-1.5">{item.desc}</div>
              </a>
            ))}
          </div>
        </section>
      </main>

      <Footer />
    </div>
  );
}
