import { Icons } from '@/components/shared/Icons';
import { Nav } from '@/components/landing/Nav';
import { Footer } from '@/components/landing/Footer';
import { FAQPageSchema } from '@/components/shared/JsonLd';
import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'FAQ — EdgeBalancer',
  description:
    'Frequently asked questions about EdgeBalancer — Cloudflare Worker load balancers, API gateways, 7 routing strategies, Edge AI, MCP server, security, and billing.',
  alternates: { canonical: 'https://edge.nexoral.in/faq' },
};

const FAQ_CATEGORIES = [
  {
    category: 'Getting Started',
    icon: 'Zap' as const,
    faqs: [
      {
        q: 'How do I get started with EdgeBalancer?',
        a: 'Sign in with Google or GitHub, connect your Cloudflare account (OAuth 2.0 or scoped API token), and create a Load Balancer or API Gateway. Deployment to 330+ Cloudflare PoPs takes about 60 seconds.',
      },
      {
        q: 'What Cloudflare permissions do I need?',
        a: 'Workers Scripts: Edit (deploy Workers), Zone: Read (list domains), DNS: Edit (create unproxied A-records for IP origins), Account Analytics: Read (dashboard metrics), and Workers Routes: Read (hostname conflict checks).',
      },
      {
        q: 'Can I connect via OAuth instead of an API token?',
        a: 'Yes. Cloudflare OAuth 2.0 with automatic token refresh is supported alongside manual scoped API tokens. One Cloudflare account can be linked per EdgeBalancer account.',
      },
      {
        q: 'Do I need my own domain on Cloudflare?',
        a: 'Yes. EdgeBalancer deploys Workers to your Cloudflare zones, so you need a domain or subdomain managed in your Cloudflare account.',
      },
    ],
  },
  {
    category: 'Architecture & Updates',
    icon: 'Refresh' as const,
    faqs: [
      {
        q: 'How is this different from Cloudflare Load Balancing?',
        a: 'Cloudflare Load Balancing is DNS-based ($5/balancer + per-query fees). EdgeBalancer deploys a Worker script directly into your account for request-level routing and gateway policies with zero per-query DNS fees.',
      },
      {
        q: 'What happens if EdgeBalancer goes down?',
        a: 'Your Workers keep running. Once deployed, the script lives in your Cloudflare account. EdgeBalancer is strictly the control plane — production traffic never passes through our servers.',
      },
      {
        q: 'How do updates and rollbacks work?',
        a: 'Updates use the Cloudflare Worker Versions + Deployments API rather than destructive overwrites. Every create/update saves an immutable Session snapshot so you can roll back in one click.',
      },
      {
        q: 'Do you support raw IP origins?',
        a: 'Yes. Because Cloudflare Workers cannot fetch raw numeric IPs directly, EdgeBalancer automatically creates an unproxied DNS A-record in your Cloudflare zone for raw IPv4 origins.',
      },
    ],
  },
  {
    category: 'Security & 2FA',
    icon: 'Shield' as const,
    faqs: [
      {
        q: 'How are my Cloudflare credentials protected?',
        a: 'Cloudflare Account IDs, API tokens, OAuth tokens, and TOTP secrets are encrypted with AES-256-GCM (per-value IV and GCM tag) before storage in MongoDB Atlas. The 64-hex-char ENCRYPTION_KEY lives only in server environment.',
      },
      {
        q: 'What two-factor authentication methods are supported?',
        a: 'Authenticator TOTP apps (with a 90-second single-use replay lock) and WebAuthn Passkeys. Login challenge tokens carry a stage claim and are rejected by authenticated endpoints.',
      },
      {
        q: 'Do you proxy or log my production traffic?',
        a: 'No. Traffic flows directly between Cloudflare edge PoPs and your origins. We only store configuration metadata and encrypted credentials.',
      },
      {
        q: 'Do you comply with GDPR and DPDP Act 2023?',
        a: 'Yes. You can request access, correction, or deletion of your account data anytime. See our Privacy Policy for details.',
      },
    ],
  },
  {
    category: 'Pricing & Billing',
    icon: 'Activity' as const,
    faqs: [
      {
        q: 'Is EdgeBalancer free?',
        a: "Yes — the Free plan is ₹0 forever (up to 5 load balancers, 1 API gateway, all 7 strategies, and MCP access). Paid plans are Student's Support (₹49/mo or ₹470/yr, with a 14-day free trial) and Pro (₹299/mo or ₹2,870/yr).",
      },
      {
        q: 'Are there auto-renewals or per-request charges from EdgeBalancer?',
        a: 'No. All paid plans are one-time INR payments via Cashfree with no auto-renewal. EdgeBalancer never charges per-request fees (Cloudflare Workers includes 100k requests/day free).',
      },
      {
        q: 'What happens when a paid plan expires?',
        a: 'Your account reverts to Free, and all existing deployed Cloudflare Workers stay online serving traffic. Only creating resources above Free limits or Pro-only tools (like Edge Ai) are locked.',
      },
    ],
  },
  {
    category: 'Edge AI & MCP',
    icon: 'Key' as const,
    faqs: [
      {
        q: 'What can Edge Ai do?',
        a: 'Available on Pro, Edge Ai exposes 30 tools over live SSE streams to deploy/manage load balancers, gateways, health checks, zones, and sessions using real REST orchestrators with Redis locks and automatic rollback.',
      },
      {
        q: 'How does the MCP Server work?',
        a: 'Connect any supported client (Claude Code, Cursor, Codex, OpenCode, Antigravity, Cline, Kiro CLI) to https://apiedge.nexoral.in/mcp using OAuth 2.0 + PKCE to access 25 tools (14 mcp:read, 11 mcp:write).',
      },
    ],
  },
];

export default function FAQPage() {
  return (
    <div className="min-h-screen bg-[var(--bg)] text-[var(--text)]">
      <FAQPageSchema faqs={FAQ_CATEGORIES.flatMap((c) => c.faqs.map((f) => ({ question: f.q, answer: f.a })))} />
      <Nav />

      <main className="w-full">
        <section className="px-6 sm:px-10 lg:px-16 xl:px-20 py-14 sm:py-20">
          <div className="kicker mb-3">// frequently asked</div>
          <h1 className="text-3xl sm:text-5xl lg:text-6xl font-bold tracking-tight leading-[1.05]">
            Questions &amp; Answers<span className="text-[var(--accent)]">.</span>
          </h1>
          <p className="mt-5 text-base sm:text-lg text-[var(--text-2)] max-w-2xl leading-relaxed">
            Everything about EdgeBalancer, Cloudflare Workers, security, billing, and MCP. Need help?{' '}
            <a href="mailto:connect@ankan.in" className="text-[var(--accent)] hover:underline">Email connect@ankan.in</a> or{' '}
            <a href="/contact" className="text-[var(--accent)] hover:underline">visit Contact</a>.
          </p>
        </section>

        <section className="border-t border-[var(--line)] px-6 sm:px-10 lg:px-16 xl:px-20 py-14 sm:py-20 space-y-14 max-w-5xl">
          {FAQ_CATEGORIES.map((cat) => {
            const Ico = Icons[cat.icon];
            return (
              <div key={cat.category}>
                <div className="flex items-center gap-3 mb-5">
                  <div className="w-9 h-9 rounded-xl bg-[var(--accent)]/10 border border-[var(--accent)]/25 flex items-center justify-center">
                    <Ico size={17} stroke="var(--accent)" />
                  </div>
                  <h2 className="text-xl sm:text-2xl font-bold tracking-tight">{cat.category}</h2>
                </div>

                <div className="space-y-3">
                  {cat.faqs.map((faq) => (
                    <details key={faq.q} className="feature-card p-5 sm:p-6 group cursor-pointer">
                      <summary className="text-base font-semibold list-none flex justify-between items-center gap-4">
                        <span>{faq.q}</span>
                        <Icons.ChevronDown size={18} className="shrink-0 text-[var(--text-3)] transition-transform group-open:rotate-180" />
                      </summary>
                      <p className="mt-4 pt-4 border-t border-[var(--line)] text-sm text-[var(--text-2)] leading-relaxed">
                        {faq.a}
                      </p>
                    </details>
                  ))}
                </div>
              </div>
            );
          })}
        </section>
      </main>

      <Footer />
    </div>
  );
}
