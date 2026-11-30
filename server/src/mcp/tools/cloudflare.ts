import { z } from 'zod';
import type { McpServer } from '@modelcontextprotocol/server';
import type { McpUserContext } from '../types';
import { getCloudflareCredentials } from '../../services/credentialsService';
import { CloudflareClient } from '../../services/cloudflareClient';
import { toHostname, assertHostnameAvailable } from '../../modules/loadbalancer/services/hostname.service';
import { searchKnowledgeBase } from '../../config/knowledge';

const text = (data: unknown) => ({ content: [{ type: 'text' as const, text: JSON.stringify(data) }] });

export function registerCloudflareTools(server: McpServer, user: McpUserContext) {
  server.registerTool(
    'list_zones',
    {
      description: 'List Cloudflare zones in the user\'s account. Use the zone id when creating or updating load balancers and gateways.',
      inputSchema: {},
    },
    async () => {
      const creds = await getCloudflareCredentials(user.userId);
      if (!creds) {
        return { content: [{ type: 'text' as const, text: JSON.stringify({ error: 'Cloudflare credentials not configured. Please connect your Cloudflare account first.' }) }] };
      }

      const client = new CloudflareClient(creds.apiToken);
      const response = await client.getZones(creds.accountId);

      return {
        content: [{
          type: 'text' as const,
          text: JSON.stringify({
            zones: (response.result as any[]).map((zone: any) => ({
              id: zone.id,
              name: zone.name,
              status: zone.status,
              nameServers: zone.name_servers,
            })),
          }),
        }],
      };
    },
  );

  server.registerTool(
    'validate_hostname',
    {
      description: 'Pre-check whether a domain + optional subdomain is available before creating a load balancer or gateway.',
      inputSchema: {
        domain: z.string(),
        subdomain: z.string().optional(),
        zoneId: z.string().optional(),
      },
    },
    async ({ domain, subdomain, zoneId }) => {
      try {
        const creds = await getCloudflareCredentials(user.userId);
        if (!creds) {
          return text({ error: 'Cloudflare credentials not configured. Please connect your Cloudflare account first.' });
        }
        const hostname = toHostname(domain, subdomain);
        await assertHostnameAvailable({
          userId: user.userId,
          accountId: creds.accountId,
          apiToken: creds.apiToken,
          hostname,
          zoneId,
        });
        return text({ hostname, available: true });
      } catch (err: any) {
        return text({ available: false, error: err?.message || 'Hostname is unavailable.' });
      }
    },
  );

  server.registerTool(
    'search_knowledge_base',
    {
      description: 'Search EdgeBalancer documentation (architecture, strategies, plans/quotas, SSL, error codes).',
      inputSchema: {
        query: z.string(),
        limit: z.number().int().min(1).max(10).optional(),
      },
    },
    async ({ query, limit = 5 }) => {
      const q = query.trim();
      if (!q) return text({ error: 'A search query is required.' });
      const results = await searchKnowledgeBase(q, { limit });
      return text({ results });
    },
  );
}
