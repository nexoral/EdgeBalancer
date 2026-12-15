import { Nav } from '@/components/landing/Nav';
import { Footer } from '@/components/landing/Footer';
import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Terms of Service — EdgeBalancer',
  description:
    'EdgeBalancer Terms of Service governing use of the Cloudflare Worker load balancer, API gateway, Edge Ai, and MCP control plane.',
  alternates: { canonical: 'https://edge.nexoral.in/terms' },
};

const SECTIONS = [
  {
    title: '1. Acceptance of Terms',
    paragraphs: [
      'EdgeBalancer ("edge.nexoral.in") is owned and operated by ANKAN SAHA. By accessing or using EdgeBalancer (https://edge.nexoral.in), you agree to these Terms & Conditions. If you do not agree, do not use the service.',
    ],
  },
  {
    title: '2. Description of Service',
    paragraphs: [
      'EdgeBalancer is a control plane for generating, deploying, and managing Cloudflare Worker-based load balancers and API gateways via our dashboard, REST API, Edge Ai, and MCP server.',
      'EdgeBalancer does not proxy your production traffic. All visitor requests flow directly between Cloudflare edge PoPs and your origin servers.',
    ],
  },
  {
    title: '3. Your Cloudflare Account',
    paragraphs: [
      'You need a Cloudflare account to deploy Workers via EdgeBalancer. You authorize EdgeBalancer via Cloudflare OAuth 2.0 or a scoped API token (one Cloudflare account per EdgeBalancer account).',
      'You are responsible for keeping your Cloudflare account secure, ensuring scoped permissions, and paying any usage fees billed directly by Cloudflare.',
    ],
  },
  {
    title: '4. Paid Plans & One-Time Billing',
    paragraphs: [
      'Paid plans (Student and Pro, monthly or annual) are billed in Indian Rupees (INR) as one-time purchases processed via Cashfree Payments with no auto-renewal. When a plan expires, your account reverts to Free while deployed Workers remain active in your Cloudflare account.',
      'For billing, subscription, or refund inquiries, contact ANKAN SAHA at connect@ankan.in.',
    ],
  },
  {
    title: '5. Acceptable Use',
    paragraphs: [
      'You agree not to use EdgeBalancer for unlawful activity, deploy malicious Workers or spam, attempt unauthorized access to other accounts, or abuse rate limits and AI/MCP endpoints.',
    ],
  },
  {
    title: '6. Service Availability & Liability',
    paragraphs: [
      'EdgeBalancer is provided "as is". Because Worker scripts run inside your Cloudflare account, your edge routing continues operating even if the EdgeBalancer control plane is temporarily unavailable. We are not responsible for Cloudflare or upstream origin outages.',
    ],
  },
  {
    title: '7. Contact',
    paragraphs: [
      'All billing, subscription, and legal notices or questions regarding these Terms can be sent to ANKAN SAHA at connect@ankan.in.',
    ],
  },
];

export default function TermsPage() {
  return (
    <div className="min-h-screen bg-[var(--bg)] text-[var(--text)]">
      <Nav />

      <main className="max-w-4xl mx-auto px-6 sm:px-10 py-14 sm:py-20">
        <div className="text-xs font-mono text-[var(--text-3)] mb-2">Legal</div>
        <h1 className="text-3xl sm:text-5xl font-semibold tracking-tight">Terms of Service</h1>
        <p className="mt-3 font-mono text-xs text-[var(--text-3)]">Last updated: December 2026</p>

        <div className="mt-10 space-y-6">
          {SECTIONS.map((sec) => (
            <section key={sec.title} className="feature-card p-6 sm:p-7 space-y-3">
              <h2 className="text-lg sm:text-xl font-semibold text-[var(--text)]">{sec.title}</h2>
              {sec.paragraphs.map((p) => (
                <p key={p} className="text-sm sm:text-[15px] text-[var(--text-2)] leading-relaxed">
                  {p}
                </p>
              ))}
            </section>
          ))}
        </div>
      </main>

      <Footer />
    </div>
  );
}
