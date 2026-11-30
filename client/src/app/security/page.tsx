import { Nav } from '@/components/landing/Nav';
import { Footer } from '@/components/landing/Footer';
import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Security — EdgeBalancer',
  description:
    'EdgeBalancer security architecture: AES-256-GCM at rest, httpOnly SameSite=Strict cookies, TOTP 90s replay lock, WebAuthn Passkeys, OAuth 2.0 + PKCE for MCP, Redis rollback locks, and zero traffic proxying.',
  alternates: { canonical: 'https://edge.nexoral.in/security' },
};

const SECURITY_SECTIONS = [
  {
    num: '01',
    title: 'Data at Rest — AES-256-GCM',
    body: [
      'Cloudflare credentials (Account ID, API token, and OAuth tokens) and TOTP secrets are encrypted with AES-256-GCM before being persisted to MongoDB Atlas.',
      'Each encrypted field stores its own IV and GCM authentication tag alongside the ciphertext. ENCRYPTION_KEY must be an exact 32-byte (64-hex-character) secret in the server environment — the backend fails fast at startup if it is missing or invalid.',
      'Immutable Session snapshots store origin URLs, weights, routing strategies, and generated Worker scripts — never plaintext credentials.',
    ],
  },
  {
    num: '02',
    title: 'Data in Transit & Session Hardening',
    body: [
      'All browser, API, Cloudflare, and MCP traffic uses TLS encryption. Dashboard authentication uses JWTs stored in httpOnly cookies with SameSite=Strict and a 24-hour expiry.',
      'Two-factor login challenges use a separate 5-minute eb_2fa cookie carrying a stage claim. Authenticated endpoints strictly reject any token with a stage claim, preventing challenge-token escalation.',
      'CORS is locked to configured client origins, and API error responses never leak stack traces, internal secrets, or raw credentials.',
    ],
  },
  {
    num: '03',
    title: 'Two-Factor Authentication (TOTP & Passkeys)',
    body: [
      'EdgeBalancer supports authenticator TOTP apps and WebAuthn Passkeys. 2FA is active only when at least one confirmed device is registered.',
      'TOTP codes are protected by a 90-second single-use replay lock in Redis so an intercepted code cannot be reused within the same verification window.',
    ],
  },
  {
    num: '04',
    title: 'MCP OAuth 2.0 + PKCE & Concurrency Locks',
    body: [
      'External AI clients connecting to https://apiedge.nexoral.in/mcp authenticate via OAuth 2.0 with PKCE and Dynamic Client Registration, scoped to mcp:read and mcp:write.',
      'Every Worker create/update/delete operation claims a distributed Redis lock (lb:create:{accountId}:{scriptName}) and executes automatic rollback only while holding that lock.',
    ],
  },
  {
    num: '05',
    title: 'Zero Traffic Proxying & Instant Revocation',
    body: [
      'EdgeBalancer is strictly a control plane. Production traffic flows directly between Cloudflare edge PoPs and your origin servers — we never inspect or store request payloads.',
      'One Cloudflare account maps to one EdgeBalancer account. Rotating your Cloudflare token or revoking OAuth access in Cloudflare cuts control-plane access immediately while deployed Workers continue running.',
    ],
  },
];

export default function SecurityPage() {
  return (
    <div className="min-h-screen bg-[var(--bg)] text-[var(--text)]">
      <Nav />

      <main className="w-full">
        <section className="px-6 sm:px-10 lg:px-16 xl:px-20 py-14 sm:py-20">
          <div className="kicker mb-3">// security</div>
          <h1 className="text-3xl sm:text-5xl lg:text-6xl font-bold tracking-tight leading-[1.05]">
            Security Architecture<span className="text-[var(--accent)]">.</span>
          </h1>
          <p className="mt-4 text-xs font-mono text-[var(--text-3)]">Last updated: December 2026</p>
          <p className="mt-5 text-base sm:text-lg text-[var(--text-2)] max-w-3xl leading-relaxed">
            Built to keep your Cloudflare credentials encrypted, your sessions hardened against token replay, and your production traffic off our servers.
          </p>
        </section>

        <section className="border-t border-[var(--line)] px-6 sm:px-10 lg:px-16 xl:px-20 py-14 sm:py-20">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 max-w-6xl">
            {SECURITY_SECTIONS.map((sec) => (
              <div key={sec.num} className="feature-card p-6 sm:p-8 space-y-3">
                <div className="font-mono text-xs font-bold text-[var(--accent)]">{sec.num}</div>
                <h2 className="text-xl font-bold tracking-tight text-[var(--text)]">{sec.title}</h2>
                {sec.body.map((p) => (
                  <p key={p} className="text-sm text-[var(--text-2)] leading-relaxed">
                    {p}
                  </p>
                ))}
              </div>
            ))}

            <div className="feature-card p-6 sm:p-8 flex flex-col justify-between bg-[var(--surface,var(--bg-1))]/40">
              <div>
                <div className="font-mono text-xs font-bold text-[var(--green)] mb-2">06</div>
                <h2 className="text-xl font-bold tracking-tight text-[var(--text)] mb-3">
                  Responsible Vulnerability Disclosure
                </h2>
                <p className="text-sm text-[var(--text-2)] leading-relaxed">
                  Discovered a security issue in EdgeBalancer? Please report it privately with reproduction steps so we can investigate and patch promptly.
                </p>
              </div>
              <div className="mt-6 flex flex-wrap gap-3">
                <a
                  href="mailto:connect@ankan.in?subject=Security%20Vulnerability%20Report"
                  className="btn btn-primary btn-sm"
                >
                  Report to connect@ankan.in
                </a>
                <a href="/privacy" className="btn btn-ghost btn-sm">
                  Privacy Policy →
                </a>
              </div>
            </div>
          </div>
        </section>
      </main>

      <Footer />
    </div>
  );
}
