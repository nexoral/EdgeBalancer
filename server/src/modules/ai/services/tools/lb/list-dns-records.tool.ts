import { tool } from '@langchain/core/tools';
import type { StructuredToolInterface } from '@langchain/core/tools';
import { CloudflareClient } from '../../../../../services/cloudflareClient';
import { getCloudflareCredentials } from '../../../../../services/credentialsService';
import { fail, ok } from '../shared';
import type { ToolContext } from '../types';

export function listDnsRecordsTool(ctx: ToolContext): StructuredToolInterface {
  return tool(
    async ({ zoneId, name, type }: { zoneId: string; name?: string; type?: string }) => {
      const credentials = await getCloudflareCredentials(ctx.userId);
      if (!credentials) return fail('Cloudflare credentials are not configured for this account.');

      const client = new CloudflareClient(credentials.apiToken);
      try {
        const [dnsRecords, workerDomains, workerRoutes] = await Promise.all([
          client.getDnsRecords(zoneId, { name, type }),
          client.getWorkerDomains(credentials.accountId).catch(() => []),
          client.getWorkerRoutes(zoneId).catch(() => []),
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
          .filter((d: any) => d.zone_id === zoneId && (!name || d.hostname === name))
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

        ctx.log.info(`list_dns_records zone=${zoneId} → ${records.length} record(s)`);
        return ok({ zoneId, records, customDomains, workerRoutes: routes });
      } catch (err: any) {
        return fail(`Failed to list DNS records: ${err?.message || 'unknown error'}`);
      }
    },
    {
      name: 'list_dns_records',
      description: 'List DNS records, Worker custom domains, and Worker routes in a Cloudflare zone to debug hostname conflicts or routing issues.',
      verboseParsingErrors: true,
      schema: {
        type: 'object',
        properties: {
          zoneId: { type: 'string', description: 'Cloudflare zoneId from list_zones' },
          name: { type: 'string', description: 'Optional FQDN filter (e.g. api.example.com)' },
          type: { type: 'string', description: 'Optional DNS record type filter (A, AAAA, CNAME, TXT, etc.)' },
        },
        required: ['zoneId'],
      },
    }
  );
}
