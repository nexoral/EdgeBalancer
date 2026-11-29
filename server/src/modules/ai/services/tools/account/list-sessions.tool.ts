import mongoose from 'mongoose';
import { tool } from '@langchain/core/tools';
import type { StructuredToolInterface } from '@langchain/core/tools';
import { Session } from '../../../../../models/Session';
import { fail, ok } from '../shared';
import type { ToolContext } from '../types';

const MAX_LIMIT = 50;

export function listSessionsTool(ctx: ToolContext): StructuredToolInterface {
  return tool(
    async (input: any) => {
      const rawLimit = typeof input?.limit === 'number' ? input.limit : 20;
      const limit = Math.min(Math.max(Math.trunc(rawLimit), 1), MAX_LIMIT);
      const filter = typeof input?.filter === 'string' ? input.filter : 'all';

      try {
        const userObjectId = mongoose.Types.ObjectId.isValid(ctx.userId)
          ? new mongoose.Types.ObjectId(ctx.userId)
          : ctx.userId;

        const query: Record<string, unknown> = { userId: userObjectId };
        if (filter === 'active') query.isActive = true;
        else if (filter === 'inactive') query.isActive = false;

        const records = await Session.find(query)
          .select('-content')
          .sort({ _id: -1 })
          .limit(limit)
          .lean();

        const sessions = records.map((s: any) => ({
          id: String(s._id),
          loadBalancerName: s.loadBalancerName,
          domain: s.domain,
          subdomain: s.subdomain ?? null,
          strategy: s.strategy,
          placement: s.placement ?? null,
          exposeRealOrigin: s.exposeRealOrigin ?? null,
          actionType: s.actionType,
          isActive: s.isActive,
          loadBalancerId: s.loadBalancerId ? String(s.loadBalancerId) : null,
          createdAt: s.createdAt ?? null,
          updatedAt: s.updatedAt ?? null,
        }));

        ctx.log.info(`list_sessions → ${sessions.length} session(s)`);
        return ok({ sessions, count: sessions.length });
      } catch (err: any) {
        return fail(`Failed to fetch deployment history: ${err?.message || 'unknown error'}`);
      }
    },
    {
      name: 'list_sessions',
      description:
        "List the signed-in user's deployment history (sessions) including load balancer name, domain, subdomain, strategy, placement, actionType (create/edit), active status, and timestamps.",
      verboseParsingErrors: true,
      schema: {
        type: 'object',
        properties: {
          filter: {
            type: 'string',
            enum: ['all', 'active', 'inactive'],
            description: 'Filter deployments by active status (default "all").',
          },
          limit: {
            type: 'integer',
            minimum: 1,
            maximum: 50,
            description: 'Maximum number of deployment sessions to return (default 20, max 50).',
          },
        },
      },
    },
  ) as unknown as StructuredToolInterface;
}
