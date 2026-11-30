import mongoose from 'mongoose';
import { tool } from '@langchain/core/tools';
import { Session } from '../../../../../models/Session';
import { PLANS } from '../../../../../config/plans';
import { getUserPlan } from '../../../../payment/services/subscription.service';
import { fail, ok } from '../shared';
import type { ToolContext } from '../types';

export function getSessionScriptTool(ctx: ToolContext) {
  return tool(
    async (input: any) => {
      const sessionId = typeof input?.sessionId === 'string' ? input.sessionId.trim() : '';
      if (!sessionId) return fail('sessionId is required.');
      if (!mongoose.Types.ObjectId.isValid(sessionId)) return fail('Invalid session ID.');

      try {
        const { plan } = await getUserPlan(ctx.userId);
        if (!PLANS[plan].hasScriptDownload) {
          return fail('Script download requires a Student or Pro subscription.');
        }

        const session = await Session.findOne({
          _id: new mongoose.Types.ObjectId(sessionId),
          userId: new mongoose.Types.ObjectId(ctx.userId),
        }).lean() as any;

        if (!session) return fail('Session not found.');
        if (!session.isActive) return fail('Script is only available for active sessions.');

        return ok({
          sessionId,
          loadBalancerName: session.loadBalancerName,
          script: session.content,
        });
      } catch (err: any) {
        return fail(`Failed to fetch session script: ${err?.message || 'unknown error'}`);
      }
    },
    {
      name: 'get_session_script',
      description: 'Get the compiled Cloudflare Worker JS script for an active deployment session. Call list_sessions first to get sessionId.',
      verboseParsingErrors: true,
      schema: {
        type: 'object',
        properties: {
          sessionId: { type: 'string', description: 'Active session id from list_sessions.' },
        },
        required: ['sessionId'],
      },
    },
  );
}
