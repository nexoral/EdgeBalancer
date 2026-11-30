'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { useAuth } from '@/contexts/AuthContext';
import { Sidebar, Topbar } from '@/components/dashboard/Sidebar';
import { Icons } from '@/components/shared/Icons';

const MCP_ENDPOINT = 'https://apiedge.nexoral.in/mcp';
const TEST_PROMPT = 'List my Cloudflare zones and load balancers';

interface McpClientConfig {
  id: string;
  name: string;
  target: string;
  format: string;
  snippet: string;
}

const MCP_CLIENTS: McpClientConfig[] = [
  {
    id: 'claude-code',
    name: 'Claude Code',
    target: 'CLI',
    format: 'Shell',
    snippet: `claude mcp add edgebalancer --transport http ${MCP_ENDPOINT}`,
  },
  {
    id: 'codex',
    name: 'Codex',
    target: 'CLI or ~/.codex/config.toml',
    format: 'Shell / TOML',
    snippet: `codex mcp add edgebalancer --url ${MCP_ENDPOINT}\ncodex mcp login edgebalancer\n\n# Or in ~/.codex/config.toml:\n[mcp_servers.edgebalancer]\nurl = "${MCP_ENDPOINT}"\ntransport = "http"`,
  },
  {
    id: 'opencode',
    name: 'OpenCode',
    target: 'opencode.json',
    format: 'JSON',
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
    snippet: JSON.stringify(
      { mcpServers: { edgebalancer: { url: MCP_ENDPOINT } } },
      null,
      2,
    ),
  },
];

const OAUTH_ENDPOINTS = [
  { label: 'Protected Resource Metadata', path: '/.well-known/oauth-protected-resource' },
  { label: 'Authorization Server Metadata', path: '/.well-known/oauth-authorization-server' },
  { label: 'Dynamic Client Registration', path: '/mcp/auth/register' },
  { label: 'Authorization Endpoint (PKCE)', path: '/mcp/auth/authorize' },
  { label: 'Token Exchange Endpoint', path: '/mcp/auth/token' },
];

const FEATURE_ACCESS = [
  {
    feature: 'Traffic Balancers',
    access: 'Read, create, update, pause, resume, delete',
    tools: [
      'list_load_balancers',
      'get_load_balancer',
      'create_load_balancer',
      'update_load_balancer',
      'delete_load_balancer',
      'pause_load_balancer',
      'resume_load_balancer',
    ],
  },
  {
    feature: 'Edge Gateways',
    access: 'Read, create, update, pause, resume, delete',
    tools: [
      'list_gateways',
      'get_gateway',
      'create_gateway',
      'update_gateway',
      'delete_gateway',
      'pause_gateway',
      'resume_gateway',
    ],
  },
  {
    feature: 'Cloudflare Zones',
    access: 'Read connected domains & zones',
    tools: ['list_zones'],
  },
];

export default function McpSettingsPage() {
  const router = useRouter();
  const { user, loading: authLoading, logout } = useAuth();
  const [selectedClient, setSelectedClient] = useState<string>('claude-code');
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [showDiscovery, setShowDiscovery] = useState(false);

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

  return (
    <div style={{ display: 'flex', minHeight: '100vh', background: 'var(--bg)', flexDirection: 'column' }}>
      <div className="app-shell">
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

        <main style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', overflow: 'hidden' }}>
          <Topbar
            crumbs={['Control Plane', 'MCP Access']}
            title="MCP Access"
            subtitle="Connect AI coding assistants to your EdgeBalancer account via Streamable HTTP & OAuth 2.0"
          />

          <div style={{
            padding: 'clamp(16px, 3.5vw, 32px)',
            overflowY: 'auto',
            flex: 1,
            display: 'flex',
            flexDirection: 'column',
            gap: 'clamp(18px, 3vw, 24px)',
          }}>
            {/* Status & Connection Summary Strip */}
            <div style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 200px), 1fr))',
              gap: 12,
            }}>
              <div className="feature-card" style={{ padding: '14px 16px' }}>
                <div className="kicker" style={{ fontSize: 10, marginBottom: 6 }}>ACCOUNT READINESS</div>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
                  <span style={{
                    display: 'inline-flex', alignItems: 'center', gap: 6,
                    fontSize: 13, fontWeight: 600,
                    color: cfReady ? 'var(--green)' : 'var(--orange)',
                  }}>
                    <span style={{ width: 7, height: 7, borderRadius: '50%', background: cfReady ? 'var(--green)' : 'var(--orange)' }} />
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
                <div className="kicker" style={{ fontSize: 10, marginBottom: 6 }}>AUTHENTICATION</div>
                <div className="mono" style={{ fontSize: 13, fontWeight: 600, color: 'var(--text)' }}>
                  OAuth 2.0 + PKCE
                </div>
              </div>

              <div className="feature-card" style={{ padding: '14px 16px' }}>
                <div className="kicker" style={{ fontSize: 10, marginBottom: 6 }}>SCOPES</div>
                <div className="mono" style={{ fontSize: 13, fontWeight: 600, color: 'var(--text)' }}>
                  mcp:read · mcp:write
                </div>
              </div>
            </div>

            {/* Endpoint & OAuth Discovery Card */}
            <div className="feature-card" style={{ padding: 'clamp(16px, 2.5vw, 22px)' }}>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12, flexWrap: 'wrap' }}>
                <div>
                  <div className="kicker" style={{ fontSize: 10, marginBottom: 6 }}>STREAMABLE HTTP ENDPOINT</div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                    <span style={{ width: 7, height: 7, borderRadius: '50%', background: 'var(--green)' }} />
                    <code className="mono" style={{ fontSize: 13.5, color: 'var(--text)' }}>{MCP_ENDPOINT}</code>
                  </div>
                  <div style={{ fontSize: 12, color: 'var(--text-3)', marginTop: 6 }}>
                    Supports Dynamic Client Registration — your client discovers OAuth endpoints automatically and opens a sign-in prompt on first connect.
                  </div>
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                  <button
                    className="btn btn-ghost btn-sm"
                    onClick={() => setShowDiscovery((prev) => !prev)}
                  >
                    {showDiscovery ? 'Hide OAuth URLs' : 'OAuth URLs'}
                  </button>
                  <button
                    className="btn btn-ghost btn-sm"
                    onClick={() => copyText('endpoint', MCP_ENDPOINT)}
                    style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}
                  >
                    {copiedId === 'endpoint' ? <Icons.Check size={13} style={{ color: 'var(--green)' }} /> : <Icons.Copy size={13} />}
                    <span>{copiedId === 'endpoint' ? 'Copied' : 'Copy URL'}</span>
                  </button>
                </div>
              </div>

              {showDiscovery && (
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
                          padding: '8px 10px',
                          borderRadius: 'var(--radius)',
                          border: '1px solid var(--line)',
                          background: 'var(--bg-2)',
                        }}
                      >
                        <div style={{ minWidth: 0 }}>
                          <div style={{ fontSize: 11, color: 'var(--text-3)' }}>{ep.label}</div>
                          <code className="mono" style={{ fontSize: 11.5, color: 'var(--text-2)', wordBreak: 'break-all' }}>{ep.path}</code>
                        </div>
                        <button
                          className="btn btn-ghost btn-sm"
                          onClick={() => copyText(ep.path, fullUrl)}
                          style={{ padding: '3px 7px', flexShrink: 0 }}
                          title={`Copy ${fullUrl}`}
                        >
                          {copiedId === ep.path ? <Icons.Check size={12} style={{ color: 'var(--green)' }} /> : <Icons.Copy size={12} />}
                        </button>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Client Setup */}
            <div className="feature-card" style={{ padding: 'clamp(16px, 2.5vw, 22px)' }}>
              <div className="kicker" style={{ fontSize: 10, marginBottom: 10 }}>CLIENT CONFIGURATION</div>

              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginBottom: 14 }}>
                {MCP_CLIENTS.map((client) => {
                  const active = client.id === activeClient.id;
                  return (
                    <button
                      key={client.id}
                      onClick={() => setSelectedClient(client.id)}
                      className="btn btn-sm"
                      style={{
                        background: active ? 'var(--accent)' : 'var(--bg-2)',
                        color: active ? '#fff' : 'var(--text-2)',
                        border: `1px solid ${active ? 'var(--accent)' : 'var(--line)'}`,
                      }}
                    >
                      {client.name}
                    </button>
                  );
                })}
              </div>

              <div style={{
                borderRadius: 'var(--radius)',
                border: '1px solid var(--line)',
                background: 'var(--bg-2)',
                overflow: 'hidden',
              }}>
                <div style={{
                  display: 'flex', alignItems: 'center', justifyContent: 'space-between',
                  padding: '8px 12px', borderBottom: '1px solid var(--line)',
                  gap: 8,
                }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8, minWidth: 0 }}>
                    <span className="mono" style={{ fontSize: 11, fontWeight: 600, color: 'var(--text-2)' }}>
                      {activeClient.format}
                    </span>
                    <span className="mono" style={{ fontSize: 11, color: 'var(--text-3)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                      {activeClient.target}
                    </span>
                  </div>
                  <button
                    className="btn btn-ghost btn-sm"
                    onClick={() => copyText(activeClient.id, activeClient.snippet)}
                    style={{ display: 'inline-flex', alignItems: 'center', gap: 5, padding: '3px 8px' }}
                  >
                    {copiedId === activeClient.id ? <Icons.Check size={12} style={{ color: 'var(--green)' }} /> : <Icons.Copy size={12} />}
                    <span>{copiedId === activeClient.id ? 'Copied' : 'Copy'}</span>
                  </button>
                </div>
                <pre className="mono" style={{
                  margin: 0,
                  padding: '12px 14px',
                  fontSize: 12.5,
                  lineHeight: 1.55,
                  color: 'var(--text)',
                  overflowX: 'auto',
                  whiteSpace: 'pre-wrap',
                  wordBreak: 'break-word',
                }}>
                  {activeClient.snippet}
                </pre>
              </div>

              {/* Quick Verify Prompt */}
              <div style={{
                marginTop: 12,
                padding: '10px 12px',
                borderRadius: 'var(--radius)',
                border: '1px solid var(--line)',
                background: 'var(--bg)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: 10,
                flexWrap: 'wrap',
              }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8, minWidth: 0 }}>
                  <span className="kicker" style={{ fontSize: 10, flexShrink: 0 }}>TEST PROMPT</span>
                  <code className="mono" style={{ fontSize: 12, color: 'var(--text-2)' }}>
                    {TEST_PROMPT}
                  </code>
                </div>
                <button
                  className="btn btn-ghost btn-sm"
                  onClick={() => copyText('test-prompt', TEST_PROMPT)}
                  style={{ display: 'inline-flex', alignItems: 'center', gap: 5, padding: '3px 8px' }}
                >
                  {copiedId === 'test-prompt' ? <Icons.Check size={12} style={{ color: 'var(--green)' }} /> : <Icons.Copy size={12} />}
                  <span>{copiedId === 'test-prompt' ? 'Copied' : 'Copy'}</span>
                </button>
              </div>
            </div>

            {/* Accessible Features & Tool Names */}
            <div className="feature-card" style={{ padding: 'clamp(16px, 2.5vw, 22px)' }}>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 14, gap: 8, flexWrap: 'wrap' }}>
                <div className="kicker" style={{ fontSize: 10 }}>ACCESSIBLE FEATURES & TOOLS (15)</div>
                <span style={{ fontSize: 11.5, color: 'var(--text-3)' }}>Scoped to your authenticated account</span>
              </div>

              <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
                {FEATURE_ACCESS.map((group) => (
                  <div
                    key={group.feature}
                    style={{
                      padding: '12px 14px',
                      borderRadius: 'var(--radius)',
                      border: '1px solid var(--line)',
                      background: 'var(--bg-2)',
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, flexWrap: 'wrap', marginBottom: 10 }}>
                      <span style={{ fontSize: 13.5, fontWeight: 600, color: 'var(--text)' }}>{group.feature}</span>
                      <span style={{ fontSize: 11.5, color: 'var(--text-3)' }}>{group.access}</span>
                    </div>
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                      {group.tools.map((tool) => (
                        <code
                          key={tool}
                          className="mono"
                          style={{
                            fontSize: 11.5,
                            padding: '3px 8px',
                            borderRadius: 6,
                            background: 'var(--bg)',
                            border: '1px solid var(--line)',
                            color: 'var(--text-2)',
                          }}
                        >
                          {tool}
                        </code>
                      ))}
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
            </div>
          </div>
        </main>
      </div>
    </div>
  );
}
