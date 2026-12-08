import mongoose from 'mongoose';
import { tool } from '@langchain/core/tools';
import type { StructuredToolInterface } from '@langchain/core/tools';
import { LoadBalancer } from '../../../../../models/LoadBalancer';
import { Session } from '../../../../../models/Session';
import { validateCreateLoadBalancerBody } from '../../../../../middleware/validators/loadBalancerValidators';
import { PLANS, isStrategyAllowed } from '../../../../../config/plans';
import { updateLoadBalancerOrchestrator } from '../../../../loadbalancer/orchestrators/update.orchestrator';
import { isWeightedStrategy } from '../../../../loadbalancer/services/strategy.service';
import { getUserPlan } from '../../../../payment/services/subscription.service';
import { findOwnedLoadBalancer } from '../lb/find-owned';
import { fail, ok } from '../shared';
import type { ToolContext } from '../types';

export function rollbackToSessionTool(ctx: ToolContext): StructuredToolInterface {
  return tool(
    async ({ sessionId }: { sessionId: string }) => {
      if (!mongoose.Types.ObjectId.isValid(sessionId)) {
        return fail('Invalid session ID format.');
      }

      const userObjectId = mongoose.Types.ObjectId.isValid(ctx.userId)
        ? new mongoose.Types.ObjectId(ctx.userId)
        : ctx.userId;

      const session = await Session.findOne({ _id: sessionId, userId: userObjectId }).lean();
      if (!session) return fail('Session not found.');

      const existing = session.loadBalancerId
        ? await findOwnedLoadBalancer(ctx, String(session.loadBalancerId))
        : await LoadBalancer.findOne({ userId: userObjectId, name: session.loadBalancerName });
      if (!existing) return fail('Target load balancer no longer exists.');

      const strategy = session.strategy || existing.strategy;
      const toPlacement = (p: { smartPlacement?: boolean; region?: string | null } | null | undefined) =>
        p ? { smartPlacement: Boolean(p.smartPlacement), region: p.region ?? undefined } : { smartPlacement: false };
      const merged = {
        name: existing.name,
        domain: session.domain ?? existing.domain,
        subdomain: session.subdomain ?? undefined,
        zoneId: existing.zoneId,
        origins: existing.origins,
        strategy,
        weightedEnabled: isWeightedStrategy(strategy),
        exposeRealOrigin: session.exposeRealOrigin ?? existing.exposeRealOrigin,
        corsEnabled: existing.corsEnabled,
        corsOrigins: existing.corsOrigins,
        rateLimitEnabled: existing.rateLimitEnabled,
        rateLimitRequestsPerMinute: existing.rateLimitRequestsPerMinute ?? undefined,
        pathRoutes: existing.pathRoutes ?? [],
        pathRateLimits: existing.pathRateLimits ?? [],
        healthCheckEnabled: existing.healthCheckEnabled,
        healthCheckIntervalSeconds: existing.healthCheckIntervalSeconds ?? undefined,
        placement: toPlacement(session.placement ?? existing.placement),
      };

      const errors = validateCreateLoadBalancerBody(merged);
      if (errors.length > 0) return fail(`Invalid rollback configuration: ${errors.join(', ')}`);

      const { plan } = await getUserPlan(ctx.userId);
      const planConfig = PLANS[plan];
      if (!isStrategyAllowed(plan, merged.strategy)) {
        return fail(`The "${merged.strategy}" strategy requires a higher plan.`);
      }
      if (!planConfig.canEditPlacement) merged.placement = toPlacement(existing.placement);

      const result = await updateLoadBalancerOrchestrator({
        userId: ctx.userId,
        userEmail: ctx.userEmail,
        loadBalancerId: String(existing._id),
        input: merged,
        cancellation: ctx.cancellation,
      });

      ctx.touched.push(result.data.loadBalancer);
      ctx.log.info(`rollback_to_session ${sessionId} → ${existing.name}`);
      return ok({ rolledBackToSessionId: sessionId, loadBalancer: result.data.loadBalancer });
    },
    {
      name: 'rollback_to_session',
      description: 'Roll back a load balancer to the configuration recorded in a previous Session snapshot (domain, subdomain, strategy, placement, exposeRealOrigin). Only call after explicit user confirmation.',
      verboseParsingErrors: true,
      schema: {
        type: 'object',
        properties: {
          sessionId: { type: 'string', description: 'Target sessionId from list_sessions to roll back to' },
        },
        required: ['sessionId'],
      },
    }
  );
}
