'use client';

import { useState } from 'react';
import { Icons } from '@/components/shared/Icons';

const FLEET_OPTIONS = [1, 3, 5, 10, 20] as const;

export function CostComparisonCard() {
  const [balancerCount, setBalancerCount] = useState<number>(5);

  // AWS ALB base ($0.0225/hr ≈ $16.43/mo) + 2-AZ public IPv4 ($0.01/hr ≈ $7.30/mo) + light LCU ≈ $24/mo per ALB
  const traditionalMonthly = balancerCount * 24;
  const traditionalAnnual = traditionalMonthly * 12;

  const ebPlan =
    balancerCount <= 5
      ? {
          name: 'Free Tier',
          monthlyLabel: '₹0',
          period: '/month',
          subtitle: 'Free forever · up to 5 load balancers & 1 gateway',
          annualNote: '₹0/year (100k req/day free on Cloudflare)',
        }
      : balancerCount <= 10
        ? {
            name: "Student's Support",
            monthlyLabel: '₹49',
            period: '/month',
            subtitle: 'Up to 10 load balancers · 3 gateways · 14-day free trial',
            annualNote: '₹470/year annual · one-time INR payment',
          }
        : {
            name: 'Pro Plan',
            monthlyLabel: '₹299',
            period: '/month',
            subtitle: 'Unlimited load balancers, gateways & 30-tool Edge Ai',
            annualNote: '₹2,870/year annual · one-time INR payment',
          };

  return (
    <div className="feature-card overflow-hidden shadow-[0_24px_70px_rgba(0,0,0,0.12)] dark:shadow-[0_28px_80px_rgba(0,0,0,0.6)] w-full">
      {/* Top Header Strip */}
      <div className="flex items-center justify-between border-b border-[var(--line)] bg-[var(--bg-2)]/70 px-4 py-3 backdrop-blur-md">
        <div className="flex items-center gap-2">
          <div className="w-2.5 h-2.5 rounded-full bg-[var(--green)] shadow-[0_0_8px_var(--green)] animate-pulse" />
          <span className="font-mono text-xs font-semibold text-[var(--text)] tracking-tight">INFRASTRUCTURE COST ANALYSIS</span>
        </div>
        <span className="chip live text-[10px] py-0.5 px-2.5 font-mono">NO IDLE FEES</span>
      </div>

      <div className="p-5 sm:p-6 space-y-6">
        {/* Interactive Balancer Scale Selector */}
        <div className="p-4 rounded-xl border border-[var(--line)] bg-[var(--bg-2)]/60 flex flex-wrap items-center justify-between gap-4">
          <div>
            <div className="text-xs font-mono uppercase tracking-wider text-[var(--text-3)] font-semibold">Fleet Size Comparison</div>
            <div className="text-sm font-semibold text-[var(--text)] mt-0.5">How many load balancers?</div>
          </div>
          <div className="flex flex-wrap items-center gap-1 bg-[var(--bg-1)] p-1 rounded-xl border border-[var(--line)]">
            {FLEET_OPTIONS.map((count) => (
              <button
                key={count}
                type="button"
                onClick={() => setBalancerCount(count)}
                className={`px-2.5 py-1 text-xs font-mono font-semibold rounded-lg transition-all cursor-pointer ${
                  balancerCount === count
                    ? 'bg-[var(--accent)] text-white shadow-xs'
                    : 'text-[var(--text-3)] hover:text-[var(--text)]'
                }`}
              >
                {count}
              </button>
            ))}
          </div>
        </div>

        {/* Side-by-Side Comparison Bento Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          {/* Traditional Cloud LB */}
          <div className="p-4 sm:p-5 rounded-2xl border border-[rgba(255,59,48,0.25)] bg-[rgba(255,59,48,0.03)] flex flex-col justify-between space-y-4">
            <div>
              <div className="flex items-center justify-between gap-2">
                <span className="font-mono text-[11px] uppercase tracking-wider text-[var(--red)] font-semibold">Traditional Cloud LB</span>
                <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-[rgba(255,59,48,0.12)] text-[var(--red)]">AWS ALB / DNS</span>
              </div>
              <div className="mt-3">
                <div className="text-2xl sm:text-3xl font-bold font-mono text-[var(--text)]">
                  ~${traditionalMonthly}<span className="text-xs font-normal text-[var(--text-3)]">/month</span>
                </div>
                <div className="text-xs text-[var(--text-3)] mt-1 font-mono">Billed 24/7 even at zero traffic</div>
              </div>

              <div className="mt-4 pt-4 border-t border-[rgba(255,59,48,0.15)] space-y-2.5 text-xs">
                <div className="flex items-start gap-2 text-[var(--text-2)]">
                  <span className="text-[var(--red)] font-bold">✕</span>
                  <span><strong>~$24/mo base + IPv4</strong> per AWS ALB</span>
                </div>
                <div className="flex items-start gap-2 text-[var(--text-2)]">
                  <span className="text-[var(--red)] font-bold">✕</span>
                  <span>Single-region VPC &amp; target groups</span>
                </div>
                <div className="flex items-start gap-2 text-[var(--text-2)]">
                  <span className="text-[var(--red)] font-bold">✕</span>
                  <span>LCU capacity &amp; bandwidth surcharges</span>
                </div>
                <div className="flex items-start gap-2 text-[var(--text-2)]">
                  <span className="text-[var(--red)] font-bold">✕</span>
                  <span>DNS LBs: $5/balancer + query fees</span>
                </div>
              </div>
            </div>

            <div className="pt-2 text-[11px] font-mono text-[var(--text-3)]">
              1-year baseline: <span className="text-[var(--red)] font-bold">~${traditionalAnnual}/yr</span>
            </div>
          </div>

          {/* EdgeBalancer */}
          <div className="p-4 sm:p-5 rounded-2xl border-2 border-[var(--accent)] bg-[var(--surface,var(--bg-1))] flex flex-col justify-between space-y-4 shadow-md relative overflow-hidden">
            <div className="absolute top-0 right-0 bg-gradient-to-l from-[var(--accent)] to-[var(--green)] text-white text-[9px] font-mono font-bold uppercase tracking-wider px-3 py-1 rounded-bl-xl shadow-xs">
              {ebPlan.name}
            </div>

            <div>
              <div className="flex items-center justify-between">
                <span className="font-mono text-[11px] uppercase tracking-wider text-[var(--accent)] font-semibold">EdgeBalancer</span>
              </div>
              <div className="mt-3">
                <div className="text-2xl sm:text-3xl font-bold font-mono text-[var(--green)]">
                  {ebPlan.monthlyLabel}
                  <span className="text-xs font-normal text-[var(--text-3)]">{ebPlan.period}</span>
                </div>
                <div className="text-xs text-[var(--green)] font-semibold mt-1 font-mono">{ebPlan.subtitle}</div>
              </div>

              <div className="mt-4 pt-4 border-t border-[var(--line)] space-y-2.5 text-xs">
                <div className="flex items-start gap-2 text-[var(--text)] font-medium">
                  <Icons.Check size={14} stroke="var(--green)" className="shrink-0 mt-0.5" />
                  <span><strong>100k req/day free</strong> on Cloudflare Workers</span>
                </div>
                <div className="flex items-start gap-2 text-[var(--text)] font-medium">
                  <Icons.Check size={14} stroke="var(--green)" className="shrink-0 mt-0.5" />
                  <span><strong>330+ Edge PoPs</strong> · V8 isolates (no cold starts)</span>
                </div>
                <div className="flex items-start gap-2 text-[var(--text)] font-medium">
                  <Icons.Check size={14} stroke="var(--green)" className="shrink-0 mt-0.5" />
                  <span><strong>60s deploy</strong> · 7 strategies + API Gateway</span>
                </div>
                <div className="flex items-start gap-2 text-[var(--text)] font-medium">
                  <Icons.Check size={14} stroke="var(--green)" className="shrink-0 mt-0.5" />
                  <span>Zero proxy &amp; zero per-query DNS fees</span>
                </div>
              </div>
            </div>

            <div className="pt-2 text-[11px] font-mono text-[var(--green)] font-semibold">
              {ebPlan.annualNote}
            </div>
          </div>
        </div>

        {/* Callout Banner */}
        <div className="p-4 rounded-xl border border-[var(--line)] bg-[var(--bg-2)]/60 flex items-start gap-3">
          <div className="w-8 h-8 rounded-lg bg-[var(--green-dim)] text-[var(--green)] flex items-center justify-center shrink-0 mt-0.5">
            <Icons.Zap size={16} />
          </div>
          <div>
            <div className="text-xs font-semibold text-[var(--text)] tracking-tight">Stop paying $24+/month per idle cloud balancer</div>
            <div className="text-xs text-[var(--text-2)] mt-1 leading-relaxed">
              Traditional cloud load balancers bill every hour even at zero traffic. EdgeBalancer deploys Workers directly into your Cloudflare account — start at ₹0 for 5 balancers, or unlock unlimited balancers, gateways, and 30-tool Edge Ai at ₹299/month.
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
