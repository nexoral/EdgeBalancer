import { Nav } from '@/components/landing/Nav';
import { Footer } from '@/components/landing/Footer';
import { Icons } from '@/components/shared/Icons';
import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Contact — EdgeBalancer',
  description:
    'Get in touch with EdgeBalancer for technical support, billing help, feedback, or responsible security disclosure.',
  alternates: { canonical: 'https://edge.nexoral.in/contact' },
};

export default function ContactPage() {
  return (
    <div className="min-h-screen bg-[var(--bg)] text-[var(--text)]">
      <Nav />

      <main className="w-full">
        <section className="px-6 sm:px-10 lg:px-16 xl:px-20 py-14 sm:py-20">
          <div className="kicker mb-3">// contact</div>
          <h1 className="text-3xl sm:text-5xl lg:text-6xl font-bold tracking-tight leading-[1.05]">
            Get in touch<span className="text-[var(--accent)]">.</span>
          </h1>
          <p className="mt-5 text-base sm:text-lg text-[var(--text-2)] max-w-2xl leading-relaxed">
            Questions about Cloudflare Worker deployment, Cashfree billing, or MCP setup? Reach out directly — we typically reply within 24 hours.
          </p>
        </section>

        <section className="border-t border-[var(--line)] px-6 sm:px-10 lg:px-16 xl:px-20 py-14 sm:py-20">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6 max-w-4xl">
            <div className="feature-card feature-card-lift p-7 flex flex-col justify-between">
              <div>
                <div className="w-11 h-11 rounded-xl bg-[var(--accent)]/10 border border-[var(--accent)]/25 flex items-center justify-center mb-5">
                  <Icons.Server size={20} stroke="var(--accent)" />
                </div>
                <h2 className="text-xl font-bold mb-2">Support &amp; General Inquiries</h2>
                <p className="text-sm text-[var(--text-2)] leading-relaxed mb-6">
                  Account questions, Cashfree billing/refund requests, feature suggestions, or bug reports.
                </p>
              </div>
              <a href="mailto:connect@ankan.in" className="btn btn-primary btn-sm self-start">
                connect@ankan.in
              </a>
            </div>

            <div className="feature-card feature-card-lift p-7 flex flex-col justify-between">
              <div>
                <div className="w-11 h-11 rounded-xl bg-[var(--accent)]/10 border border-[var(--accent)]/25 flex items-center justify-center mb-5">
                  <Icons.Shield size={20} stroke="var(--accent)" />
                </div>
                <h2 className="text-xl font-bold mb-2">Security Reports</h2>
                <p className="text-sm text-[var(--text-2)] leading-relaxed mb-6">
                  Found a vulnerability or auth/token handling issue? Report it responsibly with reproduction details.
                </p>
              </div>
              <a
                href="mailto:connect@ankan.in?subject=Security%20Vulnerability%20Report"
                className="btn btn-ghost btn-sm self-start"
              >
                Report vulnerability →
              </a>
            </div>
          </div>

          <div className="feature-card p-6 mt-8 max-w-4xl flex flex-wrap items-center justify-between gap-4">
            <div>
              <h3 className="text-base font-semibold">DPDP Grievance Officer &amp; Compliance</h3>
              <p className="text-xs text-[var(--text-3)] mt-1">
                Ankan Saha (Founder) · Near Daluabari Bazar, Daluabari, Nadia, West Bengal, 741504 · Response within 48 hours
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              <a href="/privacy" className="btn btn-ghost btn-sm">Privacy</a>
              <a href="/terms" className="btn btn-ghost btn-sm">Terms</a>
              <a href="/refund" className="btn btn-ghost btn-sm">Refund</a>
              <a href="/cancellation" className="btn btn-ghost btn-sm">Cancellation</a>
            </div>
          </div>
        </section>
      </main>

      <Footer />
    </div>
  );
}
