import { Nav } from '@/components/landing/Nav';
import { Footer } from '@/components/landing/Footer';
import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Refund & Cancellation Policy — EdgeBalancer',
  description:
    'EdgeBalancer Refund & Cancellation Policy for INR plans processed via Cashfree Payments, operated by ANKAN SAHA.',
  alternates: { canonical: 'https://edge.nexoral.in/refund-policy' },
};

const SECTIONS = [
  {
    title: '1. Scope & Operator',
    text: 'This Refund & Cancellation Policy applies to all paid EdgeBalancer (edge.nexoral.in) plans purchased in Indian Rupees (INR) via Cashfree Payments. EdgeBalancer is owned and operated by ANKAN SAHA.',
  },
  {
    title: '2. Free Tier & 14-Day Trial',
    text: 'The Free plan (₹0) and 14-day Student Trial (₹0) collect no payment, so no refund applies. Trial access automatically reverts to Free upon expiry.',
  },
  {
    title: '3. Monthly & Annual Refund Eligibility',
    text: 'Monthly plans (Student ₹49 / 30 days, Pro ₹299 / 30 days) are eligible for a full refund within 3 calendar days of purchase, and Annual plans (Student ₹470 / 365 days, Pro ₹2,870 / 365 days) within 7 calendar days of purchase, only if no load balancer or API gateway has been created/deployed under the order. Once deployed, the service is considered consumed and non-refundable.',
  },
  {
    title: '4. One-Time Plans & Cancellation',
    text: 'All paid plans are one-time INR purchases with zero auto-renewal and no recurring billing. Your paid entitlements remain active until your planExpiresAt timestamp and then automatically revert to the Free tier while existing Cloudflare Workers continue running in your Cloudflare account. Unpaid or abandoned Cashfree checkout orders are automatically cleaned up after 15 minutes with no charge.',
  },
  {
    title: '5. How to Request a Refund or Cancellation',
    text: 'Email connect@ankan.in from your registered account email with your Cashfree Order ID (visible on the Billing / Payments page). Eligible refunds are initiated back to your original payment method within 5–7 business days.',
  },
];

export default function RefundPolicyPage() {
  return (
    <div className="min-h-screen bg-[var(--bg)] text-[var(--text)]">
      <Nav />

      <main className="max-w-4xl mx-auto px-6 sm:px-10 py-14 sm:py-20">
        <div className="text-xs font-mono text-[var(--text-3)] mb-2">Billing Policy</div>
        <h1 className="text-3xl sm:text-5xl font-semibold tracking-tight">Refund &amp; Cancellation Policy</h1>
        <p className="mt-3 font-mono text-xs text-[var(--text-3)]">Last updated: December 2026</p>

        <div className="mt-10 space-y-6">
          {SECTIONS.map((sec) => (
            <section key={sec.title} className="feature-card p-6 sm:p-7 space-y-2">
              <h2 className="text-lg sm:text-xl font-semibold text-[var(--text)]">{sec.title}</h2>
              <p className="text-sm sm:text-[15px] text-[var(--text-2)] leading-relaxed">{sec.text}</p>
            </section>
          ))}
        </div>
      </main>

      <Footer />
    </div>
  );
}
