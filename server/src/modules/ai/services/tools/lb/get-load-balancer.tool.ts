import { tool } from '@langchain/core/tools';
import { formatLoadBalancer } from '../../../../loadbalancer/services/formatter.service';
import { findOwnedLoadBalancer } from './find-owned';
import { fail, ok } from '../shared';
import type { ToolContext } from '../types';

export function getLoadBalancerTool(ctx: ToolContext) {
  return tool(
    async (input: any) => {
      const id = typeof input?.id === 'string' ? input.id.trim() : '';
      if (!id) return fail('Load balancer id is required.');

      const lb = await findOwnedLoadBalancer(ctx, id);
      if (!lb) return fail('Load balancer not found.');

      return ok({ ...formatLoadBalancer(lb), originCount: lb.origins.length });
    },
    {
      name: 'get_load_balancer',
      description: 'Get full details of a single load balancer by id.',
      verboseParsingErrors: true,
      schema: {
        type: 'object',
        properties: {
          id: { type: 'string', description: 'Load balancer id from list_load_balancers.' },
        },
        required: ['id'],
      },
    },
  );
}
