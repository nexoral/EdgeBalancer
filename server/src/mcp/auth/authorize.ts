import type { FastifyRequest, FastifyReply } from 'fastify';
import { generateAuthorizationCode } from './token';
import { getRegisteredClient } from './register';
import { verifyToken } from '../../utils/jwt';

function getOrigin(request: FastifyRequest): string {
  const proto = (request.headers['x-forwarded-proto'] as string) || 'https';
  return `${proto}://${request.headers.host}`;
}

function escapeHtml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}

function safeCallbackUrl(rawUri: string): URL | null {
  if (!rawUri) return null;
  try {
    const parsed = new URL(rawUri);
    if (parsed.protocol === 'http:' || parsed.protocol === 'https:') {
      return parsed;
    }
    return null;
  } catch {
    return null;
  }
}

function extractSessionUser(request: FastifyRequest): { authenticated: boolean; email: string | null } {
  const cookieHeader = request.headers.cookie || '';
  const rawCookie = cookieHeader.split(';').find((c) => c.trim().startsWith('token='));
  const token = rawCookie ? rawCookie.split('=').slice(1).join('=').trim() : '';
  if (!token) return { authenticated: false, email: null };

  try {
    const payload = verifyToken(token);
    if (payload.stage) return { authenticated: false, email: null };
    return { authenticated: true, email: payload.email ?? 'Signed-in EdgeBalancer user' };
  } catch {
    return { authenticated: false, email: null };
  }
}

const SHARED_STYLES = `
  :root {
    --bg: #090a0d;
    --surface: #111318;
    --surface-2: #171a21;
    --line: rgba(255, 255, 255, 0.1);
    --text: #f4f4f5;
    --text-2: #a1a1aa;
    --text-3: #71717a;
    --accent: #3b82f6;
    --accent-hover: #2563eb;
    --green: #22c55e;
    --amber: #f59e0b;
  }
  @media (prefers-color-scheme: light) {
    :root {
      --bg: #f8fafc;
      --surface: #ffffff;
      --surface-2: #f1f5f9;
      --line: rgba(15, 23, 42, 0.1);
      --text: #0f172a;
      --text-2: #475569;
      --text-3: #64748b;
      --accent: #2563eb;
      --accent-hover: #1d4ed8;
      --green: #16a34a;
      --amber: #d97706;
    }
  }
  * { margin: 0; padding: 0; box-sizing: border-box; }
  body {
    font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Inter, sans-serif;
    background: var(--bg);
    color: var(--text);
    min-height: 100vh;
    padding: 32px 16px;
    line-height: 1.5;
  }
  .mono { font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace; }
  .shell { max-width: 980px; margin: 0 auto; }
  .topbar {
    display: flex; align-items: center; justify-content: space-between; flex-wrap: wrap; gap: 12px;
    padding-bottom: 20px; margin-bottom: 24px; border-bottom: 1px solid var(--line);
  }
  .brand { display: flex; align-items: center; gap: 10px; text-decoration: none; color: var(--text); font-weight: 700; font-size: 16px; }
  .pill {
    display: inline-flex; align-items: center; gap: 6px;
    padding: 4px 10px; border-radius: 999px; font-size: 11px;
    border: 1px solid var(--line); background: var(--surface-2); color: var(--text-2);
  }
  .pill.green { border-color: rgba(34, 197, 94, 0.35); background: rgba(34, 197, 94, 0.1); color: var(--green); }
  .pill.blue { border-color: rgba(59, 130, 246, 0.35); background: rgba(59, 130, 246, 0.1); color: var(--accent); }
  .grid { display: grid; grid-template-columns: 1.35fr 0.95fr; gap: 20px; align-items: start; }
  @media (max-width: 820px) { .grid { grid-template-columns: 1fr; } }
  .card {
    background: var(--surface); border: 1px solid var(--line);
    border-radius: 16px; padding: 24px;
  }
  .kicker { font-size: 11px; text-transform: uppercase; letter-spacing: 0.08em; color: var(--accent); font-weight: 700; margin-bottom: 8px; }
  h1 { font-size: 26px; font-weight: 700; letter-spacing: -0.025em; margin-bottom: 8px; }
  h2 { font-size: 14px; font-weight: 700; margin-bottom: 12px; }
  .sub { font-size: 14px; color: var(--text-2); }
  .meta-grid { display: grid; grid-template-columns: repeat(2, 1fr); gap: 10px; margin-top: 18px; }
  @media (max-width: 520px) { .meta-grid { grid-template-columns: 1fr; } }
  .meta-box {
    background: var(--surface-2); border: 1px solid var(--line); border-radius: 10px; padding: 10px 12px;
  }
  .meta-label { font-size: 10px; text-transform: uppercase; letter-spacing: 0.06em; color: var(--text-3); margin-bottom: 3px; }
  .meta-val { font-size: 12px; color: var(--text); word-break: break-all; }
  .section-gap { margin-top: 20px; padding-top: 20px; border-top: 1px solid var(--line); }
  .group-list { display: grid; gap: 10px; }
  .group-item {
    background: var(--surface-2); border: 1px solid var(--line); border-radius: 10px; padding: 12px 14px;
  }
  .group-head { display: flex; align-items: center; justify-content: space-between; gap: 8px; margin-bottom: 4px; }
  .group-title { font-size: 13px; font-weight: 600; color: var(--text); }
  .group-count { font-size: 11px; color: var(--accent); }
  .group-desc { font-size: 12px; color: var(--text-2); }
  .guard-list { list-style: none; display: grid; gap: 8px; font-size: 12.5px; color: var(--text-2); }
  .guard-list li { display: flex; gap: 8px; align-items: flex-start; }
  .check { color: var(--green); font-weight: 700; }
  .btn-primary {
    display: block; width: 100%; padding: 12px 16px; border-radius: 10px; border: none;
    background: var(--accent); color: #fff; font-size: 14px; font-weight: 600; cursor: pointer;
    text-align: center; text-decoration: none; transition: background 150ms ease;
  }
  .btn-primary:hover { background: var(--accent-hover); }
  .btn-ghost {
    display: block; width: 100%; padding: 10px 16px; border-radius: 10px;
    border: 1px solid var(--line); background: transparent; color: var(--text-2);
    font-size: 13px; font-weight: 500; cursor: pointer; text-align: center; text-decoration: none;
    margin-top: 10px;
  }
  .btn-ghost:hover { border-color: var(--text-3); color: var(--text); }
  .footer-links {
    margin-top: 16px; padding-top: 14px; border-top: 1px solid var(--line);
    display: flex; justify-content: space-between; flex-wrap: wrap; gap: 8px; font-size: 11px; color: var(--text-3);
  }
  .footer-links a { color: var(--text-2); text-decoration: none; }
  .footer-links a:hover { color: var(--accent); text-decoration: underline; }
`;

const LOGO_SVG = `
  <svg width="24" height="24" viewBox="0 0 24 24" fill="none" aria-hidden="true">
    <polygon points="12,2 21,7 21,17 12,22 3,17 3,7" stroke="#3b82f6" stroke-width="2" fill="rgba(59,130,246,0.12)" />
    <rect x="9.5" y="9.5" width="5" height="5" rx="1" fill="#3b82f6" />
  </svg>
`;

export async function handleAuthorizeGet(request: FastifyRequest, reply: FastifyReply) {
  const url = new URL(request.url, getOrigin(request));
  const clientId = url.searchParams.get('client_id') || '';
  const redirectUri = url.searchParams.get('redirect_uri') || '';
  const state = url.searchParams.get('state') || '';
  const scope = url.searchParams.get('scope') || 'mcp:read mcp:write';
  const codeChallengeMethod = url.searchParams.get('code_challenge_method') || '';

  const registered = clientId ? getRegisteredClient(clientId) : null;
  const clientName = registered?.clientName || 'MCP Client';
  const session = extractSessionUser(request);

  const clientPortal = process.env.CLIENT_URL || 'https://edge.nexoral.in';
  const parsedCallback = safeCallbackUrl(redirectUri);
  let denyHref = clientPortal;
  if (parsedCallback) {
    const denyUrl = new URL(parsedCallback.toString());
    denyUrl.searchParams.set('error', 'access_denied');
    if (state) denyUrl.searchParams.set('state', state);
    denyHref = denyUrl.toString();
  }

  const ctaLabel = session.authenticated ? 'Approve & Connect MCP Client' : 'Sign In & Approve Access';
  const ctaSub = session.authenticated
    ? `Signed in as ${session.email}. Clicking Approve issues a short-lived PKCE authorization code.`
    : 'You will be redirected to EdgeBalancer to authenticate (Google/GitHub + 2FA if enabled), then returned to approve.';

  return reply.type('text/html').send(`<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Authorize MCP Access — EdgeBalancer</title>
  <style>${SHARED_STYLES}</style>
</head>
<body>
  <div class="shell">
    <div class="topbar">
      <a href="${escapeHtml(clientPortal)}" class="brand">
        ${LOGO_SVG}
        <span>EdgeBalancer</span>
      </a>
      <div style="display:flex;gap:8px;flex-wrap:wrap;">
        <span class="pill blue mono">OAuth 2.0 + PKCE${codeChallengeMethod ? ` (${escapeHtml(codeChallengeMethod)})` : ''}</span>
        <span class="pill green mono">25 MCP Tools</span>
      </div>
    </div>

    <div class="grid">
      <div class="card">
        <div class="kicker mono">MCP Authorization Request</div>
        <h1>Allow ${escapeHtml(clientName)} to access your account?</h1>
        <p class="sub">
          Review the client identity, requested tool permissions, and server-side safeguards before granting access.
        </p>

        <div class="meta-grid">
          <div class="meta-box">
            <div class="meta-label mono">Registered Client</div>
            <div class="meta-val" style="font-weight:600;">${escapeHtml(clientName)}</div>
          </div>
          <div class="meta-box">
            <div class="meta-label mono">Client ID</div>
            <div class="meta-val mono">${escapeHtml(clientId || 'Not provided')}</div>
          </div>
          <div class="meta-box">
            <div class="meta-label mono">Callback Redirect URI</div>
            <div class="meta-val mono">${escapeHtml(redirectUri || 'Default callback')}</div>
          </div>
          <div class="meta-box">
            <div class="meta-label mono">Requested Scopes</div>
            <div class="meta-val mono">${escapeHtml(scope)}</div>
          </div>
        </div>

        <div class="section-gap">
          <h2>Capabilities Covered (25 Tools)</h2>
          <div class="group-list">
            <div class="group-item">
              <div class="group-head">
                <span class="group-title">Traffic Balancers</span>
                <span class="group-count mono">8 tools</span>
              </div>
              <div class="group-desc">List, inspect, create, update, delete, pause/resume Workers, and inspect origin DNS IP mappings.</div>
            </div>
            <div class="group-item">
              <div class="group-head">
                <span class="group-title">Edge API Gateways</span>
                <span class="group-count mono">7 tools</span>
              </div>
              <div class="group-desc">List, inspect, deploy, update, pause/resume, and delete API Gateway Workers and route rules.</div>
            </div>
            <div class="group-item">
              <div class="group-head">
                <span class="group-title">Diagnostics &amp; Health</span>
                <span class="group-count mono">3 tools</span>
              </div>
              <div class="group-desc">Read Cloudflare analytics, inspect origin health states, and reset failing health checks.</div>
            </div>
            <div class="group-item">
              <div class="group-head">
                <span class="group-title">Account, Sessions &amp; Billing</span>
                <span class="group-count mono">4 tools</span>
              </div>
              <div class="group-desc">Read current plan quotas, deployment history snapshots, generated Worker scripts, and payment records.</div>
            </div>
            <div class="group-item">
              <div class="group-head">
                <span class="group-title">Cloudflare Zones &amp; Docs</span>
                <span class="group-count mono">3 tools</span>
              </div>
              <div class="group-desc">List connected Cloudflare zones, preflight-check hostnames for conflicts, and query platform docs.</div>
            </div>
          </div>
        </div>
      </div>

      <div class="card">
        <div class="kicker mono">Session &amp; Consent</div>
        <h2>${session.authenticated ? 'Ready to Authorize' : 'Authentication Required'}</h2>
        <p class="sub" style="margin-bottom:16px;">${escapeHtml(ctaSub)}</p>

        <div style="display:flex;gap:8px;flex-wrap:wrap;margin-bottom:18px;">
          <span class="pill green mono">mcp:read · 14 tools</span>
          <span class="pill blue mono">mcp:write · 11 tools</span>
        </div>

        <form method="POST">
          <input type="hidden" name="client_id" value="${escapeHtml(clientId)}">
          <input type="hidden" name="redirect_uri" value="${escapeHtml(redirectUri)}">
          <input type="hidden" name="state" value="${escapeHtml(state)}">
          <button type="submit" class="btn-primary">${ctaLabel}</button>
        </form>
        <a href="${escapeHtml(denyHref)}" class="btn-ghost">Deny &amp; Return</a>

        <div class="section-gap">
          <h2>Server-Side Safeguards</h2>
          <ul class="guard-list">
            <li><span class="check">&#10003;</span><span>Cloudflare API &amp; OAuth tokens remain encrypted (AES-256-GCM) on EdgeBalancer — never sent to the MCP client.</span></li>
            <li><span class="check">&#10003;</span><span>Every Worker mutation acquires a Redis lock, validates plan quotas, saves an immutable Session snapshot, and rolls back automatically on failure.</span></li>
            <li><span class="check">&#10003;</span><span>Billing checkout cannot be triggered via MCP — upgrades only happen manually on the web dashboard.</span></li>
          </ul>
        </div>

        <div class="footer-links mono">
          <a href="${escapeHtml(clientPortal)}/privacy" target="_blank" rel="noopener">Privacy (DPDP)</a>
          <a href="${escapeHtml(clientPortal)}/security" target="_blank" rel="noopener">Security</a>
          <a href="${escapeHtml(clientPortal)}/developers#mcp" target="_blank" rel="noopener">MCP Docs</a>
        </div>
      </div>
    </div>
  </div>
</body>
</html>`);
}

export async function handleAuthorizePost(request: FastifyRequest, reply: FastifyReply) {
  const body = request.body as Record<string, string> | undefined;
  const clientId = body?.client_id || '';
  const redirectUri = body?.redirect_uri || '';
  const state = body?.state || '';
  const clientPortal = process.env.CLIENT_URL || 'https://edge.nexoral.in';

  const cookieHeader = request.headers.cookie || '';
  const sessionToken = cookieHeader.split(';').find((c) => c.trim().startsWith('token='))?.split('=')[1];
  if (!sessionToken) {
    const loginUrl = `${clientPortal}/login?redirect=${encodeURIComponent(request.url)}`;
    return reply.redirect(loginUrl);
  }

  try {
    const payload = verifyToken(sessionToken);
    if (payload.stage) throw new Error('Challenge token');

    const code = generateAuthorizationCode(payload.userId, payload.email ?? null);

    const callbackUrl = new URL(redirectUri || getOrigin(request));
    callbackUrl.searchParams.set('code', code);
    if (state) callbackUrl.searchParams.set('state', state);

    return reply.redirect(callbackUrl.toString());
  } catch {
    return reply.code(401).type('text/html').send(`<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Authentication Required — EdgeBalancer MCP</title>
  <style>${SHARED_STYLES}</style>
</head>
<body>
  <div class="shell" style="max-width:460px;margin-top:48px;">
    <div class="card" style="text-align:center;">
      <div style="display:flex;justify-content:center;margin-bottom:16px;">${LOGO_SVG}</div>
      <div class="kicker mono">Session Expired</div>
      <h1 style="font-size:22px;">Sign in to EdgeBalancer</h1>
      <p class="sub" style="margin:10px 0 22px;">
        Your EdgeBalancer session is missing or expired. Sign in first, then re-run your MCP client login.
      </p>
      <a href="${escapeHtml(clientPortal)}/login" class="btn-primary">Go to EdgeBalancer Login</a>
      <a href="${escapeHtml(clientPortal)}/developers#mcp" class="btn-ghost">View MCP Setup Docs</a>
    </div>
  </div>
</body>
</html>`);
  }
}
