'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/contexts/AuthContext';
import { Logo } from '@/components/shared/Logo';
import { Icons } from '@/components/shared/Icons';

export function Nav() {
  const router = useRouter();
  const { user, loading } = useAuth();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  return (
    <nav className="sticky top-0 z-50 w-full border-b border-[var(--line)] bg-[var(--glass)] backdrop-blur-2xl transition-colors duration-200">
      <div className="w-full flex items-center justify-between gap-3 px-4 sm:px-10 lg:px-16 py-3.5">
        <Link href="/" className="flex shrink-0 items-center transition-opacity hover:opacity-90">
          <Logo />
        </Link>

        {/* Desktop Links */}
        <div className="hidden md:flex items-center gap-8 text-[13px] font-medium text-[var(--text-2)]">
          <Link href="/features" className="transition-colors hover:text-[var(--text)]">Features</Link>
          <Link href="/strategies" className="transition-colors hover:text-[var(--text)]">Strategies</Link>
          <Link href="/pricing" className="transition-colors hover:text-[var(--text)]">Pricing</Link>
          <Link href="/stats" className="transition-colors hover:text-[var(--text)]">Stats</Link>
          <Link href="/blog" className="transition-colors hover:text-[var(--text)]">Blog</Link>
          <Link href="/faq" className="transition-colors hover:text-[var(--text)]">FAQ</Link>
        </div>

        {/* Action Buttons */}
        <div className="flex shrink-0 items-center gap-2 sm:gap-3">
          {!loading && (
            <div className="hidden sm:flex items-center gap-2 sm:gap-3">
              {user ? (
                <button
                  className="btn btn-primary btn-sm"
                  onClick={() => router.push('/overview')}
                >
                  <span>Overview</span>
                  <Icons.Arrow size={14} />
                </button>
              ) : (
                <>
                  <Link
                    href="/login"
                    className="whitespace-nowrap px-2.5 py-1.5 text-[13px] font-medium text-[var(--text-2)] hover:text-[var(--text)] transition-colors"
                  >
                    Sign in
                  </Link>
                  <button
                    className="btn btn-primary btn-sm"
                    onClick={() => router.push('/login')}
                  >
                    <span>Get started</span>
                    <Icons.Arrow size={14} />
                  </button>
                </>
              )}
            </div>
          )}

          {/* Mobile hamburger toggle */}
          <button
            onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
            className="flex md:hidden shrink-0 h-8 w-8 items-center justify-center rounded-lg text-[var(--text-2)] hover:bg-[var(--bg-2)] hover:text-[var(--text)] active:scale-95 transition-[color,background-color,transform]"
            aria-label="Toggle navigation"
          >
            {mobileMenuOpen ? <Icons.X size={18} /> : <Icons.Menu size={18} />}
          </button>
        </div>
      </div>

      {/* Mobile Menu Dropdown */}
      {mobileMenuOpen && (
        <div className="md:hidden border-t border-[var(--line)] bg-[var(--surface-elevated,var(--bg-1))] px-4 py-4 space-y-1 backdrop-blur-2xl shadow-lg">
          <Link href="/features" onClick={() => setMobileMenuOpen(false)} className="block py-2 text-sm font-medium text-[var(--text-2)] hover:text-[var(--text)]">Features</Link>
          <Link href="/strategies" onClick={() => setMobileMenuOpen(false)} className="block py-2 text-sm font-medium text-[var(--text-2)] hover:text-[var(--text)]">Strategies</Link>
          <Link href="/pricing" onClick={() => setMobileMenuOpen(false)} className="block py-2 text-sm font-medium text-[var(--text-2)] hover:text-[var(--text)]">Pricing</Link>
          <Link href="/stats" onClick={() => setMobileMenuOpen(false)} className="block py-2 text-sm font-medium text-[var(--text-2)] hover:text-[var(--text)]">Stats</Link>
          <Link href="/blog" onClick={() => setMobileMenuOpen(false)} className="block py-2 text-sm font-medium text-[var(--text-2)] hover:text-[var(--text)]">Blog</Link>
          <Link href="/faq" onClick={() => setMobileMenuOpen(false)} className="block py-2 text-sm font-medium text-[var(--text-2)] hover:text-[var(--text)]">FAQ</Link>

          {!loading && (
            <div className="sm:hidden pt-3 mt-2 border-t border-[var(--line)] flex flex-col gap-2">
              {user ? (
                <button
                  className="btn btn-primary btn-sm w-full"
                  onClick={() => {
                    setMobileMenuOpen(false);
                    router.push('/overview');
                  }}
                >
                  <span>Overview</span>
                  <Icons.Arrow size={14} />
                </button>
              ) : (
                <>
                  <Link
                    href="/login"
                    onClick={() => setMobileMenuOpen(false)}
                    className="btn btn-ghost btn-sm w-full"
                  >
                    Sign in
                  </Link>
                  <button
                    className="btn btn-primary btn-sm w-full"
                    onClick={() => {
                      setMobileMenuOpen(false);
                      router.push('/login');
                    }}
                  >
                    <span>Get started</span>
                    <Icons.Arrow size={14} />
                  </button>
                </>
              )}
            </div>
          )}
        </div>
      )}
    </nav>
  );
}
