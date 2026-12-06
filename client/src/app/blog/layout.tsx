import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Blog — EdgeBalancer',
  description: 'Guides, tutorials, and deep dives on Cloudflare Workers load balancing, API gateway policies, failover architectures, and edge cost optimization.',
};

export default function BlogLayout({ children }: { children: React.ReactNode }) {
  return children;
}
