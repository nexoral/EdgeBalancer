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

const MAX_BATCH_IDS = 20;

export function getAnalyticsTool(ctx: ToolContext): StructuredToolInterface {
  return tool(
    async (input: any) => {
      const type = input?.type === 'gateway' ? 'gateway' : 'load_balancer';
      const period: '24h' | '7d' = input?.period === '7d' ? '7d' : '24h';
      const requested: string[] = Array.isArray(input?.ids)
        ? [...new Set<string>(input.ids.map((v: unknown) => String(v).trim()).filter(Boolean))]
        : [];

      if (requested.length === 0) {
        return fail('Provide at least one resource id in ids.');
      }
      if (requested.length > MAX_BATCH_IDS) {
        return fail(`Too many ids requested (max ${MAX_BATCH_IDS}).`);
      }

      try {
        const { plan } = await getUserPlan(ctx.userId);
        if (!PLANS[plan].hasAnalytics) {
          return fail('Analytics requires a subscribed plan.');
        }

        let credsPromise: Promise<{ accountId: string; apiToken: string }> | null = null;
        const getCreds = () => (credsPromise ??= getCloudflareCredentialsForUser(ctx.userId));

        const results = await Promise.all(
          requested.map(async (id) => {
            try {
              const resource = type === 'gateway'
                ? await findOwnedGateway(ctx, id)
                : await findOwnedLoadBalancer(ctx, id);

              if (!resource) {
                return { id, error: `${type === 'gateway' ? 'Gateway' : 'Load balancer'} not found.` };
              }

              const cacheKey = `analytics:${resource.scriptName}:${period}`;
              try {
                const redis = await getRedisClient();
                const cached = await redis.get(cacheKey);
                if (cached) {
                  ctx.log.info(`get_analytics ${resource.scriptName} (${period}) → cache hit`);
                  return { id, name: resource.name, scriptName: resource.scriptName, analytics: JSON.parse(cached) };
                }
              } catch {
                // Redis unavailable — fall through to live fetch
              }

              const { accountId, apiToken } = await getCreds();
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
              return { id, name: resource.name, scriptName: resource.scriptName, analytics };
            } catch (err: any) {
              return { id, error: err?.message || 'Failed to fetch analytics' };
            }
          }),
        );

        return ok({ period, results });
      } catch (err: any) {
        return fail(`Failed to fetch analytics: ${err?.message || 'unknown error'}`);
      }
    },
    {
      name: 'get_analytics',
      description:
        'Fetch Cloudflare Worker traffic and error analytics (requests, errors, subrequests, CPU time) for one or more load balancers or API gateways in parallel over 24h or 7d. Call list_load_balancers or list_gateways first to get the ids.',
      verboseParsingErrors: true,
      schema: {
        type: 'object',
        properties: {
          type: {
            type: 'string',
            enum: ['load_balancer', 'gateway'],
            description: 'Resource type: load_balancer or gateway.',
          },
          ids: {
            type: 'array',
            items: { type: 'string' },
            description: `One or more resource ids from list_load_balancers or list_gateways (max ${MAX_BATCH_IDS}).`,
          },
          period: {
            type: 'string',
            enum: ['24h', '7d'],
            description: 'Time window: 24h (default) or 7d.',
          },
        },
        required: ['type', 'ids'],
      },
    },
  ) as unknown as StructuredToolInterface;
}
