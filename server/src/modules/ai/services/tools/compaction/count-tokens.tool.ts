import { AIMessage, BaseMessage, HumanMessage } from '@langchain/core/messages';
import { tool } from '@langchain/core/tools';
import type { StructuredToolInterface } from '@langchain/core/tools';
import { estimateTokens, TOKEN_BUDGET } from '../../compaction.service';
import { fail, ok } from '../shared';
import type { ToolContext } from '../types';

const ON_DEMAND_MIN_TOKENS = 800;

const isVisibleMessage = (message: BaseMessage): boolean =>
  message instanceof HumanMessage ||
  (message instanceof AIMessage && (message.tool_calls?.length ?? 0) === 0);

export function countTokensTool(ctx: ToolContext): StructuredToolInterface {
  return tool(
    async () => {
      const messages = ctx.getMessages?.();
      if (!messages) {
        return fail('Conversation messages are unavailable.');
      }

      const tokens = estimateTokens(messages);
      const messageCount = messages.filter(isVisibleMessage).length;
      const usagePercent = Math.round((tokens / TOKEN_BUDGET) * 1000) / 10;
      const remainingTokens = Math.max(0, TOKEN_BUDGET - tokens);
      const suitableForCompaction = messageCount > 4 && tokens > ON_DEMAND_MIN_TOKENS;

      ctx.log.info(`count_tokens → ${tokens}/${TOKEN_BUDGET} (${usagePercent}%), ${messageCount} message(s)`);
      return ok({
        tokens,
        messageCount,
        tokenBudget: TOKEN_BUDGET,
        usagePercent,
        remainingTokens,
        suitableForCompaction,
      });
    },
    {
      name: 'count_tokens',
      description:
        'Calculate the total estimated tokens in the current chat, message count, percentage of the auto-compaction budget used, remaining tokens, and whether the chat is suitable for on-demand compaction.',
      verboseParsingErrors: true,
      schema: {
        type: 'object',
        properties: {},
      },
    },
  ) as unknown as StructuredToolInterface;
}
