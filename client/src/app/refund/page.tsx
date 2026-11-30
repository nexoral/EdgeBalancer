import { Nav } from '@/components/landing/Nav';
import { Footer } from '@/components/landing/Footer';
import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Refund Policy — EdgeBalancer',
  description:
    'EdgeBalancer Refund Policy for INR plans via Cashfree: 3-day window for monthly plans and 7-day window for annual plans before any load balancer or gateway is deployed.',
  alternates: { canonical: 'https://edge.nexoral.in/refund' },
};

const SECTIONS = [
  {
    title: '1. Scope',
    text: 'This Refund Policy applies to all paid EdgeBalancer plans purchased in Indian Rupees (INR) via Cashfree. By completing a purchase, you agree to these terms.',
  },
  {
    title: '2. Free Tier & 14-Day Trial',
    text: 'The Free plan (₹0) and 14-day Student Trial (₹0) collect no payment, so no refund applies. Trial access automatically reverts to Free upon expiry.',
  },
  {
    title: '3. Monthly Plans (Student ₹49 · Pro ₹299)',
    text: 'Monthly plans have a 30-day tenure (one-time payment, no auto-renewal). A full refund is available within 3 calendar days of purchase only if no load balancer or API gateway has been created/deployed under the order. Once deployed, the service is considered consumed and non-refundable.',
  },
  {
    title: '4. Annual Plans (Student ₹470 · Pro ₹2,870)',
    text: 'Annual plans have a 365-day tenure (one-time payment, no auto-renewal). A full refund is available within 7 calendar days of purchase only if no load balancer or API gateway has been created/deployed under the order.',
  },
  {
    title: '5. How to Request a Refund',
    text: 'Email connect@ankan.in from your registered account email with your Cashfree Order ID (visible on the Billing / Payments page). Eligible refunds are initiated back to your original payment method within 5–7 business days.',
  },
];

export default function RefundPage() {
  return (
    <div className="min-h-screen bg-[var(--bg)] text-[var(--text)]">
      <Nav />

      <main className="max-w-4xl mx-auto px-6 sm:px-10 py-14 sm:py-20">
        <div className="text-xs font-mono uppercase tracking-widest text-[var(--text-3)] mb-2">Billing Policy</div>
        <h1 className="text-3xl sm:text-5xl font-bold tracking-tight">Refund Policy</h1>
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
