import { tool } from '@langchain/core/tools';
import type { StructuredToolInterface } from '@langchain/core/tools';
import { buildHealthSummary, getSchedulerForLb } from '../../../../healthcheck/services/scheduler.service';
import { findOwnedLoadBalancer } from '../lb/find-owned';
import { fail, ok } from '../shared';
import type { ToolContext } from '../types';

export function getHealthStatusTool(ctx: ToolContext): StructuredToolInterface {
  return tool(
    async (input: any) => {
      const id = typeof input?.id === 'string' ? input.id.trim() : '';
      if (!id) {
        return fail('A load balancer id is required.');
      }

      try {
        const lb = await findOwnedLoadBalancer(ctx, id);
        if (!lb) {
          return fail('Load balancer not found.');
        }

        const scheduler = await getSchedulerForLb(id);
        const health = buildHealthSummary(scheduler, lb.origins.length);

        ctx.log.info(`get_health_status ${lb.name} → ${health ? 'enabled' : 'disabled'}`);
        return ok({ loadBalancerId: id, name: lb.name, health });
      } catch (err: any) {
        return fail(`Failed to fetch health status: ${err?.message || 'unknown error'}`);
      }
    },
    {
      name: 'get_health_status',
      description:
        'Get live origin health-check status for a load balancer (per-origin healthy/unhealthy/provisioning state, consecutive attempts, status codes, and last errors). Call list_load_balancers first to get the id.',
      verboseParsingErrors: true,
      schema: {
        type: 'object',
        properties: {
          id: {
            type: 'string',
            description: 'Load balancer id from list_load_balancers.',
          },
        },
        required: ['id'],
      },
    },
  ) as unknown as StructuredToolInterface;
}
