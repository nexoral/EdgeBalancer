import { Nav } from '@/components/landing/Nav';
import { Footer } from '@/components/landing/Footer';
import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Cancellation Policy — EdgeBalancer',
  description:
    'EdgeBalancer Cancellation Policy: one-time plans with zero auto-renewal; active tenure continues until planExpiresAt, then reverts to Free.',
  alternates: { canonical: 'https://edge.nexoral.in/cancellation' },
};

const SECTIONS = [
  {
    title: '1. One-Time Plans — Zero Auto-Renewal',
    text: 'All EdgeBalancer paid plans — Student (₹49 / 30 days), Pro (₹299 / 30 days), Student Annual (₹470 / 365 days), and Pro Annual (₹2,870 / 365 days) — are one-time purchases via Cashfree. There is no auto-renewal and no recurring billing.',
  },
  {
    title: '2. How Cancellation Works',
    text: 'Because there is no recurring subscription to cancel, your paid entitlements simply remain active until your planExpiresAt timestamp and then automatically revert to the Free tier. If you explicitly request early cancellation via connect@ankan.in, your remaining paid tenure stays active until expiry unless a pre-deployment refund applies under our Refund Policy.',
  },
  {
    title: '3. What Happens to Deployed Workers',
    text: 'When a paid plan expires and your account reverts to Free, all existing Cloudflare Workers remain deployed and continue serving traffic in your Cloudflare account. Only creating new resources above Free limits or using Pro-only control plane features (such as Edge Ai) is locked.',
  },
  {
    title: '4. Pending Orders',
    text: 'Unpaid or abandoned Cashfree checkout orders stay PENDING temporarily and are automatically cleaned up after 15 minutes with no charge to your account.',
  },
];

export default function CancellationPage() {
  return (
    <div className="min-h-screen bg-[var(--bg)] text-[var(--text)]">
      <Nav />

      <main className="max-w-4xl mx-auto px-6 sm:px-10 py-14 sm:py-20">
        <div className="text-xs font-mono uppercase tracking-widest text-[var(--text-3)] mb-2">Billing Policy</div>
        <h1 className="text-3xl sm:text-5xl font-bold tracking-tight">Cancellation Policy</h1>
        <p className="mt-3 font-mono text-xs text-[var(--text-3)]">Last updated: December 2026</p>

        <div className="mt-10 space-y-6">
          {SECTIONS.map((sec) => (
            <section key={sec.title} className="feature-card p-6 sm:p-7 space-y-2">
              <h2 className="text-lg sm:text-xl font-bold text-[var(--text)]">{sec.title}</h2>
              <p className="text-sm sm:text-[15px] text-[var(--text-2)] leading-relaxed">{sec.text}</p>
            </section>
          ))}
        </div>
      </main>

      <Footer />
    </div>
  );
}
