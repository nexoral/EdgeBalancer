import Link from 'next/link';
import { Nav } from '@/components/landing/Nav';
import { Footer } from '@/components/landing/Footer';
import { CTAButton } from '@/components/landing/CTAButton';
import { getBlogPost, getAllBlogSlugs } from '@/lib/blogData';
import { notFound } from 'next/navigation';
import type { Metadata } from 'next';

const SITE_URL = 'https://edge.nexoral.in';

export async function generateStaticParams() {
  return getAllBlogSlugs().map((slug) => ({ slug }));
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const post = getBlogPost(slug);
  if (!post) return {};

  return {
    title: post.title,
    description: post.description,
    alternates: { canonical: `${SITE_URL}/blog/${post.slug}` },
    openGraph: {
      title: post.title,
      description: post.description,
      type: 'article',
      publishedTime: post.date,
      modifiedTime: post.updated || post.date,
      url: `${SITE_URL}/blog/${post.slug}`,
      siteName: 'EdgeBalancer',
    },
    twitter: {
      card: 'summary_large_image',
      title: post.title,
      description: post.description,
    },
  };
}

export default async function BlogPostPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const post = getBlogPost(slug);
  if (!post) notFound();

  const articleSchema = {
    '@context': 'https://schema.org',
    '@type': 'Article',
    headline: post.title,
    description: post.description,
    datePublished: post.date,
    dateModified: post.updated || post.date,
    author: { '@type': 'Organization', name: 'EdgeBalancer' },
    publisher: { '@type': 'Organization', name: 'EdgeBalancer' },
    url: `${SITE_URL}/blog/${post.slug}`,
    mainEntityOfPage: { '@type': 'WebPage', '@id': `${SITE_URL}/blog/${post.slug}` },
  };

  const breadcrumbSchema = {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: [
      { '@type': 'ListItem', position: 1, name: 'Home', item: SITE_URL },
      { '@type': 'ListItem', position: 2, name: 'Blog', item: `${SITE_URL}/blog` },
      { '@type': 'ListItem', position: 3, name: post.title, item: `${SITE_URL}/blog/${post.slug}` },
    ],
  };

  return (
    <div className="min-h-screen bg-[var(--bg)] text-[var(--text)]">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(articleSchema) }} />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(breadcrumbSchema) }} />
      <Nav />

      <main className="w-full">
        <article className="max-w-3xl mx-auto px-6 sm:px-10 py-14 sm:py-20">
          <nav className="mb-8 font-mono text-xs text-[var(--text-3)] flex flex-wrap items-center gap-2">
            <Link href="/" className="hover:text-[var(--text)]">Home</Link>
            <span>/</span>
            <Link href="/blog" className="hover:text-[var(--text)]">Blog</Link>
            <span>/</span>
            <span className="text-[var(--text-2)] truncate">{post.title}</span>
          </nav>

          <div className="flex flex-wrap items-center gap-3 mb-5">
            <span className="px-3 py-1 rounded-full bg-[var(--bg-2)] border border-[var(--line)] font-mono text-xs text-[var(--accent)]">
              {post.category}
            </span>
            <span className="font-mono text-xs text-[var(--text-3)]">
              {new Date(post.date).toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' })}
            </span>
            <span className="text-xs text-[var(--text-3)]">·</span>
            <span className="font-mono text-xs text-[var(--text-3)]">{post.readTime} read</span>
          </div>

          <h1 className="text-3xl sm:text-4xl lg:text-5xl font-bold tracking-tight leading-[1.1] mb-5">
            {post.title}
          </h1>
          <p className="text-base sm:text-lg text-[var(--text-2)] leading-relaxed mb-10">
            {post.description}
          </p>

          <div
            className="blog-content text-[15px] sm:text-base leading-[1.8] text-[var(--text-2)]"
            dangerouslySetInnerHTML={{ __html: renderMarkdown(post.content) }}
          />

          <div className="mt-12 pt-6 border-t border-[var(--line)] flex flex-wrap gap-2">
            {post.tags.map((tag) => (
              <span
                key={tag}
                className="px-3 py-1 rounded-full bg-[var(--bg-2)] border border-[var(--line)] font-mono text-xs text-[var(--text-3)]"
              >
                #{tag}
              </span>
            ))}
          </div>

          <div className="feature-card mt-12 p-7 sm:p-8 text-center">
            <h3 className="text-xl sm:text-2xl font-bold mb-2">Ready to deploy at the edge?</h3>
            <p className="text-sm text-[var(--text-2)] mb-6">
              Deploy up to 5 Cloudflare Worker load balancers on the Free plan — no credit card required.
            </p>
            <div className="flex justify-center">
              <CTAButton />
            </div>
          </div>
        </article>
      </main>

      <Footer />

      <style>{`
        .blog-content h2 { font-size: clamp(22px, 3vw, 26px); font-weight: 700; margin-top: 2.25rem; margin-bottom: 0.9rem; letter-spacing: -0.02em; color: var(--text); }
        .blog-content h3 { font-size: clamp(18px, 2.5vw, 20px); font-weight: 600; margin-top: 1.75rem; margin-bottom: 0.7rem; color: var(--text); }
        .blog-content p { margin-bottom: 1rem; }
        .blog-content ul, .blog-content ol { margin-bottom: 1rem; padding-left: 1.5rem; }
        .blog-content li { margin-bottom: 0.5rem; }
        .blog-content code { font-family: var(--mono); font-size: 0.9em; background: var(--bg-2); padding: 2px 6px; border-radius: 4px; color: var(--accent); }
        .blog-content pre { background: var(--bg-2); border: 1px solid var(--line); border-radius: var(--radius); padding: 16px; overflow-x: auto; margin-bottom: 1rem; }
        .blog-content pre code { background: none; padding: 0; color: var(--text-2); }
        .blog-content table { width: 100%; border-collapse: collapse; margin-bottom: 1rem; font-size: 14px; }
        .blog-content th, .blog-content td { padding: 10px 12px; border: 1px solid var(--line); text-align: left; }
        .blog-content th { background: var(--bg-2); font-weight: 600; color: var(--text); }
        .blog-content a { color: var(--accent); text-decoration: underline; }
        .blog-content blockquote { border-left: 3px solid var(--accent); padding-left: 16px; margin: 16px 0; color: var(--text-3); font-style: italic; }
      `}</style>
    </div>
  );
}

/** Minimal markdown -> HTML renderer. */
function renderMarkdown(md: string): string {
  return md
    .replace(/^### (.+)$/gm, '<h3>$1</h3>')
    .replace(/^## (.+)$/gm, '<h2>$1</h2>')
    .replace(/^\*\*(.+?)\*\*$/gm, '<p><strong>$1</strong></p>')
    .replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
    .replace(/`([^`]+)`/g, '<code>$1</code>')
    .replace(/\[([^\]]+)\]\(([^)]+)\)/g, '<a href="$2">$1</a>')
    .replace(/^- (.+)$/gm, '<li>$1</li>')
    .replace(/(<li>.*<\/li>\n?)+/g, (match) => `<ul>${match}</ul>`)
    .replace(/^\| (.+) \|$/gm, (match) => {
      const cells = match.split('|').filter(Boolean).map((c) => c.trim());
      const isHeader = cells.every((c) => /^-+$/.test(c));
      if (isHeader) return '';
      return `<tr>${cells.map((c) => `<td>${c}</td>`).join('')}</tr>`;
    })
    .replace(/(<tr>.*<\/tr>\n?)+/g, (match) => `<table>${match}</table>`)
    .replace(/^(?!<[hulo]|<tr|<table)(.+)$/gm, '<p>$1</p>')
    .replace(/<p>\s*<\/p>/g, '')
    .replace(/\n{2,}/g, '\n');
}
