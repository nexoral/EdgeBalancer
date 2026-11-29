import { tool } from '@langchain/core/tools';
import type { StructuredToolInterface } from '@langchain/core/tools';
import { User } from '../../../../../models/User';
import { toUserPayload } from '../../../../../utils/authSession';
import { PLANS } from '../../../../../config/plans';
import { fail, ok } from '../shared';
import type { ToolContext } from '../types';

export function getCurrentPlanTool(ctx: ToolContext): StructuredToolInterface {
  return tool(
    async () => {
      try {
        const user = await User.findById(ctx.userId).populate('paymentId');
        if (!user) {
          return fail('User account not found.');
        }

        const payload = toUserPayload(user);
        const limits = PLANS[payload.plan];

        ctx.log.info(`get_current_plan → ${payload.plan}`);
        return ok({
          plan: payload.plan,
          planName: limits.name,
          label: limits.label,
          planExpiresAt: payload.planExpiresAt,
          isPro: payload.isPro,
          isSubscribed: payload.isSubscribed,
          hasEverSubscribed: payload.hasEverSubscribed,
          limits,
        });
      } catch (err: any) {
        return fail(`Failed to fetch current plan: ${err?.message || 'unknown error'}`);
      }
    },
    {
      name: 'get_current_plan',
      description:
        "Get the signed-in user's current subscription plan, expiry date, subscription status, and full plan feature limits.",
      verboseParsingErrors: true,
      schema: {
        type: 'object',
        properties: {},
      },
    },
  ) as unknown as StructuredToolInterface;
}
