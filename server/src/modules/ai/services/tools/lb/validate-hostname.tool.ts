import { tool } from '@langchain/core/tools';
import { getCloudflareCredentialsForUser } from '../../../../loadbalancer/services/credentials.service';
import { assertHostnameAvailable, toHostname } from '../../../../loadbalancer/services/hostname.service';
import { fail, ok } from '../shared';
import type { ToolContext } from '../types';

export function validateHostnameTool(ctx: ToolContext) {
  return tool(
    async (input: any) => {
      const domain = typeof input?.domain === 'string' ? input.domain.trim() : '';
      const subdomain = typeof input?.subdomain === 'string' ? input.subdomain.trim() : undefined;
      const zoneId = typeof input?.zoneId === 'string' && input.zoneId.trim() ? input.zoneId.trim() : undefined;
      if (!domain) return fail('domain is required.');

      try {
        const hostname = toHostname(domain, subdomain);
        const { accountId, apiToken } = await getCloudflareCredentialsForUser(ctx.userId);
        await assertHostnameAvailable({
          userId: ctx.userId,
          accountId,
          apiToken,
          hostname,
          zoneId,
        });
        return ok({ hostname, available: true });
      } catch (err: any) {
        return ok({ available: false, error: err?.message || 'Hostname is unavailable.' });
      }
    },
    {
      name: 'validate_hostname',
      description: 'Pre-check whether a domain + optional subdomain is available before creating a load balancer or gateway.',
      verboseParsingErrors: true,
      schema: {
        type: 'object',
        properties: {
          domain: { type: 'string', description: 'Root Cloudflare domain (e.g. example.com).' },
          subdomain: { type: 'string', description: 'Optional subdomain (e.g. api).' },
          zoneId: { type: 'string', description: 'Optional Cloudflare zoneId from list_zones.' },
        },
        required: ['domain'],
      },
    },
  );
}
