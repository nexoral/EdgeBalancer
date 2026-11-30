import { Nav } from '@/components/landing/Nav';
import { Footer } from '@/components/landing/Footer';
import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Privacy Policy — EdgeBalancer',
  description:
    'EdgeBalancer Privacy Policy — how we collect, encrypt (AES-256-GCM), and protect account data in compliance with DPDP Act 2023 and GDPR.',
  alternates: { canonical: 'https://edge.nexoral.in/privacy' },
};

const SECTIONS = [
  {
    title: '1. Information We Collect',
    items: [
      'Account information: Name, email address, and Firebase UID when signing in via Google or GitHub OAuth, plus optional phone number collected once for Cashfree billing.',
      'Cloudflare credentials: Cloudflare Account ID and API/OAuth tokens, encrypted with AES-256-GCM before storage in MongoDB Atlas.',
      '2FA credentials: Encrypted TOTP secrets and WebAuthn Passkey public key descriptors.',
      'Configuration metadata: Load balancer & gateway origins, routing strategies, weights, rules, and immutable deployment Session snapshots. We never collect or proxy production visitor traffic.',
    ],
  },
  {
    title: '2. How We Use Your Information',
    items: [
      'Authenticate your account (httpOnly SameSite=Strict JWT cookies, 2FA, and MCP OAuth 2.0 + PKCE tokens).',
      'Deploy, update, pause, resume, and monitor Cloudflare Workers on your connected Cloudflare account.',
      'Process one-time INR subscription orders via Cashfree and show billing history.',
      'Execute Edge Ai prompts you initiate (passing necessary tool context to configured AI providers).',
    ],
  },
  {
    title: '3. Security & Encryption',
    items: [
      'Sensitive credentials are encrypted at rest with AES-256-GCM using per-value IVs and authentication tags; ENCRYPTION_KEY (64 hex chars) is stored strictly in server environment.',
      'All data in transit uses TLS. Redis enforces 90-second single-use TOTP locks and distributed deployment locks.',
    ],
  },
  {
    title: '4. Data Sharing',
    items: [
      'Cloudflare: API calls initiated by you to deploy Workers, manage DNS A-records for IP origins, and fetch analytics.',
      'MongoDB Atlas & Redis: Persistent configuration storage and transient lock/rate-limit state.',
      'Firebase: Google & GitHub OAuth authentication.',
      'Cashfree: INR payment processing when you purchase a paid plan.',
      'We never sell your data or share it with ad networks or data brokers.',
    ],
  },
  {
    title: '5. Your Rights (DPDP Act 2023 & GDPR)',
    items: [
      'You may request access, correction, export, or deletion of your account data at any time by emailing connect@ankan.in.',
      'You can also disconnect your Cloudflare credentials or revoke OAuth access directly from Settings or your Cloudflare dashboard.',
    ],
  },
];

export default function PrivacyPage() {
  return (
    <div className="min-h-screen bg-[var(--bg)] text-[var(--text)]">
      <Nav />

      <main className="max-w-4xl mx-auto px-6 sm:px-10 py-14 sm:py-20">
        <div className="kicker mb-3">// legal</div>
        <h1 className="text-3xl sm:text-5xl font-bold tracking-tight">Privacy Policy</h1>
        <p className="mt-3 font-mono text-xs text-[var(--text-3)]">Last updated: December 2026</p>

        <div className="mt-10 space-y-6">
          {SECTIONS.map((sec) => (
            <section key={sec.title} className="feature-card p-6 sm:p-7">
              <h2 className="text-lg sm:text-xl font-bold text-[var(--text)] mb-3">{sec.title}</h2>
              <ul className="space-y-2 text-sm sm:text-[15px] text-[var(--text-2)] leading-relaxed">
                {sec.items.map((item) => (
                  <li key={item} className="flex items-start gap-2.5">
                    <span className="text-[var(--accent)] mt-1">•</span>
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </div>
      </main>

      <Footer />
    </div>
  );
}
