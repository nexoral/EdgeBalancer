import type { Metadata } from 'next';
import { Nav } from '@/components/landing/Nav';
import { Footer } from '@/components/landing/Footer';
import { CTAButton } from '@/components/landing/CTAButton';

export const metadata: Metadata = {
  title: 'About — EdgeBalancer',
  description:
    'About EdgeBalancer — the no-code control plane for Cloudflare Worker load balancers, API gateways, Edge Ai, and MCP.',
  alternates: { canonical: 'https://edge.nexoral.in/about' },
};

export default function AboutPage() {
  return (
    <div className="min-h-screen bg-[var(--bg)] text-[var(--text)]">
      <Nav />

      <main className="w-full">
        <section className="px-6 sm:px-10 lg:px-16 xl:px-20 py-14 sm:py-20">
          <div className="kicker mb-3">// about</div>
          <h1 className="text-3xl sm:text-5xl lg:text-6xl font-bold tracking-tight leading-[1.05]">
            Your edge, your account<span className="text-[var(--accent)]">.</span>
          </h1>
          <p className="mt-5 text-base sm:text-lg text-[var(--text-2)] max-w-3xl leading-relaxed">
            EdgeBalancer is a control plane that compiles and deploys Cloudflare Worker-based load balancers and API gateways directly into your own Cloudflare account.
          </p>
        </section>

        <section className="border-t border-[var(--line)] px-6 sm:px-10 lg:px-16 xl:px-20 py-16">
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 mb-12">
            {[
              {
                title: 'Control Plane, Not a Proxy',
                desc: 'We generate and deploy Workers to your Cloudflare account. Production traffic flows straight from Cloudflare edge PoPs to your origins — never through EdgeBalancer.',
              },
              {
                title: 'Zero Lock-In',
                desc: 'Every Worker script is visible in your Cloudflare dashboard. Revoke your token or OAuth connection anytime — already-deployed Workers keep serving traffic.',
              },
              {
                title: 'Built for Automation',
                desc: 'Operate via the Next.js dashboard, REST API, Edge Ai (Pro), or the 25-tool OAuth 2.0 + PKCE MCP server.',
              },
            ].map((card) => (
              <div key={card.title} className="feature-card p-6 sm:p-7">
                <h2 className="text-lg font-semibold mb-2">{card.title}</h2>
                <p className="text-sm text-[var(--text-2)] leading-relaxed">{card.desc}</p>
              </div>
            ))}
          </div>

          <div className="feature-card p-8 max-w-4xl space-y-5 text-sm sm:text-base text-[var(--text-2)] leading-relaxed">
            <h2 className="text-xl font-bold text-[var(--text)]">Why we built EdgeBalancer</h2>
            <p>
              Deploying intelligent multi-origin routing on Cloudflare Workers shouldn&apos;t require hand-writing boilerplate Worker code,
              wiring Worker Versions &amp; Deployments APIs, or building Redis rollback locks yourself.
            </p>
            <p>
              EdgeBalancer pairs a Next.js control plane and Fastify TypeScript orchestrator with 7 load-balancing strategies,
              full API gateway policies (JWT, RBAC, caching, canary, traffic shadowing, BFF fan-out, IP CIDR rules, mock routes),
              and immutable Session snapshots for instant rollback.
            </p>
            <p>
              Pricing is transparent and accessible: Free forever (up to 5 balancers), Student&apos;s Support (₹49/mo), and Pro (₹299/mo)
              as one-time INR payments via Cashfree with zero auto-renewal.
            </p>
            <div className="pt-4 flex flex-wrap gap-3">
              <CTAButton />
              <a href="/developers" className="btn btn-ghost btn-sm">Explore API &amp; MCP →</a>
            </div>
          </div>
        </section>
      </main>

      <Footer />
    </div>
  );
}
