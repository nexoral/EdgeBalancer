import { tool } from '@langchain/core/tools';
import type { StructuredToolInterface } from '@langchain/core/tools';
import { CloudflareClient } from '../../../../../services/cloudflareClient';
import { getCloudflareCredentials } from '../../../../../services/credentialsService';
import { fail, mapWithConcurrency, ok } from '../shared';
import type { ToolContext } from '../types';

const MAX_BATCH_ZONES = 20;
const ZONE_CONCURRENCY = 5;

export function listDnsRecordsTool(ctx: ToolContext): StructuredToolInterface {
  return tool(
    async ({ zoneIds, name, type }: { zoneIds: string[]; name?: string; type?: string }) => {
      const requested = Array.isArray(zoneIds)
        ? [...new Set(zoneIds.map((z) => String(z).trim()).filter(Boolean))]
        : [];

      if (requested.length === 0) return fail('Provide at least one zoneId in zoneIds.');
      if (requested.length > MAX_BATCH_ZONES) {
        return fail(`Too many zones requested (max ${MAX_BATCH_ZONES}).`);
      }

      const credentials = await getCloudflareCredentials(ctx.userId);
      if (!credentials) return fail('Cloudflare credentials are not configured for this account.');

      const client = new CloudflareClient(credentials.apiToken);

      try {
        // Account-level endpoint: fetch once across all requested zones.
        const workerDomains = await client.getWorkerDomains(credentials.accountId).catch(() => []);

        const results = await mapWithConcurrency(
          requested,
          ZONE_CONCURRENCY,
          async (targetZoneId) => {
            try {
              const [dnsRecords, workerRoutes] = await Promise.all([
                client.getDnsRecords(targetZoneId, { name, type }),
                client.getWorkerRoutes(targetZoneId).catch(() => []),
              ]);

              const records = dnsRecords.map((r: any) => ({
                id: r.id,
                type: r.type,
                name: r.name,
                content: r.content,
                proxied: !!r.proxied,
                ttl: r.ttl,
              }));

              const customDomains = workerDomains
                .filter((d: any) => d.zone_id === targetZoneId && (!name || d.hostname === name))
                .map((d: any) => ({
                  id: d.id,
                  hostname: d.hostname,
                  service: d.service,
                  environment: d.environment,
                }));

              const routes = workerRoutes
                .filter((r: any) => !name || String(r.pattern ?? '').includes(name))
                .map((r: any) => ({
                  id: r.id,
                  pattern: r.pattern,
                  script: r.script ?? null,
                }));

              ctx.log.info(`list_dns_records zone=${targetZoneId} → ${records.length} record(s)`);
              return { zoneId: targetZoneId, records, customDomains, workerRoutes: routes };
            } catch (err: any) {
              return { zoneId: targetZoneId, error: err?.message || 'Failed to list DNS records' };
            }
          },
        );

        return ok({ results });
      } catch (err: any) {
        return fail(`Failed to list DNS records: ${err?.message || 'unknown error'}`);
      }
    },
    {
      name: 'list_dns_records',
      description:
        'List DNS records, Worker custom domains, and Worker routes for one or more Cloudflare zones in parallel.',
      verboseParsingErrors: true,
      schema: {
        type: 'object',
        properties: {
          zoneIds: {
            type: 'array',
            items: { type: 'string' },
            description: `One or more Cloudflare zoneIds from list_zones (max ${MAX_BATCH_ZONES}).`,
          },
          name: { type: 'string', description: 'Optional FQDN filter (e.g. api.example.com)' },
          type: { type: 'string', description: 'Optional DNS record type filter (A, AAAA, CNAME, TXT, etc.)' },
        },
        required: ['zoneIds'],
      },
    }
  );
}
