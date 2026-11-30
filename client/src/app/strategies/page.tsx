import { Icons } from '@/components/shared/Icons';
import { Nav } from '@/components/landing/Nav';
import { Footer } from '@/components/landing/Footer';
import { CTAButton } from '@/components/landing/CTAButton';
import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Routing Strategies — EdgeBalancer',
  description:
    'EdgeBalancer offers 7 load balancing strategies for Cloudflare Workers: round robin, weighted round robin, IP hash, sticky sessions, weighted sticky, failover, and geo-steering.',
  alternates: { canonical: 'https://edge.nexoral.in/strategies' },
};

const STRATEGIES = [
  {
    id: 'round-robin',
    icon: 'Refresh' as const,
    title: 'Round Robin',
    subtitle: 'Equal distribution, zero configuration',
    desc: 'Each incoming request is sent to the next origin server in the list, cycling through all healthy servers in order. Every server gets an equal share of traffic.',
    how: 'The Worker maintains an edge-local rotating cursor. Request 1 goes to Origin A, Request 2 to Origin B, Request 3 to Origin C, and so on within each Cloudflare data center.',
    when: [
      'Origins have identical CPU/RAM capacity',
      'Serving stateless APIs or static content',
      'You want the simplest possible setup',
      'All origins live in the same region',
    ],
    whenNot: ['Origins have unequal capacity', 'You require session stickiness'],
    technical: { overhead: 'Edge-local cursor', complexity: 'Low', failover: 'Health-check skip', sticky: 'No' },
  },
  {
    id: 'weighted-round-robin',
    icon: 'Activity' as const,
    title: 'Weighted Round Robin',
    subtitle: 'Proportional traffic based on server capacity',
    desc: 'Each origin is assigned a numeric weight that determines what share of traffic it receives — matching traffic distribution to your server capacity.',
    how: 'The Worker uses weighted selection across healthy origins based on your configured weights (e.g., 60 / 30 / 10). Distribution converges to the configured ratios over time.',
    when: [
      'Origins have different capacities (e.g., 8GB vs 2GB RAM)',
      'Gradual rollouts (sending 10% traffic to a new node)',
      'Mixing dedicated and smaller standby servers',
    ],
    whenNot: ['All origins are identical (use Round Robin)', 'Strict deterministic order is required'],
    technical: { overhead: 'Weighted random', complexity: 'Low', failover: 'Health-check skip', sticky: 'No' },
  },
  {
    id: 'ip-hash',
    icon: 'Key' as const,
    title: 'IP Hash',
    subtitle: 'Deterministic routing without cookies',
    desc: 'The visitor IP address (CF-Connecting-IP) is hashed to map the same client consistently to the same origin server across browsers, mobile apps, and API clients.',
    how: 'The Worker hashes CF-Connecting-IP and maps the result to an active origin index. If an origin fails health checks, traffic redistributes across remaining healthy origins.',
    when: [
      'Consistent routing needed without HTTP cookies',
      'API consumers or mobile apps that ignore cookies',
      'Origin-local cache warming',
    ],
    whenNot: ['Large user groups behind a single corporate NAT/VPN IP', 'Strict even load across uneven clients'],
    technical: { overhead: 'Deterministic hash', complexity: 'Low', failover: 'Health-check skip', sticky: 'Yes (by IP)' },
  },
  {
    id: 'cookie-sticky',
    icon: 'Link' as const,
    title: 'Cookie Sticky Sessions',
    subtitle: 'Session persistence via httpOnly eb_lb cookie',
    desc: 'The first request picks an origin and sets an httpOnly cookie (eb_lb) so subsequent requests from that visitor stay pinned to the same origin.',
    how: 'On first visit, the Worker chooses an origin and returns Set-Cookie: eb_lb=.... Subsequent requests read eb_lb and route to that origin, automatically re-pinning if the origin becomes unhealthy.',
    when: [
      'Stateful web apps (carts, server-side sessions)',
      'WebSocket connections requiring single-origin affinity',
      'In-memory session stores not shared across nodes',
    ],
    whenNot: ['Fully stateless REST APIs', 'Clients that strip cookies'],
    technical: { overhead: 'Cookie read/set', complexity: 'Medium', failover: 'Re-pins on failure', sticky: 'Yes (eb_lb cookie)' },
  },
  {
    id: 'weighted-cookie-sticky',
    icon: 'Layers' as const,
    title: 'Weighted Sticky Sessions',
    subtitle: 'Capacity-aware distribution with cookie affinity',
    desc: 'Combines weighted initial selection with eb_lb cookie persistence — new visitors land proportionally by server weight and stay pinned for their session.',
    how: 'First request uses weighted selection across healthy origins, then sets the eb_lb cookie. Returning requests follow the cookie unless that origin is marked unhealthy.',
    when: [
      'Stateful apps running on heterogeneous server sizes',
      'Gradual migration to a larger backend fleet',
      'WebSocket or session-heavy workloads on mixed hardware',
    ],
    whenNot: ['Stateless workloads (use Weighted Round Robin)', 'Equal-sized servers (use Cookie Sticky)'],
    technical: { overhead: 'Weighted + cookie', complexity: 'Medium', failover: 'Re-pins on failure', sticky: 'Yes (eb_lb cookie)' },
  },
  {
    id: 'failover',
    icon: 'Shield' as const,
    title: 'Failover',
    subtitle: 'Primary-backup with automatic recovery',
    desc: 'Routes traffic to your primary origin first. On 5xx response, timeout, or connection failure, the Worker automatically retries the next backup origin in priority order.',
    how: 'Requests target the highest-priority healthy origin. If it fails or fails background health probes, traffic shifts to standby backups and automatically returns when the primary recovers.',
    when: [
      'Primary production server with a hot standby backup',
      'Active-passive disaster recovery without slow DNS TTLs',
      'Automatic failback when primary recovers',
    ],
    whenNot: ['You want active-active load sharing across all origins simultaneously'],
    technical: { overhead: 'Retry on failure', complexity: 'Medium', failover: 'Automatic', sticky: 'No' },
  },
  {
    id: 'geo-steering',
    icon: 'Globe' as const,
    title: 'Geographic Steering',
    subtitle: 'Location-aware routing by colo, country, or continent',
    desc: 'Uses Cloudflare edge request metadata (data center colo, country, continent) to route visitors to the nearest regional origin.',
    how: 'The Worker checks colo match first, then country, then continent against your origin geo tags. If no regional match is healthy, it falls back to round-robin across available origins.',
    when: [
      'Multi-region origins (US, EU, APAC)',
      'Data residency / GDPR regional routing',
      'Minimizing round-trip latency for global users',
    ],
    whenNot: ['All origins live in a single data center'],
    technical: { overhead: 'Geo lookup', complexity: 'High', failover: 'Regional fallback', sticky: 'No' },
  },
];

export default function StrategiesPage() {
  return (
    <div className="min-h-screen bg-[var(--bg)] text-[var(--text)]">
      <Nav />

      <main className="w-full">
        {/* Header */}
        <section className="px-6 sm:px-10 lg:px-16 xl:px-20 py-14 sm:py-20">
          <div className="text-xs font-mono uppercase tracking-widest text-[var(--accent)] font-semibold mb-3">
            Routing Algorithms
          </div>
          <h1 className="text-3xl sm:text-5xl lg:text-6xl font-bold tracking-tight leading-[1.05]">
            Seven ways to route traffic
          </h1>
          <p className="mt-5 text-base sm:text-lg text-[var(--text-2)] max-w-3xl leading-relaxed">
            Every strategy runs inside a Cloudflare Worker on your account across 330+ PoPs. Switch strategies anytime with zero-downtime Worker Versions.
          </p>

          {/* Quick Jump Pills */}
          <div className="mt-8 flex flex-wrap gap-2">
            {STRATEGIES.map((s) => (
              <a
                key={s.id}
                href={`#${s.id}`}
                className="px-3 py-1.5 rounded-full border border-[var(--line)] bg-[var(--bg-2)] text-xs font-mono text-[var(--text-2)] hover:border-[var(--accent)] hover:text-[var(--text)] transition-colors"
              >
                {s.title}
              </a>
            ))}
          </div>
        </section>

        {/* Quick Comparison Matrix */}
        <section className="border-t border-[var(--line)] px-6 sm:px-10 lg:px-16 xl:px-20 py-14">
          <h2 className="text-xl sm:text-2xl font-bold tracking-tight mb-6">Strategy comparison</h2>
          <div className="feature-card overflow-x-auto">
            <table className="w-full text-left border-collapse text-sm">
              <thead>
                <tr className="border-b border-[var(--line)] font-mono text-[11px] uppercase tracking-wider text-[var(--text-3)]">
                  <th className="py-3.5 px-4">Strategy</th>
                  <th className="py-3.5 px-4">Mechanism</th>
                  <th className="py-3.5 px-4">Failover</th>
                  <th className="py-3.5 px-4">Stickiness</th>
                  <th className="py-3.5 px-4">Complexity</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--line)]">
                {STRATEGIES.map((s) => (
                  <tr key={s.id} className="hover:bg-[var(--bg-2)]/50 transition-colors">
                    <td className="py-3.5 px-4 font-semibold">
                      <a href={`#${s.id}`} className="text-[var(--accent)] hover:underline">
                        {s.title}
                      </a>
                    </td>
                    <td className="py-3.5 px-4 font-mono text-xs text-[var(--text-2)]">{s.technical.overhead}</td>
                    <td className="py-3.5 px-4 text-xs text-[var(--text-2)]">{s.technical.failover}</td>
                    <td className="py-3.5 px-4 text-xs text-[var(--text-2)]">{s.technical.sticky}</td>
                    <td className="py-3.5 px-4 font-mono text-xs text-[var(--text-3)]">{s.technical.complexity}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        {/* Detailed Strategy Cards */}
        <section className="border-t border-[var(--line)] px-6 sm:px-10 lg:px-16 xl:px-20 py-16 space-y-8">
          {STRATEGIES.map((s) => {
            const Ico = Icons[s.icon];
            return (
              <div key={s.id} id={s.id} className="feature-card p-6 sm:p-8 scroll-mt-24">
                <div className="flex flex-col lg:flex-row lg:items-start lg:justify-between gap-6">
                  <div className="max-w-3xl">
                    <div className="flex items-center gap-3 mb-3">
                      <div className="w-10 h-10 rounded-xl bg-[var(--accent)]/10 border border-[var(--accent)]/25 flex items-center justify-center shrink-0">
                        <Ico size={18} stroke="var(--accent)" />
                      </div>
                      <div>
                        <h3 className="text-xl sm:text-2xl font-bold tracking-tight">{s.title}</h3>
                        <p className="text-xs font-mono text-[var(--accent)]">{s.subtitle}</p>
                      </div>
                    </div>
                    <p className="text-sm sm:text-base text-[var(--text-2)] leading-relaxed mt-3">{s.desc}</p>
                    <div className="mt-4 p-4 rounded-xl bg-[var(--bg-2)]/60 border border-[var(--line)]">
                      <div className="font-mono text-[11px] uppercase tracking-wider text-[var(--text-3)] mb-1">How it works</div>
                      <p className="text-xs sm:text-sm text-[var(--text-2)] leading-relaxed">{s.how}</p>
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-3 lg:w-72 shrink-0">
                    {Object.entries(s.technical).map(([k, v]) => (
                      <div key={k} className="p-3 rounded-xl bg-[var(--bg-2)] border border-[var(--line)]">
                        <div className="font-mono text-[10px] uppercase tracking-wider text-[var(--text-3)]">{k}</div>
                        <div className="text-xs font-semibold text-[var(--text)] mt-1">{v}</div>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="mt-6 pt-6 border-t border-[var(--line)] grid grid-cols-1 md:grid-cols-2 gap-6">
                  <div>
                    <div className="font-mono text-[11px] uppercase tracking-wider text-[var(--green)] font-semibold mb-2">
                      When to use
                    </div>
                    <ul className="space-y-1.5 text-sm text-[var(--text-2)]">
                      {s.when.map((item) => (
                        <li key={item} className="flex items-start gap-2">
                          <span className="text-[var(--green)] mt-0.5">✓</span>
                          <span>{item}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                  <div>
                    <div className="font-mono text-[11px] uppercase tracking-wider text-[var(--text-3)] font-semibold mb-2">
                      When not to use
                    </div>
                    <ul className="space-y-1.5 text-sm text-[var(--text-3)]">
                      {s.whenNot.map((item) => (
                        <li key={item} className="flex items-start gap-2">
                          <span>—</span>
                          <span>{item}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                </div>
              </div>
            );
          })}
        </section>

        {/* Bottom CTA */}
        <section className="border-t border-[var(--line)] px-6 sm:px-10 lg:px-16 xl:px-20 py-16 text-center bg-[var(--surface,var(--bg-1))]/30">
          <h2 className="text-2xl sm:text-4xl font-bold tracking-tight mb-4">Ready to deploy your strategy?</h2>
          <p className="text-sm sm:text-base text-[var(--text-2)] mb-8 max-w-xl mx-auto">
            All 7 routing strategies are included on the Free tier — up to 5 load balancers with no credit card required.
          </p>
          <CTAButton />
        </section>
      </main>

      <Footer />
    </div>
  );
}
