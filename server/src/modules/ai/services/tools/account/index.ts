import type { StructuredToolInterface } from '@langchain/core/tools';
import type { ToolContext } from '../types';
import { getCurrentPlanTool } from './get-current-plan.tool';
import { getUserDetailsTool } from './get-user-details.tool';
import { listPaymentsTool } from './list-payments.tool';
import { listSessionsTool } from './list-sessions.tool';
import { getSessionScriptTool } from './get-session-script.tool';
import { diffSessionsTool } from './diff-sessions.tool';
import { rollbackToSessionTool } from './rollback-to-session.tool';

export function collectAccountTools(ctx: ToolContext): StructuredToolInterface[] {
  return [
    getCurrentPlanTool(ctx),
    getUserDetailsTool(ctx),
    listPaymentsTool(ctx),
    listSessionsTool(ctx),
    getSessionScriptTool(ctx),
    diffSessionsTool(ctx),
    rollbackToSessionTool(ctx),
  ];
}
