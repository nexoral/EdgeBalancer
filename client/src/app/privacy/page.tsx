import { Nav } from '@/components/landing/Nav';
import { Footer } from '@/components/landing/Footer';
import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Privacy Policy — EdgeBalancer',
  description:
    'EdgeBalancer Privacy Policy — DPDP Act 2023 and GDPR notice, Data Fiduciary & Grievance Officer details, AES-256-GCM encryption, retention schedule, and 72-hour breach notification.',
  alternates: { canonical: 'https://edge.nexoral.in/privacy' },
};

const SECTIONS = [
  {
    title: '1. Operator, Data Controller & Grievance Officer (DPDP Act 2023)',
    items: [
      'Operator & Data Controller (Data Fiduciary): ANKAN SAHA ("connect@ankan.in") is the operator and data controller for EdgeBalancer (edge.nexoral.in).',
      'Registered Address: Near Daluabari Bazar, Daluabari, Nadia, West Bengal, 741504, India.',
      'Grievance Officer: ANKAN SAHA, Founder — Email: connect@ankan.in.',
      'Grievance Response SLA: All privacy and data protection complaints or rights requests sent to connect@ankan.in are responded to within 48 hours.',
    ],
  },
  {
    title: '2. Information We Collect & Consent',
    items: [
      'Account information: Name, email address, and Firebase UID when signing in via Google or GitHub OAuth (with explicit consent recorded via dpdpConsentAt and dpdpConsentVersion).',
      'Phone number (optional, billing only): Collected once with explicit consent before Cashfree INR checkout for payment verification and receipts.',
      'Cloudflare credentials: Cloudflare Account ID and API/OAuth tokens, encrypted with AES-256-GCM before storage in MongoDB Atlas.',
      '2FA credentials: Encrypted TOTP secrets and WebAuthn Passkey public key descriptors.',
      'Configuration metadata: Load balancer & gateway origins, routing strategies, weights, rules, and immutable deployment Session snapshots. We never collect or proxy production visitor traffic.',
    ],
  },
  {
    title: '3. How We Use Your Information',
    items: [
      'Authenticate your account (httpOnly SameSite=Strict JWT cookies, 2FA, and MCP OAuth 2.0 + PKCE tokens).',
      'Deploy, update, pause, resume, and monitor Cloudflare Workers on your connected Cloudflare account.',
      'Process one-time INR subscription orders via Cashfree and display billing history.',
      'Execute Edge Ai prompts you initiate (passing necessary tool context to configured AI providers).',
    ],
  },
  {
    title: '4. Security & Encryption Safeguards',
    items: [
      'Sensitive credentials are encrypted at rest with AES-256-GCM using per-value IVs and authentication tags; ENCRYPTION_KEY (64 hex chars) is stored strictly in server environment.',
      'All data in transit uses TLS. Redis enforces 90-second single-use TOTP locks and distributed deployment locks.',
    ],
  },
  {
    title: '5. Data Retention & Deletion Schedule',
    items: [
      'Account & Configuration Erasure: Upon a verified deletion request to connect@ankan.in, your user profile, Cloudflare credentials, 2FA devices, and Load Balancer/Gateway configurations are permanently erased within 24 hours.',
      'Payment & Billing Records: Cashfree order and transaction records are retained for 10 years to comply with Indian tax and accounting laws.',
    ],
  },
  {
    title: '6. Data Breach Notification',
    items: [
      'In the event of a personal data breach, we will notify affected users and the Data Protection Board of India / CERT-In within 72 hours of becoming aware of the breach.',
    ],
  },
  {
    title: '7. Data Sharing',
    items: [
      'Cloudflare: API calls initiated by you to deploy Workers, manage DNS A-records for IP origins, and fetch analytics.',
      'MongoDB Atlas & Redis: Persistent configuration storage and transient lock/rate-limit state.',
      'Firebase: Google & GitHub OAuth authentication.',
      'Online Payments: Online payments are processed securely through third-party payment gateway partners (such as Cashfree Payments) when you purchase a paid INR plan. EdgeBalancer does not store your full card, UPI, or bank credentials.',
      'We never sell your data or share it with ad networks or data brokers.',
    ],
  },
  {
    title: '8. Your Rights (DPDP Act 2023 & GDPR)',
    items: [
      'You have the right to access, correct, update, withdraw consent, or request erasure of your personal data by emailing connect@ankan.in (responded to within 48 hours).',
      'You can also disconnect your Cloudflare credentials or revoke OAuth access directly from Settings or your Cloudflare dashboard.',
    ],
  },
];

export default function PrivacyPage() {
  return (
    <div className="min-h-screen bg-[var(--bg)] text-[var(--text)]">
      <Nav />

      <main className="max-w-4xl mx-auto px-6 sm:px-10 py-14 sm:py-20">
        <div className="text-xs font-mono text-[var(--text-3)] mb-2">Legal &amp; DPDP Act 2023</div>
        <h1 className="text-3xl sm:text-5xl font-semibold tracking-tight">Privacy Policy</h1>
        <p className="mt-3 font-mono text-xs text-[var(--text-3)]">Last updated: December 2026</p>

        <div className="mt-10 space-y-6">
          {SECTIONS.map((sec) => (
            <section key={sec.title} className="feature-card p-6 sm:p-7">
              <h2 className="text-lg sm:text-xl font-semibold text-[var(--text)] mb-3">{sec.title}</h2>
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
