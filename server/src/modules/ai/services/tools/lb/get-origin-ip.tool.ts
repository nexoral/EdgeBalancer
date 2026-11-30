import { tool } from '@langchain/core/tools';
import { findOwnedLoadBalancer } from './find-owned';
import { fail, ok } from '../shared';
import type { ToolContext } from '../types';

export function getOriginIpTool(ctx: ToolContext) {
  return tool(
    async (input: any) => {
      const id = typeof input?.id === 'string' ? input.id.trim() : '';
      const hostname = typeof input?.hostname === 'string' ? input.hostname.trim() : '';
      if (!id) return fail('Load balancer id is required.');
      if (!hostname) return fail('hostname is required.');

      const lb = await findOwnedLoadBalancer(ctx, id);
      if (!lb) return fail('Load balancer not found.');

      const record = (lb.ipOriginRecords ?? []).find((r) => r.hostname === hostname);
      if (!record) return fail('No IP record found for this hostname.');

      return ok({ hostname: record.hostname, originalUrl: record.originalUrl });
    },
    {
      name: 'get_origin_ip',
      description: 'Look up the original raw IP URL for an auto-converted DNS origin hostname on a load balancer.',
      verboseParsingErrors: true,
      schema: {
        type: 'object',
        properties: {
          id: { type: 'string', description: 'Load balancer id from list_load_balancers.' },
          hostname: { type: 'string', description: 'Auto-converted DNS origin hostname.' },
        },
        required: ['id', 'hostname'],
      },
    },
  );
}
