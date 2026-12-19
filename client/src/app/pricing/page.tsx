import { Nav } from '@/components/landing/Nav';
import { Footer } from '@/components/landing/Footer';
import { Icons } from '@/components/shared/Icons';
import { PricingCards } from './PricingCards';
import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Pricing — EdgeBalancer',
  description:
    'EdgeBalancer pricing: Free tier (₹0, 5 load balancers), Lite (₹49/mo or ₹470/yr), and Pro (₹299/mo or ₹2,870/yr) with unlimited balancers, gateways, and Edge Ai. One-time payments via Cashfree.',
  alternates: { canonical: 'https://edge.nexoral.in/pricing' },
};

const COMPARISON_ROWS = [
  { label: 'Load Balancers', free: '5', student: '10', pro: 'Unlimited' },
  { label: 'Active Health Check LBs', free: '2', student: '5', pro: 'Unlimited' },
  { label: '7 Routing Strategies', free: 'All 7', student: 'All 7', pro: 'All 7' },
  { label: 'API Gateways', free: '1 (5 routes)', student: '3 (20 routes)', pro: 'Unlimited' },
  { label: 'Gateway Rules (Rate / Header / IP / Mock)', free: '1 / 3 / 5 / 2', student: '5 / 10 / 20 / 10', pro: 'Unlimited' },
  { label: 'RBAC / Schema / Body Shaping', free: '0 / 1 / 1', student: '5 / 5 / 5', pro: 'Unlimited' },
  { label: 'JWT Auth & Edge Micro-Caching', free: '—', student: 'Included', pro: 'Included' },
  { label: 'Identity Rate Limit (X-API-Key / JWT)', free: '—', student: 'Included', pro: 'Included' },
  { label: 'Analytics, Script Download & Placement', free: '—', student: 'Included', pro: 'Included' },
  { label: 'Canary, Traffic Shadowing & BFF Fan-Out', free: '—', student: '—', pro: 'Included' },
  { label: 'Autonomous Edge Ai (35 tools)', free: '—', student: '—', pro: 'Included' },
];

const FAQS = [
  {
    q: 'What is included in the Free plan?',
    a: 'Up to 5 load balancers, all 7 routing strategies, health checks for 2 load balancers, 1 API Gateway (5 routes), immutable deployment history, and MCP server access. No credit card required.',
  },
  {
    q: 'Can I try paid features before buying?',
    a: "Yes. Eligible first-time users can activate a 14-day Pro Trial (₹0, no card required) from the Pro/Upgrade page inside the dashboard with full Pro access including Edge Ai.",
  },
  {
    q: 'Are there recurring charges or auto-renewal?',
    a: 'No. All paid plans are one-time INR payments via Cashfree (UPI, cards, net banking) for 30 days (monthly) or 365 days (annual). When tenure ends, your account simply reverts to Free.',
  },
  {
    q: 'What happens to my deployed Cloudflare Workers if my plan expires?',
    a: 'Your Workers live in your Cloudflare account and keep serving traffic with zero interruption. Only creating new resources above Free limits or using Pro-only control plane features is locked.',
  },
  {
    q: 'Do you charge per request?',
    a: 'No. EdgeBalancer charges a flat plan fee with zero per-request markup. Your Cloudflare account covers Worker execution (Cloudflare includes 100k requests/day free).',
  },
];

export default function PricingPage() {
  return (
    <div className="min-h-screen bg-[var(--bg)] text-[var(--text)]">
      <Nav />

      <main className="w-full">
        <section className="px-6 sm:px-10 lg:px-16 xl:px-20 py-14 sm:py-20">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full border border-[var(--line)] bg-[var(--bg-2)] font-mono text-[11px] text-[var(--text-2)] mb-5">
            <span>One-time INR billing via Cashfree · Zero auto-renewal</span>
          </div>
          <h1 className="text-3xl sm:text-5xl lg:text-6xl font-bold tracking-tight leading-[1.05]">
            Simple pricing. No surprises.
          </h1>
          <p className="mt-5 text-base sm:text-lg text-[var(--text-2)] max-w-2xl leading-relaxed">
            Start free with up to 5 load balancers. Upgrade with one-time INR payments via Cashfree whenever you need higher quotas,
            advanced gateway policies, or Edge Ai.
          </p>
        </section>

        <section className="border-t border-[var(--line)] px-6 sm:px-10 lg:px-16 xl:px-20 py-14 sm:py-20">
          <PricingCards />
        </section>

        {/* Quota Comparison Matrix */}
        <section className="border-t border-[var(--line)] px-6 sm:px-10 lg:px-16 xl:px-20 py-14 sm:py-20 bg-[var(--surface,var(--bg-1))]/30">
          <h2 className="text-2xl sm:text-3xl font-semibold tracking-tight mb-8">Plan quota breakdown</h2>
          <div className="feature-card overflow-x-auto">
            <table className="w-full text-left border-collapse text-sm">
              <thead>
                <tr className="border-b border-[var(--line)] font-mono text-xs text-[var(--text-3)]">
                  <th className="py-3.5 px-4">Capability</th>
                  <th className="py-3.5 px-4">Free (₹0)</th>
                  <th className="py-3.5 px-4">Lite (₹49/mo)</th>
                  <th className="py-3.5 px-4 text-[var(--accent)]">Pro (₹299/mo)</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--line)]">
                {COMPARISON_ROWS.map((row) => (
                  <tr key={row.label} className="hover:bg-[var(--bg-2)]/50 transition-colors">
                    <td className="py-3.5 px-4 font-medium text-[var(--text)]">{row.label}</td>
                    <td className="py-3.5 px-4 font-mono text-xs text-[var(--text-3)]">{row.free}</td>
                    <td className="py-3.5 px-4 font-mono text-xs text-[var(--text-2)]">{row.student}</td>
                    <td className="py-3.5 px-4 font-mono text-xs font-semibold text-[var(--accent)]">{row.pro}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        {/* Billing FAQs */}
        <section className="border-t border-[var(--line)] px-6 sm:px-10 lg:px-16 xl:px-20 py-16 sm:py-20">
          <h2 className="text-2xl sm:text-3xl font-bold tracking-tight mb-8">Billing questions</h2>
          <div className="space-y-4 max-w-4xl">
            {FAQS.map((faq) => (
              <details key={faq.q} className="feature-card p-6 group cursor-pointer">
                <summary className="text-base font-semibold list-none flex justify-between items-center gap-4">
                  <span>{faq.q}</span>
                  <Icons.ChevronDown size={18} className="shrink-0 text-[var(--text-3)] transition-transform group-open:rotate-180" />
                </summary>
                <p className="mt-4 pt-4 border-t border-[var(--line)] text-sm text-[var(--text-2)] leading-relaxed">{faq.a}</p>
              </details>
            ))}
          </div>
        </section>
      </main>

      <Footer />
    </div>
  );
}
