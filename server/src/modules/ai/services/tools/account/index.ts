import type { StructuredToolInterface } from '@langchain/core/tools';
import type { ToolContext } from '../types';
import { getCurrentPlanTool } from './get-current-plan.tool';
import { listPaymentsTool } from './list-payments.tool';
import { listSessionsTool } from './list-sessions.tool';
import { getSessionScriptTool } from './get-session-script.tool';

export function collectAccountTools(ctx: ToolContext): StructuredToolInterface[] {
  return [
    getCurrentPlanTool(ctx),
    listPaymentsTool(ctx),
    listSessionsTool(ctx),
    getSessionScriptTool(ctx),
  ];
}
