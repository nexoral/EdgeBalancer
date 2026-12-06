'use client';

import { useState } from 'react';
import { CTAButton } from '@/components/landing/CTAButton';

export function PricingCards() {
  const [annual, setAnnual] = useState(false);

  const plans = [
    {
      name: 'Free',
      price: '₹0',
      period: 'forever',
      subnote: 'No credit card required',
      description: 'Run real production sites and test all 7 routing strategies.',
      highlighted: false,
      features: [
        'Up to 5 load balancers',
        '1 API Gateway (5 routes, 1 rate-limit rule)',
        '3 header rules, 5 IP rules, 2 mock routes',
        '1 schema rule & 1 body-shaping rule',
        'All 7 traffic strategies',
        'Active Health Checks (up to 2 LBs)',
        'Pause / resume & immutable session rollback',
        'MCP Server access (26 tools, OAuth 2.0 + PKCE)',
      ],
    },
    {
      name: "Student's Support",
      price: annual ? '₹470' : '₹49',
      period: annual ? '/year' : '/month',
      subnote: annual ? '365 days · ₹39/mo effective (save 20%)' : '30 days · 14-day free trial available',
      description: 'For students, solo builders, and indie projects.',
      highlighted: true,
      badge: '14-Day Free Trial',
      features: [
        'Up to 10 load balancers',
        'Up to 3 API Gateways (20 routes each)',
        '5 rate-limit, 10 header, 20 IP, 10 mock rules',
        '5 RBAC, 5 schema & 5 body-shaping rules',
        'JWT Auth (HS256/384/512) & Edge Micro-Caching',
        'Identity rate limiting (X-API-Key / JWT)',
        'Active Health Checks (up to 5 LBs)',
        'Cloudflare analytics, script download & Smart Placement',
      ],
    },
    {
      name: 'Pro',
      price: annual ? '₹2,870' : '₹299',
      period: annual ? '/year' : '/month',
      subnote: annual ? '365 days · ₹239/mo effective (save 20%)' : '30 days · one-time payment',
      description: 'For teams, multi-service gateways, and Edge AI automation.',
      highlighted: false,
      badge: 'Full Access',
      features: [
        'Unlimited load balancers & API Gateways',
        'Unlimited health checks, routes & all rule quotas',
        'Autonomous Edge Ai (30 tools, SSE + RCA)',
        'BFF Multi-Upstream Fan-Out & Aggregation',
        'Canary Rollouts & Async Traffic Shadowing',
        'Downstream Header Injection & JWT RBAC',
        'Cloudflare analytics, script download & Smart Placement',
        'Priority MCP + REST control plane access',
      ],
    },
  ];

  return (
    <div>
      {/* Billing Toggle */}
      <div className="flex items-center justify-center sm:justify-start gap-3 mb-10">
        <div className="inline-flex items-center p-1 rounded-xl border border-[var(--line)] bg-[var(--bg-2)]">
          <button
            type="button"
            onClick={() => setAnnual(false)}
            className={`px-4 py-1.5 rounded-lg text-xs font-mono font-semibold transition-all cursor-pointer ${
              !annual ? 'bg-[var(--accent)] text-white shadow-xs' : 'text-[var(--text-3)] hover:text-[var(--text)]'
            }`}
          >
            Monthly (30 days)
          </button>
          <button
            type="button"
            onClick={() => setAnnual(true)}
            className={`px-4 py-1.5 rounded-lg text-xs font-mono font-semibold transition-all cursor-pointer ${
              annual ? 'bg-[var(--accent)] text-white shadow-xs' : 'text-[var(--text-3)] hover:text-[var(--text)]'
            }`}
          >
            Annual (365 days · Save 20%)
          </button>
        </div>
      </div>

      {/* Cards Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 sm:gap-8">
        {plans.map((plan) => (
          <div
            key={plan.name}
            className={`feature-card feature-card-lift p-7 sm:p-8 flex flex-col justify-between relative overflow-hidden ${
              plan.highlighted ? 'border-2 border-[var(--accent)] shadow-lg' : ''
            }`}
          >
            <div>
              <div className="flex items-center justify-between gap-2 mb-3">
                <span className="kicker">{plan.name}</span>
                {plan.badge && (
                  <span className="font-mono text-[10px] uppercase tracking-wider px-2.5 py-0.5 rounded-full bg-[var(--accent)]/10 text-[var(--accent)] border border-[var(--accent)]/30">
                    {plan.badge}
                  </span>
                )}
              </div>

              <div className="flex items-baseline gap-1.5 mt-2">
                <span className="text-4xl sm:text-5xl font-bold tracking-tight text-[var(--text)]">{plan.price}</span>
                <span className="text-sm font-mono text-[var(--text-3)]">{plan.period}</span>
              </div>
              <div className="text-xs font-mono text-[var(--text-3)] mt-1.5">{plan.subnote}</div>
              <p className="text-sm text-[var(--text-2)] mt-4 leading-relaxed">{plan.description}</p>

              <div className="mt-6 pt-6 border-t border-[var(--line)] space-y-3 text-sm text-[var(--text-2)]">
                {plan.features.map((f) => (
                  <div key={f} className="flex items-start gap-2.5">
                    <span className="text-[var(--accent)] font-bold mt-0.5">✓</span>
                    <span>{f}</span>
                  </div>
                ))}
              </div>
            </div>

            <div className="mt-8 pt-6 border-t border-[var(--line)]">
              <CTAButton label={plan.name === 'Pro' ? 'Get started' : undefined} />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
