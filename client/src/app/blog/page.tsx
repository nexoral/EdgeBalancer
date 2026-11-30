'use client';

import { useState, useEffect, useRef, useCallback } from 'react';
import { Nav } from '@/components/landing/Nav';
import { Footer } from '@/components/landing/Footer';
import { blogPosts, BLOG_CATEGORIES } from '@/lib/blogData';

const POSTS_PER_PAGE = 9;

export default function BlogPage() {
  const [visibleCount, setVisibleCount] = useState(POSTS_PER_PAGE);
  const [activeCategory, setActiveCategory] = useState('All');
  const loaderRef = useRef<HTMLDivElement>(null);

  const filtered = activeCategory === 'All'
    ? blogPosts
    : blogPosts.filter((p) => p.category === activeCategory);

  const visible = filtered.slice(0, visibleCount);
  const hasMore = visibleCount < filtered.length;

  const loadMore = useCallback(() => {
    setVisibleCount((prev) => Math.min(prev + POSTS_PER_PAGE, filtered.length));
  }, [filtered.length]);

  useEffect(() => {
    if (!loaderRef.current || !hasMore) return;
    const observer = new IntersectionObserver(
      (entries) => { if (entries[0].isIntersecting) loadMore(); },
      { rootMargin: '200px' }
    );
    observer.observe(loaderRef.current);
    return () => observer.disconnect();
  }, [loadMore, hasMore]);

  useEffect(() => {
    setVisibleCount(POSTS_PER_PAGE);
  }, [activeCategory]);

  return (
    <div className="min-h-screen bg-[var(--bg)] text-[var(--text)]">
      <Nav />

      <main className="w-full">
        {/* Header */}
        <section className="px-6 sm:px-10 lg:px-16 xl:px-20 py-14 sm:py-20">
          <div className="kicker mb-3">// blog</div>
          <h1 className="text-3xl sm:text-5xl lg:text-6xl font-bold tracking-tight leading-[1.05]">
            Guides &amp; tutorials<span className="text-[var(--accent)]">.</span>
          </h1>
          <p className="mt-5 text-base sm:text-lg text-[var(--text-2)] max-w-2xl leading-relaxed">
            Deep dives on Cloudflare Workers load balancing, API gateway policies, failover architectures, and edge cost optimization.
          </p>
          <p className="mt-3 font-mono text-xs text-[var(--text-3)]">
            {filtered.length} article{filtered.length !== 1 ? 's' : ''}
          </p>
        </section>

        {/* Category Filters */}
        <section className="border-t border-[var(--line)] px-6 sm:px-10 lg:px-16 xl:px-20 py-6 flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => setActiveCategory('All')}
            className={`px-3.5 py-1.5 rounded-full text-xs font-mono transition-colors cursor-pointer ${
              activeCategory === 'All'
                ? 'bg-[var(--accent)] text-white font-semibold'
                : 'bg-[var(--bg-2)] border border-[var(--line)] text-[var(--text-3)] hover:text-[var(--text)]'
            }`}
          >
            All ({blogPosts.length})
          </button>
          {BLOG_CATEGORIES.map((cat) => {
            const count = blogPosts.filter((p) => p.category === cat).length;
            return (
              <button
                type="button"
                key={cat}
                onClick={() => setActiveCategory(cat)}
                className={`px-3.5 py-1.5 rounded-full text-xs font-mono transition-colors cursor-pointer ${
                  activeCategory === cat
                    ? 'bg-[var(--accent)] text-white font-semibold'
                    : 'bg-[var(--bg-2)] border border-[var(--line)] text-[var(--text-3)] hover:text-[var(--text)]'
                }`}
              >
                {cat} ({count})
              </button>
            );
          })}
        </section>

        {/* Articles Grid */}
        <section className="border-t border-[var(--line)] px-6 sm:px-10 lg:px-16 xl:px-20 py-14 sm:py-20">
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {visible.map((post) => (
              <a
                key={post.slug}
                href={`/blog/${post.slug}`}
                className="feature-card feature-card-lift p-6 flex flex-col justify-between group"
              >
                <div>
                  <div className="flex flex-wrap items-center gap-2 mb-4">
                    <span className="px-2.5 py-0.5 rounded-full bg-[var(--bg-2)] border border-[var(--line)] font-mono text-[11px] text-[var(--accent)]">
                      {post.category}
                    </span>
                    <span className="font-mono text-xs text-[var(--text-3)]">{post.readTime}</span>
                    <span className="text-xs text-[var(--text-3)]">
                      {new Date(post.date).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}
                    </span>
                  </div>

                  <h2 className="text-lg font-bold tracking-tight leading-snug text-[var(--text)] group-hover:text-[var(--accent)] transition-colors mb-2.5">
                    {post.title}
                  </h2>
                  <p className="text-sm text-[var(--text-2)] leading-relaxed line-clamp-3">
                    {post.description}
                  </p>
                </div>

                <div className="mt-6 pt-4 border-t border-[var(--line)] flex items-center justify-between gap-2">
                  <div className="flex flex-wrap gap-2">
                    {post.tags.slice(0, 2).map((tag) => (
                      <span key={tag} className="font-mono text-[11px] text-[var(--text-3)]">#{tag}</span>
                    ))}
                  </div>
                  <span className="text-xs font-mono font-semibold text-[var(--accent)] shrink-0">Read →</span>
                </div>
              </a>
            ))}
          </div>

          {hasMore && (
            <div ref={loaderRef} className="py-10 flex justify-center">
              <div className="w-7 h-7 rounded-full border-2 border-[var(--line)] border-t-[var(--accent)] animate-spin" />
            </div>
          )}

          {!hasMore && visible.length > 0 && (
            <div className="text-center pt-10 font-mono text-xs text-[var(--text-3)]">
              All {filtered.length} articles shown
            </div>
          )}
        </section>
      </main>

      <Footer />
    </div>
  );
}
