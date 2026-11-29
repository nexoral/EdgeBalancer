import { tool } from '@langchain/core/tools';
import type { StructuredToolInterface } from '@langchain/core/tools';
import { enqueueImmediateHealthCheck } from '../../../../healthcheck/services/queue.service';
import { buildHealthSummary, getSchedulerForLb } from '../../../../healthcheck/services/scheduler.service';
import { findOwnedLoadBalancer } from '../lb/find-owned';
import { fail, ok } from '../shared';
import type { ToolContext } from '../types';

export function restartOriginHealthTool(ctx: ToolContext): StructuredToolInterface {
  return tool(
    async (input: any) => {
      const id = typeof input?.id === 'string' ? input.id.trim() : '';
      const originIndex = Number(input?.originIndex);

      if (!id) {
        return fail('A load balancer id is required.');
      }

      try {
        const lb = await findOwnedLoadBalancer(ctx, id);
        if (!lb) {
          return fail('Load balancer not found.');
        }

        if (!Number.isInteger(originIndex) || originIndex < 0 || originIndex >= lb.origins.length) {
          return fail(`originIndex must be an integer between 0 and ${lb.origins.length - 1}.`);
        }

        const scheduler = await getSchedulerForLb(id);
        if (!scheduler || scheduler.enabled !== true) {
          return fail('Health checks are not enabled for this load balancer.');
        }

        const origin = scheduler.origins[originIndex];
        origin.status = 'provisioning';
        origin.attempts = 0;
        origin.nextCheckAt = new Date();
        origin.disabledAt = null;

        await scheduler.save();
        await enqueueImmediateHealthCheck(id);

        ctx.log.info(`restart_origin_health ${lb.name}[${originIndex}] → queued`);
        return ok({
          loadBalancerId: id,
          name: lb.name,
          originIndex,
          message: 'Origin queued for immediate health check.',
          health: buildHealthSummary(scheduler, lb.origins.length),
        });
      } catch (err: any) {
        return fail(`Failed to restart origin health check: ${err?.message || 'unknown error'}`);
      }
    },
    {
      name: 'restart_origin_health',
      description:
        'Re-enable and immediately probe a specific origin on a load balancer with health checks enabled. Only call after the user confirms.',
      verboseParsingErrors: true,
      schema: {
        type: 'object',
        properties: {
          id: {
            type: 'string',
            description: 'Load balancer id from list_load_balancers.',
          },
          originIndex: {
            type: 'integer',
            minimum: 0,
            description: '0-based index of the origin to re-probe.',
          },
        },
        required: ['id', 'originIndex'],
      },
    },
  ) as unknown as StructuredToolInterface;
}
