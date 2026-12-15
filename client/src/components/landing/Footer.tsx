'use client';

import { useState, useEffect } from 'react';
import Link from 'next/link';
import { BACKEND_URL } from '@/lib/api';

export function Footer() {
  const [status, setStatus] = useState<'ok' | 'down' | 'loading'>('loading');

  useEffect(() => {
    const checkHealth = async () => {
      try {
        const res = await fetch(`${BACKEND_URL}/health`, { signal: AbortSignal.timeout(5000) });
        const data = await res.json();
        setStatus(data.status === 'ok' ? 'ok' : 'down');
      } catch {
        setStatus('down');
      }
    };
    checkHealth();
    const interval = setInterval(checkHealth, 60000);
    return () => clearInterval(interval);
  }, []);

  const statusText = status === 'loading' ? 'checking...' : status === 'ok' ? '● operational' : '● degraded';
  const statusColor = status === 'ok' ? 'var(--green)' : status === 'down' ? 'var(--red)' : 'var(--text-3)';

  return (
    <footer className="w-full border-t border-[var(--line)] bg-[var(--surface,var(--bg-1))]/50 transition-colors">
      <div className="w-full px-6 sm:px-10 lg:px-16 py-12 grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-10">
        <div>
          <div className="font-mono text-sm font-bold text-[var(--text)] tracking-tight">EdgeBalancer</div>
          <div className="text-xs text-[var(--text-3)] mt-2.5 leading-relaxed max-w-sm">
            Control plane for Cloudflare Worker load balancers & API gateways. Deploy across 330+ edge locations in 60 seconds.
          </div>
          <div className="mt-4 font-mono text-xs text-[var(--text-3)] space-y-1.5">
            <div>
              Status: <span style={{ color: statusColor }}>{statusText}</span>
            </div>
            <div>
              Support:{' '}
              <a href="mailto:connect@ankan.in" className="hover:text-[var(--text)] transition-colors">
                connect@ankan.in
              </a>
            </div>
          </div>
        </div>

        <div>
          <div className="font-mono text-xs font-medium text-[var(--text)] mb-3">Product</div>
          <div className="flex flex-col gap-2.5 text-xs text-[var(--text-3)]">
            <Link href="/features" className="hover:text-[var(--text)] transition-colors">Features</Link>
            <Link href="/strategies" className="hover:text-[var(--text)] transition-colors">Strategies</Link>
            <Link href="/pricing" className="hover:text-[var(--text)] transition-colors">Pricing</Link>
            <Link href="/stats" className="hover:text-[var(--text)] transition-colors">Stats</Link>
          </div>
        </div>

        <div>
          <div className="font-mono text-xs font-medium text-[var(--text)] mb-3">Resources</div>
          <div className="flex flex-col gap-2.5 text-xs text-[var(--text-3)]">
            <Link href="/blog" className="hover:text-[var(--text)] transition-colors">Blog</Link>
            <Link href="/testimonials" className="hover:text-[var(--text)] transition-colors">Testimonials</Link>
            <Link href="/faq" className="hover:text-[var(--text)] transition-colors">FAQ</Link>
            <Link href="/about" className="hover:text-[var(--text)] transition-colors">About</Link>
            <Link href="/developers" className="hover:text-[var(--text)] transition-colors">Developers</Link>
            <Link href="/security" className="hover:text-[var(--text)] transition-colors">Security</Link>
            <Link href="/contact" className="hover:text-[var(--text)] transition-colors">Contact Us</Link>
          </div>
        </div>

        <div>
          <div className="font-mono text-xs font-medium text-[var(--text)] mb-3">Legal</div>
          <div className="flex flex-col gap-2.5 text-xs text-[var(--text-3)]">
            <Link href="/terms" className="hover:text-[var(--text)] transition-colors">Terms &amp; Conditions</Link>
            <Link href="/privacy" className="hover:text-[var(--text)] transition-colors">Privacy Policy</Link>
            <Link href="/refund-policy" className="hover:text-[var(--text)] transition-colors">Refund &amp; Cancellation Policy</Link>
            <Link href="/refund" className="hover:text-[var(--text)] transition-colors">Refund</Link>
            <Link href="/cancellation" className="hover:text-[var(--text)] transition-colors">Cancellation</Link>
          </div>
        </div>
      </div>

      <div className="w-full px-6 sm:px-10 lg:px-16 py-4 border-t border-[var(--line)] flex justify-between flex-wrap gap-4 font-mono text-xs text-[var(--text-3)]">
        <div>&copy; 2026 EdgeBalancer · Operated by ANKAN SAHA</div>
        <div>Built on Cloudflare Workers · 330+ PoPs</div>
      </div>
    </footer>
  );
}
