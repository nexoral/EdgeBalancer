'use client';

import { useEffect, useState } from 'react';
import { AnimatePresence, motion, MotionConfig } from 'framer-motion';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { useAuth } from '@/contexts/AuthContext';
import { Sidebar, Topbar } from '@/components/dashboard/Sidebar';
import { Icons } from '@/components/shared/Icons';

const MCP_ENDPOINT = 'https://apiedge.nexoral.in/mcp';

const TEST_PROMPTS = [
  { label: 'Read', text: 'List my Cloudflare zones and load balancers' },
  { label: 'Deploy', text: 'Create a failover load balancer on my domain with primary and backup origins' },
  { label: 'Control', text: 'Pause my API gateway and keep its custom domain attached' },
];

interface McpClientConfig {
  id: string;
  name: string;
  target: string;
  format: string;
  note: string;
  snippet: string;
}

const MCP_CLIENTS: McpClientConfig[] = [
  {
    id: 'claude-code',
    name: 'Claude Code',
    target: 'CLI',
    format: 'Shell',
    note: 'Run in your terminal, then approve the browser OAuth prompt on first tool call.',
    snippet: `claude mcp add edgebalancer --transport http ${MCP_ENDPOINT}`,
  },
  {
    id: 'codex',
    name: 'Codex',
    target: 'CLI or ~/.codex/config.toml',
    format: 'Shell / TOML',
    note: 'Add the server and run codex mcp login, or paste into ~/.codex/config.toml.',
    snippet: `codex mcp add edgebalancer --url ${MCP_ENDPOINT}\ncodex mcp login edgebalancer\n\n# Or in ~/.codex/config.toml:\n[mcp_servers.edgebalancer]\nurl = "${MCP_ENDPOINT}"\ntransport = "http"`,
  },
  {
    id: 'opencode',
    name: 'OpenCode',
    target: 'opencode.json',
    format: 'JSON',
    note: 'Add to your project or global opencode.json under the mcp key.',
    snippet: JSON.stringify(
      { mcp: { edgebalancer: { type: 'http', url: MCP_ENDPOINT } } },
      null,
      2,
    ),
  },
  {
    id: 'agy',
    name: 'Antigravity (AGY)',
    target: '~/.gemini/antigravity/mcp_config.json',
    format: 'JSON',
    note: 'Paste into your Antigravity MCP config and reload MCP servers.',
    snippet: JSON.stringify(
      { mcpServers: { edgebalancer: { serverUrl: MCP_ENDPOINT } } },
      null,
      2,
    ),
  },
  {
    id: 'cline',
    name: 'Cline',
    target: 'cline_mcp_settings.json',
    format: 'JSON',
    note: 'Open Cline MCP Settings and add under mcpServers with streamableHttp.',
    snippet: JSON.stringify(
      { mcpServers: { edgebalancer: { type: 'streamableHttp', url: MCP_ENDPOINT } } },
      null,
      2,
    ),
  },
  {
    id: 'kiro-cli',
    name: 'Kiro CLI',
    target: 'CLI or ~/.kiro/settings/mcp.json',
    format: 'Shell / JSON',
    note: 'Register via kiro-cli or add to ~/.kiro/settings/mcp.json.',
    snippet: `kiro-cli mcp add edgebalancer --url ${MCP_ENDPOINT}\n\n# Or in ~/.kiro/settings/mcp.json:\n${JSON.stringify(
      { mcpServers: { edgebalancer: { url: MCP_ENDPOINT } } },
      null,
      2,
    )}`,
  },
  {
    id: 'cursor',
    name: 'Cursor',
    target: '.cursor/mcp.json',
    format: 'JSON',
    note: 'Add to .cursor/mcp.json in your workspace or home directory.',
    snippet: JSON.stringify(
      { mcpServers: { edgebalancer: { url: MCP_ENDPOINT } } },
      null,
      2,
    ),
  },
];

const OAUTH_ENDPOINTS = [
  { label: 'Protected Resource Metadata', path: '/.well-known/oauth-protected-resource', detail: 'RFC 9728 resource discovery' },
  { label: 'Authorization Server Metadata', path: '/.well-known/oauth-authorization-server', detail: 'RFC 8414 OAuth capabilities' },
  { label: 'Dynamic Client Registration', path: '/mcp/auth/register', detail: 'Auto-registers your IDE client' },
  { label: 'Authorization Endpoint (PKCE)', path: '/mcp/auth/authorize', detail: 'User consent & PKCE challenge' },
  { label: 'Token Exchange Endpoint', path: '/mcp/auth/token', detail: 'Issues scoped access tokens' },
];

type ToolScope = 'read' | 'write';

interface McpToolMeta {
  name: string;
  scope: ToolScope;
  summary: string;
}

interface McpFeatureGroup {
  feature: string;
  access: string;
  tools: McpToolMeta[];
}

const FEATURE_ACCESS: McpFeatureGroup[] = [
  {
    feature: 'Traffic Balancers',
    access: 'Full lifecycle on Cloudflare Workers',
    tools: [
      { name: 'list_load_balancers', scope: 'read', summary: 'List all deployed load balancers, domains, and status.' },
      { name: 'get_load_balancer', scope: 'read', summary: 'Inspect origins, strategy, health checks, and routing rules.' },
      { name: 'create_load_balancer', scope: 'write', summary: 'Deploy a new Worker load balancer with Redis lock & rollback.' },
      { name: 'update_load_balancer', scope: 'write', summary: 'Update origins, weights, strategy, or domain via Versions API.' },
      { name: 'delete_load_balancer', scope: 'write', summary: 'Detach hostname, delete Worker, and archive session.' },
      { name: 'pause_load_balancer', scope: 'write', summary: 'Swap Worker to maintenance/paused mode safely.' },
      { name: 'resume_load_balancer', scope: 'write', summary: 'Restore active routing for a paused load balancer.' },
      { name: 'get_origin_ip', scope: 'read', summary: 'Look up original raw IP URL for an auto-converted DNS origin.' },
    ],
  },
  {
    feature: 'Edge Gateways',
    access: 'Zero-trust API & traffic policies',
    tools: [
      { name: 'list_gateways', scope: 'read', summary: 'List all configured API gateways and their domains.' },
      { name: 'get_gateway', scope: 'read', summary: 'Inspect JWT/RBAC, rate limits, caching, and transforms.' },
      { name: 'create_gateway', scope: 'write', summary: 'Deploy an API gateway Worker with edge security policies.' },
      { name: 'update_gateway', scope: 'write', summary: 'Update upstream routes, auth, masking, or rate limits.' },
      { name: 'delete_gateway', scope: 'write', summary: 'Tear down gateway Worker and clean up DNS/routes.' },
      { name: 'pause_gateway', scope: 'write', summary: 'Temporarily halt gateway traffic with maintenance response.' },
      { name: 'resume_gateway', scope: 'write', summary: 'Re-enable a paused API gateway.' },
    ],
  },
  {
    feature: 'Diagnostics & Health',
    access: 'Worker analytics & origin probes',
    tools: [
      { name: 'get_analytics', scope: 'read', summary: 'Fetch Worker traffic, request counts, and error metrics (24h/7d).' },
      { name: 'get_health_status', scope: 'read', summary: 'Inspect live origin health-check status for a load balancer.' },
      { name: 'restart_origin_health', scope: 'write', summary: 'Re-enable and immediately probe an origin health check.' },
    ],
  },
  {
    feature: 'Account, Sessions & Billing',
    access: 'Plans, deployment history & Worker scripts',
    tools: [
      { name: 'get_current_plan', scope: 'read', summary: 'Check active subscription plan, expiry date, and quotas.' },
      { name: 'list_sessions', scope: 'read', summary: 'List immutable deployment snapshots and history.' },
      { name: 'get_session_script', scope: 'read', summary: 'Retrieve compiled Cloudflare Worker JS for an active session.' },
      { name: 'list_payments', scope: 'read', summary: 'List payment history records and purchased plans.' },
    ],
  },
  {
    feature: 'Cloudflare Zones, Preflight & Docs',
    access: 'Connected DNS zones, hostname checks & KB',
    tools: [
      { name: 'list_zones', scope: 'read', summary: 'List active Cloudflare zones available for deployment.' },
      { name: 'validate_hostname', scope: 'read', summary: 'Pre-check hostname availability before creating an LB or gateway.' },
      { name: 'search_knowledge_base', scope: 'read', summary: 'Search EdgeBalancer docs (strategies, quotas, SSL, error codes).' },
    ],
  },
];

const TOTAL_TOOLS = FEATURE_ACCESS.reduce((sum, g) => sum + g.tools.length, 0);
const READ_TOOLS_COUNT = FEATURE_ACCESS.reduce((sum, g) => sum + g.tools.filter((t) => t.scope === 'read').length, 0);
const WRITE_TOOLS_COUNT = TOTAL_TOOLS - READ_TOOLS_COUNT;

const QUICK_STEPS = [
  {
    step: '01',
    title: 'Add Endpoint',
    detail: 'Paste the Streamable HTTP URL or CLI command into your AI coding client.',
    Icon: Icons.Link,
  },
  {
    step: '02',
    title: 'Authorize Once',
    detail: 'Your client auto-discovers OAuth 2.0 + PKCE and opens a one-click sign-in.',
    Icon: Icons.Shield,
  },
  {
    step: '03',
    title: 'Operate at Edge',
    detail: `Run any of the ${TOTAL_TOOLS} tools with Redis locks, rollback, and session snapshots.`,
    Icon: Icons.Zap,
  },
];

export default function McpSettingsPage() {
  const router = useRouter();
  const { user, loading: authLoading, logout } = useAuth();
  const [selectedClient, setSelectedClient] = useState<string>('claude-code');
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [showDiscovery, setShowDiscovery] = useState(false);
  const [toolFilter, setToolFilter] = useState<'all' | ToolScope>('all');

  useEffect(() => {
    if (!authLoading && !user) {
      router.push('/login');
    }
  }, [user, authLoading, router]);

  const handleNav = (id: string) => {
    if (id === 'overview') router.push('/overview');
    else if (id === 'balancers') router.push('/loadbalancers');
    else if (id === 'gateways') router.push('/gateways');
    else if (id === 'sessions') router.push('/sessions');
    else if (id === 'ai-runs') router.push('/ai-runs');
    else if (id === 'pro') router.push('/pro');
    else if (id === 'payments') router.push('/payments');
    else if (id === 'settings') router.push('/settings');
  };

  const handleLogout = async () => {
    await logout();
    router.push('/login');
  };

  const copyText = async (id: string, value: string) => {
    try {
      await navigator.clipboard.writeText(value);
      setCopiedId(id);
      setTimeout(() => setCopiedId((prev) => (prev === id ? null : prev)), 1800);
    } catch {
      // Clipboard may be blocked in non-HTTPS contexts.
    }
  };

  if (authLoading || !user) {
    return (
      <div style={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', background: 'var(--bg)' }}>
        <div style={{
          width: 40, height: 40,
          border: '2px solid var(--line)', borderTopColor: 'var(--accent)',
          borderRadius: '50%', animation: 'spin 0.9s linear infinite',
        }} />
      </div>
    );
  }

  const activeClient = MCP_CLIENTS.find((c) => c.id === selectedClient) ?? MCP_CLIENTS[0];
  const cfReady = !!user.hasCloudflareCredentials;
  const planName = user.isPro ? (user.plan === 'pro-annual' ? 'Pro Annual' : 'Pro') : (user.plan || 'Free');

  const filteredGroups = FEATURE_ACCESS.map((group) => ({
    ...group,
    tools: toolFilter === 'all' ? group.tools : group.tools.filter((t) => t.scope === toolFilter),
  })).filter((g) => g.tools.length > 0);

  return (
    <MotionConfig reducedMotion="user">
      <div style={{ display: 'flex', height: '100vh', background: 'var(--bg)', flexDirection: 'column', overflow: 'hidden' }}>
        <div className="app-shell" style={{ height: '100%', minHeight: 0, overflow: 'hidden' }}>
          <Sidebar
            current="mcp"
            onNav={handleNav}
            onLogout={handleLogout}
            userEmail={user.email}
            hasCloudflareCredentials={user.hasCloudflareCredentials}
            cloudflareOAuthConnected={user.cloudflareOAuthConnected}
            isReady={cfReady}
            isPro={user.isPro}
            plan={user.plan}
            planExpiresAt={user.planExpiresAt}
          />

          <main style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', overflow: 'hidden', height: '100%' }}>
            <Topbar
              crumbs={['Control Plane', 'MCP Access']}
              title="MCP Access"
              subtitle="Connect AI coding assistants to your EdgeBalancer account via Streamable HTTP & OAuth 2.0"
            />

            <div className="no-scrollbar" style={{
              padding: 'clamp(16px, 3.5vw, 32px)',
              overflowY: 'auto',
              flex: 1,
              minHeight: 0,
              display: 'flex',
              flexDirection: 'column',
              gap: 'clamp(16px, 2.5vw, 22px)',
            }}>
              {/* Status & Readiness Strip */}
              <motion.div
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.28, ease: [0.16, 1, 0.3, 1] }}
                style={{
                  display: 'grid',
                  gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 200px), 1fr))',
                  gap: 12,
                }}
              >
                <div className="feature-card" style={{ padding: '14px 16px' }}>
                  <div className="kicker" style={{ fontSize: 10, marginBottom: 6 }}>ACCOUNT READINESS</div>
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
                    <span style={{
                      display: 'inline-flex', alignItems: 'center', gap: 6,
                      fontSize: 13, fontWeight: 600,
                      color: cfReady ? 'var(--green)' : 'var(--orange)',
                    }}>
                      <span
                        style={{
                          width: 7,
                          height: 7,
                          borderRadius: '50%',
                          background: cfReady ? 'var(--green)' : 'var(--orange)',
                          boxShadow: cfReady ? '0 0 8px var(--green)' : undefined,
                        }}
                      />
                      {cfReady ? 'Cloudflare Connected' : 'Cloudflare Required'}
                    </span>
                    {!cfReady && (
                      <Link href="/settings" style={{ fontSize: 11.5, color: 'var(--accent)', fontWeight: 500 }}>
                        Connect →
                      </Link>
                    )}
                  </div>
                </div>

                <div className="feature-card" style={{ padding: '14px 16px' }}>
                  <div className="kicker" style={{ fontSize: 10, marginBottom: 6 }}>TRANSPORT</div>
                  <div className="mono" style={{ fontSize: 13, fontWeight: 600, color: 'var(--text)' }}>
                    Streamable HTTP
                  </div>
                </div>

                <div className="feature-card" style={{ padding: '14px 16px' }}>
                  <div className="kicker" style={{ fontSize: 10, marginBottom: 6 }}>AUTH & SCOPES</div>
                  <div className="mono" style={{ fontSize: 12.5, fontWeight: 600, color: 'var(--text)' }}>
                    OAuth 2.0 + PKCE · read/write
                  </div>
                </div>

                <div className="feature-card" style={{ padding: '14px 16px' }}>
                  <div className="kicker" style={{ fontSize: 10, marginBottom: 6 }}>PLAN QUOTA</div>
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
                    <span className="mono" style={{ fontSize: 13, fontWeight: 600, color: 'var(--text)', textTransform: 'capitalize' }}>
                      {planName}
                    </span>
                    <span style={{ fontSize: 11, color: 'var(--text-3)' }}>{TOTAL_TOOLS} tools</span>
                  </div>
                </div>
              </motion.div>

              {/* 3-Step Quick-Start Flow */}
              <motion.div
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.3, delay: 0.04, ease: [0.16, 1, 0.3, 1] }}
                style={{
                  display: 'grid',
                  gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 220px), 1fr))',
                  gap: 12,
                }}
              >
                {QUICK_STEPS.map(({ step, title, detail, Icon }) => (
                  <div
                    key={step}
                    className="feature-card"
                    style={{
                      padding: '14px 16px',
                      display: 'flex',
                      alignItems: 'flex-start',
                      gap: 12,
                      background: 'var(--bg-1)',
                    }}
                  >
                    <div
                      style={{
                        width: 32,
                        height: 32,
                        borderRadius: 9,
                        background: 'var(--accent-dim)',
                        border: '1px solid var(--line)',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        flexShrink: 0,
                      }}
                    >
                      <Icon size={15} style={{ color: 'var(--accent)' }} />
                    </div>
                    <div style={{ minWidth: 0 }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginBottom: 2 }}>
                        <span className="mono" style={{ fontSize: 10, color: 'var(--accent)', fontWeight: 600 }}>{step}</span>
                        <span style={{ fontSize: 13, fontWeight: 600, color: 'var(--text)' }}>{title}</span>
                      </div>
                      <div style={{ fontSize: 12, color: 'var(--text-3)', lineHeight: 1.45 }}>{detail}</div>
                    </div>
                  </div>
                ))}
              </motion.div>

              {/* Endpoint & OAuth Discovery Card */}
              <motion.div
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.3, delay: 0.08, ease: [0.16, 1, 0.3, 1] }}
                className="feature-card"
                style={{ padding: 'clamp(16px, 2.5vw, 22px)' }}
              >
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12, flexWrap: 'wrap' }}>
                  <div style={{ minWidth: 0, flex: '1 1 280px' }}>
                    <div className="kicker" style={{ fontSize: 10, marginBottom: 6 }}>STREAMABLE HTTP ENDPOINT</div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                      <span style={{ width: 7, height: 7, borderRadius: '50%', background: 'var(--green)', boxShadow: '0 0 8px var(--green)' }} />
                      <code className="mono" style={{ fontSize: 13.5, color: 'var(--text)', wordBreak: 'break-all' }}>{MCP_ENDPOINT}</code>
                    </div>
                    <div style={{ fontSize: 12, color: 'var(--text-3)', marginTop: 6 }}>
                      Supports Dynamic Client Registration — your client discovers OAuth endpoints automatically and opens a sign-in prompt on first connect.
                    </div>
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                    <motion.button
                      whileTap={{ scale: 0.96 }}
                      type="button"
                      className="btn btn-ghost btn-sm"
                      onClick={() => setShowDiscovery((prev) => !prev)}
                    >
                      {showDiscovery ? 'Hide OAuth URLs' : 'OAuth URLs'}
                    </motion.button>
                    <motion.button
                      whileTap={{ scale: 0.96 }}
                      type="button"
                      className="btn btn-primary btn-sm"
                      onClick={() => copyText('endpoint', MCP_ENDPOINT)}
                      style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}
                    >
                      {copiedId === 'endpoint' ? <Icons.Check size={13} /> : <Icons.Copy size={13} />}
                      <span>{copiedId === 'endpoint' ? 'Copied' : 'Copy URL'}</span>
                    </motion.button>
                  </div>
                </div>

                <AnimatePresence initial={false}>
                  {showDiscovery && (
                    <motion.div
                      key="oauth-discovery"
                      initial={{ height: 0, opacity: 0 }}
                      animate={{ height: 'auto', opacity: 1 }}
                      exit={{ height: 0, opacity: 0 }}
                      transition={{ duration: 0.24, ease: [0.16, 1, 0.3, 1] }}
                      style={{ overflow: 'hidden' }}
                    >
                      <div style={{
                        marginTop: 14,
                        paddingTop: 14,
                        borderTop: '1px solid var(--line)',
                        display: 'grid',
                        gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 280px), 1fr))',
                        gap: 8,
                      }}>
                        {OAUTH_ENDPOINTS.map((ep) => {
                          const fullUrl = `https://apiedge.nexoral.in${ep.path}`;
                          return (
                            <div
                              key={ep.path}
                              style={{
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'space-between',
                                gap: 8,
                                padding: '9px 11px',
                                borderRadius: 'var(--radius)',
                                border: '1px solid var(--line)',
                                background: 'var(--bg-2)',
                              }}
                            >
                              <div style={{ minWidth: 0 }}>
                                <div style={{ fontSize: 11.5, fontWeight: 500, color: 'var(--text-2)' }}>{ep.label}</div>
                                <code className="mono" style={{ fontSize: 11, color: 'var(--text)', wordBreak: 'break-all' }}>{ep.path}</code>
                                <div style={{ fontSize: 10.5, color: 'var(--text-3)', marginTop: 2 }}>{ep.detail}</div>
                              </div>
                              <motion.button
                                whileTap={{ scale: 0.92 }}
                                type="button"
                                className="btn btn-ghost btn-sm"
                                onClick={() => copyText(ep.path, fullUrl)}
                                style={{ padding: '4px 8px', flexShrink: 0 }}
                                title={`Copy ${fullUrl}`}
                              >
                                {copiedId === ep.path ? <Icons.Check size={12} style={{ color: 'var(--green)' }} /> : <Icons.Copy size={12} />}
                              </motion.button>
                            </div>
                          );
                        })}
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>
              </motion.div>

              {/* Client Configuration Studio */}
              <motion.div
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.3, delay: 0.12, ease: [0.16, 1, 0.3, 1] }}
                className="feature-card"
                style={{ padding: 'clamp(16px, 2.5vw, 22px)' }}
              >
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, flexWrap: 'wrap', marginBottom: 12 }}>
                  <div className="kicker" style={{ fontSize: 10 }}>CLIENT CONFIGURATION</div>
                  <span style={{ fontSize: 11.5, color: 'var(--text-3)' }}>7 supported MCP clients</span>
                </div>

                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginBottom: 14 }}>
                  {MCP_CLIENTS.map((client) => {
                    const active = client.id === activeClient.id;
                    return (
                      <motion.button
                        key={client.id}
                        whileTap={{ scale: 0.97 }}
                        type="button"
                        onClick={() => setSelectedClient(client.id)}
                        className="btn btn-sm"
                        style={{
                          background: active ? 'var(--accent)' : 'var(--bg-2)',
                          color: active ? '#fff' : 'var(--text-2)',
                          border: `1px solid ${active ? 'var(--accent)' : 'var(--line)'}`,
                        }}
                      >
                        {client.name}
                      </motion.button>
                    );
                  })}
                </div>

                <AnimatePresence mode="wait">
                  <motion.div
                    key={activeClient.id}
                    initial={{ opacity: 0, y: 6 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -4 }}
                    transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
                    style={{
                      borderRadius: 'var(--radius-lg)',
                      border: '1px solid var(--line)',
                      background: 'var(--bg-2)',
                      overflow: 'hidden',
                    }}
                  >
                    <div style={{
                      display: 'flex', alignItems: 'center', justifyContent: 'space-between',
                      padding: '9px 12px', borderBottom: '1px solid var(--line)',
                      gap: 8,
                      background: 'var(--bg-1)',
                    }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 8, minWidth: 0 }}>
                        <span className="mono" style={{ fontSize: 11, fontWeight: 600, color: 'var(--accent)' }}>
                          {activeClient.format}
                        </span>
                        <span className="mono" style={{ fontSize: 11, color: 'var(--text-3)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                          {activeClient.target}
                        </span>
                      </div>
                      <motion.button
                        whileTap={{ scale: 0.95 }}
                        type="button"
                        className="btn btn-ghost btn-sm"
                        onClick={() => copyText(activeClient.id, activeClient.snippet)}
                        style={{ display: 'inline-flex', alignItems: 'center', gap: 5, padding: '3px 9px' }}
                      >
                        {copiedId === activeClient.id ? <Icons.Check size={12} style={{ color: 'var(--green)' }} /> : <Icons.Copy size={12} />}
                        <span>{copiedId === activeClient.id ? 'Copied' : 'Copy'}</span>
                      </motion.button>
                    </div>
                    <pre className="mono" style={{
                      margin: 0,
                      padding: '13px 14px',
                      fontSize: 12.5,
                      lineHeight: 1.55,
                      color: 'var(--text)',
                      overflowX: 'auto',
                      whiteSpace: 'pre-wrap',
                      wordBreak: 'break-word',
                    }}>
                      {activeClient.snippet}
                    </pre>
                    <div style={{
                      padding: '8px 14px',
                      borderTop: '1px solid var(--line)',
                      fontSize: 11.5,
                      color: 'var(--text-3)',
                    }}>
                      {activeClient.note}
                    </div>
                  </motion.div>
                </AnimatePresence>

                {/* Quick Verify Prompts */}
                <div style={{ marginTop: 14, display: 'flex', flexDirection: 'column', gap: 8 }}>
                  <div className="kicker" style={{ fontSize: 10 }}>TRY THESE PROMPTS AFTER CONNECTING</div>
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 240px), 1fr))', gap: 8 }}>
                    {TEST_PROMPTS.map((item) => (
                      <div
                        key={item.label}
                        style={{
                          padding: '9px 11px',
                          borderRadius: 'var(--radius)',
                          border: '1px solid var(--line)',
                          background: 'var(--bg)',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'space-between',
                          gap: 8,
                        }}
                      >
                        <div style={{ minWidth: 0 }}>
                          <span className="mono" style={{ fontSize: 10, color: 'var(--accent)', fontWeight: 600 }}>
                            {item.label}
                          </span>
                          <div style={{ fontSize: 12, color: 'var(--text-2)', lineHeight: 1.4, marginTop: 2 }}>
                            {item.text}
                          </div>
                        </div>
                        <motion.button
                          whileTap={{ scale: 0.92 }}
                          type="button"
                          className="btn btn-ghost btn-sm"
                          onClick={() => copyText(`prompt-${item.label}`, item.text)}
                          style={{ padding: '4px 8px', flexShrink: 0 }}
                          title="Copy prompt"
                        >
                          {copiedId === `prompt-${item.label}` ? <Icons.Check size={12} style={{ color: 'var(--green)' }} /> : <Icons.Copy size={12} />}
                        </motion.button>
                      </div>
                    ))}
                  </div>
                </div>
              </motion.div>

              {/* Accessible Features & Tool Explorer */}
              <motion.div
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.3, delay: 0.16, ease: [0.16, 1, 0.3, 1] }}
                className="feature-card"
                style={{ padding: 'clamp(16px, 2.5vw, 22px)' }}
              >
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 14, gap: 10, flexWrap: 'wrap' }}>
                  <div>
                    <div className="kicker" style={{ fontSize: 10 }}>ACCESSIBLE TOOLS ({TOTAL_TOOLS})</div>
                    <div style={{ fontSize: 12, color: 'var(--text-3)', marginTop: 2 }}>
                      Every tool executes under your authenticated account and plan quota
                    </div>
                  </div>

                  {/* Scope Filter */}
                  <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                    {([
                      { id: 'all', label: `All (${TOTAL_TOOLS})` },
                      { id: 'read', label: `mcp:read (${READ_TOOLS_COUNT})` },
                      { id: 'write', label: `mcp:write (${WRITE_TOOLS_COUNT})` },
                    ] as const).map((tab) => {
                      const active = toolFilter === tab.id;
                      return (
                        <button
                          key={tab.id}
                          type="button"
                          onClick={() => setToolFilter(tab.id)}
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
                </div>

                <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
                  {filteredGroups.map((group) => (
                    <div
                      key={group.feature}
                      style={{
                        padding: '12px 14px',
                        borderRadius: 'var(--radius-lg)',
                        border: '1px solid var(--line)',
                        background: 'var(--bg-2)',
                      }}
                    >
                      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, flexWrap: 'wrap', marginBottom: 10 }}>
                        <span style={{ fontSize: 13.5, fontWeight: 600, color: 'var(--text)' }}>{group.feature}</span>
                        <span style={{ fontSize: 11.5, color: 'var(--text-3)' }}>{group.access}</span>
                      </div>

                      <div style={{
                        display: 'grid',
                        gridTemplateColumns: 'repeat(auto-fill, minmax(min(100%, 260px), 1fr))',
                        gap: 8,
                      }}>
                        {group.tools.map((tool) => {
                          const isRead = tool.scope === 'read';
                          return (
                            <div
                              key={tool.name}
                              style={{
                                padding: '9px 11px',
                                borderRadius: 'var(--radius)',
                                background: 'var(--bg)',
                                border: '1px solid var(--line)',
                                display: 'flex',
                                flexDirection: 'column',
                                gap: 4,
                              }}
                            >
                              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 6 }}>
                                <code className="mono" style={{ fontSize: 11.5, fontWeight: 600, color: 'var(--text)' }}>
                                  {tool.name}
                                </code>
                                <span
                                  className="mono"
                                  style={{
                                    fontSize: 9.5,
                                    fontWeight: 600,
                                    padding: '1px 6px',
                                    borderRadius: 999,
                                    background: isRead ? 'var(--green-dim)' : 'rgba(255, 149, 0, 0.12)',
                                    color: isRead ? 'var(--green)' : 'var(--orange)',
                                    flexShrink: 0,
                                  }}
                                >
                                  {tool.scope}
                                </span>
                              </div>
                              <div style={{ fontSize: 11.5, color: 'var(--text-3)', lineHeight: 1.4 }}>
                                {tool.summary}
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  ))}
                </div>

                {/* Guardrails strip */}
                <div style={{
                  marginTop: 14,
                  paddingTop: 14,
                  borderTop: '1px solid var(--line)',
                  display: 'flex',
                  flexWrap: 'wrap',
                  gap: 16,
                  fontSize: 12,
                  color: 'var(--text-3)',
                }}>
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                    <Icons.Shield size={13} style={{ color: 'var(--green)' }} />
                    Per-user OAuth 2.0 isolation
                  </span>
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                    <Icons.Lock size={13} style={{ color: 'var(--accent)' }} />
                    Redis create locks & automatic rollback on failure
                  </span>
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                    <Icons.History size={13} style={{ color: 'var(--text-2)' }} />
                    Every mutation records an immutable deployment snapshot
                  </span>
                </div>
              </motion.div>
            </div>
          </main>
        </div>
      </div>
    </MotionConfig>
  );
}
