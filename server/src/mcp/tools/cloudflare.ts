import { z } from 'zod';
import type { McpServer } from '@modelcontextprotocol/server';
import type { McpUserContext } from '../types';
import { getCloudflareCredentials } from '../../services/credentialsService';
import { CloudflareClient } from '../../services/cloudflareClient';
import { toHostname, assertHostnameAvailable } from '../../modules/loadbalancer/services/hostname.service';
import { searchKnowledgeBase } from '../../config/knowledge';
import { mapWithConcurrency } from '../../modules/ai/services/tools/shared';

const ZONE_CONCURRENCY = 5;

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
      description: 'Pre-check whether one or more domain + optional subdomain combinations are available in parallel before creating load balancers or gateways.',
      inputSchema: {
        hostnames: z.array(
          z.object({
            domain: z.string(),
            subdomain: z.string().optional(),
            zoneId: z.string().optional(),
          }),
        ).min(1).max(20),
      },
    },
    async ({ hostnames }) => {
      const creds = await getCloudflareCredentials(user.userId);
      if (!creds) {
        return text({ error: 'Cloudflare credentials not configured. Please connect your Cloudflare account first.' });
      }

      const results = await Promise.all(
        hostnames.map(async ({ domain, subdomain, zoneId }) => {
          const cleanDomain = domain.trim();
          const cleanSub = subdomain?.trim() || undefined;
          const cleanZoneId = zoneId?.trim() || undefined;
          if (!cleanDomain) return { hostname: '', available: false, error: 'domain is required.' };

          let hostname = cleanSub ? `${cleanSub}.${cleanDomain}` : cleanDomain;
          try {
            hostname = toHostname(cleanDomain, cleanSub);
            await assertHostnameAvailable({
              userId: user.userId,
              accountId: creds.accountId,
              apiToken: creds.apiToken,
              hostname,
              zoneId: cleanZoneId,
            });
            return { hostname, available: true };
          } catch (err: any) {
            return { hostname, available: false, error: err?.message || 'Hostname is unavailable.' };
          }
        }),
      );

      return text({ results });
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

  server.registerTool(
    'list_dns_records',
    {
      description: 'List DNS records, Worker custom domains, and Worker routes for one or more Cloudflare zones in parallel.',
      inputSchema: {
        zoneIds: z.array(z.string()).min(1).max(20),
        name: z.string().optional(),
        type: z.string().optional(),
      },
    },
    async ({ zoneIds, name, type }) => {
      const requested = [...new Set(zoneIds.map((z) => z.trim()).filter(Boolean))];
      if (requested.length === 0) return text({ error: 'Provide at least one zoneId in zoneIds.' });

      const creds = await getCloudflareCredentials(user.userId);
      if (!creds) return text({ error: 'Cloudflare credentials not configured.' });
      const client = new CloudflareClient(creds.apiToken);

      try {
        // Account-level endpoint: fetch once across all requested zones.
        const workerDomains = await client.getWorkerDomains(creds.accountId).catch(() => []);

        const results = await mapWithConcurrency(
          requested,
          ZONE_CONCURRENCY,
          async (zoneId) => {
            try {
              const [dnsRecords, workerRoutes] = await Promise.all([
                client.getDnsRecords(zoneId, { name, type }),
                client.getWorkerRoutes(zoneId).catch(() => []),
              ]);
              return {
                zoneId,
                records: dnsRecords.map((r: any) => ({
                  id: r.id,
                  type: r.type,
                  name: r.name,
                  content: r.content,
                  proxied: !!r.proxied,
                  ttl: r.ttl,
                })),
                customDomains: workerDomains
                  .filter((d: any) => d.zone_id === zoneId && (!name || d.hostname === name))
                  .map((d: any) => ({ id: d.id, hostname: d.hostname, service: d.service, environment: d.environment })),
                workerRoutes: workerRoutes
                  .filter((r: any) => !name || String(r.pattern ?? '').includes(name))
                  .map((r: any) => ({ id: r.id, pattern: r.pattern, script: r.script ?? null })),
              };
            } catch (err: any) {
              return { zoneId, error: err?.message || 'Failed to list DNS records.' };
            }
          },
        );

        return text({ results });
      } catch (err: any) {
        return text({ error: err?.message || 'Failed to list DNS records.' });
      }
    },
  );
}
