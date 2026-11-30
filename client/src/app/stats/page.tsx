import type { Metadata } from 'next';
import { Nav } from '@/components/landing/Nav';
import { Footer } from '@/components/landing/Footer';
import { CTAButton } from '@/components/landing/CTAButton';
import { StatsClient } from './StatsClient';

export const metadata: Metadata = {
  title: 'Live Stats — EdgeBalancer',
  description:
    'Live EdgeBalancer platform counts — users, load balancers, API gateways, and configured origins.',
  alternates: { canonical: 'https://edge.nexoral.in/stats' },
};

export default function StatsPage() {
  return (
    <div className="min-h-screen bg-[var(--bg)] text-[var(--text)]">
      <Nav />

      <main className="w-full">
        <section className="px-6 sm:px-10 lg:px-16 xl:px-20 py-14 sm:py-20">
          <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full border border-[var(--line)] bg-[var(--bg-2)] text-xs font-mono text-[var(--text-2)] mb-6">
            <span className="w-2 h-2 rounded-full bg-[var(--green)] shadow-[0_0_8px_var(--green)] animate-pulse" />
            <span>Live platform telemetry · GET /api/stats/public</span>
          </div>

          <h1 className="text-3xl sm:text-5xl lg:text-6xl font-bold tracking-tight leading-[1.05]">
            EdgeBalancer at a glance<span className="text-[var(--accent)]">.</span>
          </h1>
          <p className="mt-5 text-base sm:text-lg text-[var(--text-2)] max-w-2xl leading-relaxed">
            Real aggregate counts fetched directly from our production MongoDB control plane — users, deployed load balancers,
            API gateways, and backend origins/upstreams.
          </p>
        </section>

        <section className="border-t border-[var(--line)] px-6 sm:px-10 lg:px-16 xl:px-20 py-14 sm:py-20">
          <StatsClient />
        </section>

        <section className="border-t border-[var(--line)] px-6 sm:px-10 lg:px-16 xl:px-20 py-16 text-center bg-[var(--surface,var(--bg-1))]/30">
          <h2 className="text-2xl sm:text-4xl font-bold tracking-tight mb-3">Deploy your own in 60 seconds</h2>
          <p className="text-sm sm:text-base text-[var(--text-2)] mb-8 max-w-lg mx-auto">
            Your Workers run in your Cloudflare account. View per-balancer request analytics inside the dashboard.
          </p>
          <CTAButton />
        </section>
      </main>

      <Footer />
    </div>
  );
}
