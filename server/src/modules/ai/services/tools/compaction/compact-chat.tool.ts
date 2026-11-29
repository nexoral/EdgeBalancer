import { tool } from '@langchain/core/tools';
import type { StructuredToolInterface } from '@langchain/core/tools';
import { ok } from '../shared';
import type { ToolContext } from '../types';

export function compactChatTool(ctx: ToolContext): StructuredToolInterface {
  return tool(
    async () => {
      ctx.requestCompaction?.();
      ctx.log.info('compact_chat requested on-demand compaction');
      return ok({ message: 'Chat compaction scheduled.' });
    },
    {
      name: 'compact_chat',
      description:
        'Compact and summarize the current chat conversation history to reduce token usage when the user asks to compact or summarize the chat.',
      verboseParsingErrors: true,
      schema: {
        type: 'object',
        properties: {},
      },
    },
  ) as unknown as StructuredToolInterface;
}
