import { tool } from '@langchain/core/tools';
import type { StructuredToolInterface } from '@langchain/core/tools';
import { PLANS } from '../../../../../config/plans';
import { getRedisClient } from '../../../../../utils/redisClient';
import { getUserPlan } from '../../../../payment/services/subscription.service';
import { fetchWorkerAnalytics } from '../../../../loadbalancer/services/analytics.service';
import { getCloudflareCredentialsForUser } from '../../../../loadbalancer/services/credentials.service';
import { findOwnedGateway } from '../gateway/find-owned';
import { findOwnedLoadBalancer } from '../lb/find-owned';
import { fail, ok } from '../shared';
import type { ToolContext } from '../types';

export function getAnalyticsTool(ctx: ToolContext): StructuredToolInterface {
  return tool(
    async (input: any) => {
      const type = input?.type === 'gateway' ? 'gateway' : 'load_balancer';
      const id = typeof input?.id === 'string' ? input.id.trim() : '';
      const period: '24h' | '7d' = input?.period === '7d' ? '7d' : '24h';

      if (!id) {
        return fail('A resource id is required.');
      }

      try {
        const { plan } = await getUserPlan(ctx.userId);
        if (!PLANS[plan].hasAnalytics) {
          return fail('Analytics requires a subscribed plan.');
        }

        const resource = type === 'gateway'
          ? await findOwnedGateway(ctx, id)
          : await findOwnedLoadBalancer(ctx, id);

        if (!resource) {
          return fail(`${type === 'gateway' ? 'Gateway' : 'Load balancer'} not found.`);
        }

        const cacheKey = `analytics:${resource.scriptName}:${period}`;
        try {
          const redis = await getRedisClient();
          const cached = await redis.get(cacheKey);
          if (cached) {
            ctx.log.info(`get_analytics ${resource.scriptName} (${period}) → cache hit`);
            return ok({ name: resource.name, scriptName: resource.scriptName, period, analytics: JSON.parse(cached) });
          }
        } catch {
          // Redis unavailable — fall through to live fetch
        }

        const { accountId, apiToken } = await getCloudflareCredentialsForUser(ctx.userId);
        const analytics = await fetchWorkerAnalytics({
          accountId,
          apiToken,
          scriptName: resource.scriptName,
          period,
        });

        try {
          const redis = await getRedisClient();
          await redis.set(cacheKey, JSON.stringify(analytics), { expiration: { type: 'EX', value: 600 } });
        } catch {
          // Non-fatal cache write failure
        }

        ctx.log.info(`get_analytics ${resource.scriptName} (${period}) → fetched`);
        return ok({ name: resource.name, scriptName: resource.scriptName, period, analytics });
      } catch (err: any) {
        return fail(`Failed to fetch analytics: ${err?.message || 'unknown error'}`);
      }
    },
    {
      name: 'get_analytics',
      description:
        'Fetch Cloudflare Worker traffic and error analytics (requests, errors, subrequests, CPU time) for a load balancer or API gateway over 24h or 7d. Call list_load_balancers or list_gateways first to get the id.',
      verboseParsingErrors: true,
      schema: {
        type: 'object',
        properties: {
          type: {
            type: 'string',
            enum: ['load_balancer', 'gateway'],
            description: 'Resource type: load_balancer or gateway.',
          },
          id: {
            type: 'string',
            description: 'Resource id from list_load_balancers or list_gateways.',
          },
          period: {
            type: 'string',
            enum: ['24h', '7d'],
            description: 'Time window: 24h (default) or 7d.',
          },
        },
        required: ['type', 'id'],
      },
    },
  ) as unknown as StructuredToolInterface;
}
