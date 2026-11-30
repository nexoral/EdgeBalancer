import { Nav } from '@/components/landing/Nav';
import { Footer } from '@/components/landing/Footer';
import { CTAButton } from '@/components/landing/CTAButton';
import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Testimonials — EdgeBalancer',
  description:
    'Honest early-user status for EdgeBalancer — no fabricated quotes, direct founder feedback loop.',
  alternates: { canonical: 'https://edge.nexoral.in/testimonials' },
};

export default function TestimonialsPage() {
  return (
    <div className="min-h-screen bg-[var(--bg)] text-[var(--text)]">
      <Nav />

      <main className="w-full">
        <section className="px-6 sm:px-10 lg:px-16 xl:px-20 py-14 sm:py-20">
          <div className="kicker mb-3">// testimonials</div>
          <h1 className="text-3xl sm:text-5xl lg:text-6xl font-bold tracking-tight leading-[1.05]">
            No fabricated quotes<span className="text-[var(--accent)]">.</span>
          </h1>
          <p className="mt-5 text-base sm:text-lg text-[var(--text-2)] max-w-2xl leading-relaxed">
            EdgeBalancer is an independent engineering project. Rather than inventing fake logos or quotes, we only publish real user feedback.
          </p>
        </section>

        <section className="border-t border-[var(--line)] px-6 sm:px-10 lg:px-16 xl:px-20 py-16">
          <div className="feature-card p-8 sm:p-12 max-w-3xl">
            <div className="font-mono text-xs uppercase tracking-wider text-[var(--accent)] font-bold mb-3">
              Early Builder Feedback Loop
            </div>
            <h2 className="text-2xl font-bold tracking-tight mb-4">
              Tried EdgeBalancer in production or staging?
            </h2>
            <p className="text-sm sm:text-base text-[var(--text-2)] leading-relaxed mb-8">
              If you&apos;ve deployed load balancers, API gateways, or connected EdgeBalancer via MCP and have feedback — what worked well,
              what broke, or what you&apos;d like featured here — send a note directly.
            </p>
            <div className="flex flex-wrap gap-3">
              <CTAButton />
              <a href="mailto:connect@ankan.in?subject=EdgeBalancer%20Feedback" className="btn btn-ghost btn-sm">
                Share feedback →
              </a>
              <a href="/stats" className="btn btn-ghost btn-sm">
                View live platform stats
              </a>
            </div>
          </div>
        </section>
      </main>

      <Footer />
    </div>
  );
}
