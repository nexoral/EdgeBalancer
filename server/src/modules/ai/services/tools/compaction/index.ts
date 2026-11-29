import type { StructuredToolInterface } from '@langchain/core/tools';
import type { ToolContext } from '../types';
import { compactChatTool } from './compact-chat.tool';
import { countTokensTool } from './count-tokens.tool';

export function collectCompactionTools(ctx: ToolContext): StructuredToolInterface[] {
  return [
    compactChatTool(ctx),
    countTokensTool(ctx),
  ];
}
