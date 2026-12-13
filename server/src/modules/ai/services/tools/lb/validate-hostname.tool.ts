import { tool } from '@langchain/core/tools';
import type { StructuredToolInterface } from '@langchain/core/tools';
import { getCloudflareCredentialsForUser } from '../../../../loadbalancer/services/credentials.service';
import { assertHostnameAvailable, toHostname } from '../../../../loadbalancer/services/hostname.service';
import { fail, ok } from '../shared';
import type { ToolContext } from '../types';

const MAX_BATCH_HOSTNAMES = 20;

interface HostnameCheckInput {
  domain?: string;
  subdomain?: string;
  zoneId?: string;
}

export function validateHostnameTool(ctx: ToolContext): StructuredToolInterface {
  return tool(
    async ({ hostnames }: { hostnames?: HostnameCheckInput[] }) => {
      const items = Array.isArray(hostnames) ? hostnames : [];
      if (items.length === 0) return fail('Provide at least one entry in hostnames.');
      if (items.length > MAX_BATCH_HOSTNAMES) {
        return fail(`Too many hostnames requested (max ${MAX_BATCH_HOSTNAMES}).`);
      }

      let credentials: { accountId: string; apiToken: string };
      try {
        credentials = await getCloudflareCredentialsForUser(ctx.userId);
      } catch (err: any) {
        return fail(err?.message || 'Cloudflare credentials are not configured for this account.');
      }

      const results = await Promise.all(
        items.map(async (item) => {
          const domain = typeof item?.domain === 'string' ? item.domain.trim() : '';
          const subdomain = typeof item?.subdomain === 'string' && item.subdomain.trim() ? item.subdomain.trim() : undefined;
          const zoneId = typeof item?.zoneId === 'string' && item.zoneId.trim() ? item.zoneId.trim() : undefined;

          if (!domain) {
            return { hostname: '', available: false, error: 'domain is required.' };
          }

          let hostname = subdomain ? `${subdomain}.${domain}` : domain;
          try {
            hostname = toHostname(domain, subdomain);
            await assertHostnameAvailable({
              userId: ctx.userId,
              accountId: credentials.accountId,
              apiToken: credentials.apiToken,
              hostname,
              zoneId,
            });
            return { hostname, available: true };
          } catch (err: any) {
            return {
              hostname,
              available: false,
              error: err?.message || 'Hostname is unavailable.',
            };
          }
        }),
      );

      return ok({ results });
    },
    {
      name: 'validate_hostname',
      description:
        'Pre-check whether one or more domain + optional subdomain combinations are available in parallel before creating load balancers or gateways.',
      verboseParsingErrors: true,
      schema: {
        type: 'object',
        properties: {
          hostnames: {
            type: 'array',
            items: {
              type: 'object',
              properties: {
                domain: { type: 'string', description: 'Root Cloudflare domain (e.g. example.com).' },
                subdomain: { type: 'string', description: 'Optional subdomain (e.g. api).' },
                zoneId: { type: 'string', description: 'Optional Cloudflare zoneId from list_zones.' },
              },
              required: ['domain'],
            },
            description: `One or more hostnames to validate in parallel (max ${MAX_BATCH_HOSTNAMES}).`,
          },
        },
        required: ['hostnames'],
      },
    },
  );
}
