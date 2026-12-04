import { tool } from '@langchain/core/tools';
import type { StructuredToolInterface } from '@langchain/core/tools';
import { User } from '../../../../../models/User';
import { toUserPayload } from '../../../../../utils/authSession';
import { fail, ok } from '../shared';
import type { ToolContext } from '../types';

export function getUserDetailsTool(ctx: ToolContext): StructuredToolInterface {
  return tool(
    async () => {
      try {
        const user = await User.findById(ctx.userId).populate('paymentId');
        if (!user) {
          return fail('User account not found.');
        }

        const details = { ...toUserPayload(user), createdAt: user.createdAt ?? null };
        ctx.log.info(`get_user_details → ${details.username}`);
        return ok(details);
      } catch (err: any) {
        return fail(`Failed to fetch user details: ${err?.message || 'unknown error'}`);
      }
    },
    {
      name: 'get_user_details',
      description:
        "Get the signed-in user's account profile and security status (name, email, username, phoneNumber, Cloudflare connection status, 2FA/passkey devices, subscription plan, and creation date).",
      verboseParsingErrors: true,
      schema: {
        type: 'object',
        properties: {},
      },
    },
  ) as unknown as StructuredToolInterface;
}
