import type { StructuredToolInterface } from '@langchain/core/tools';
import type { ToolContext } from '../types';
import { getAnalyticsTool } from './get-analytics.tool';
import { getHealthStatusTool } from './get-health-status.tool';
import { restartOriginHealthTool } from './restart-origin-health.tool';
import { probeOriginUrlTool } from './probe-origin-url.tool';
import { checkCloudflareStatusTool } from './check-cloudflare-status.tool';

export function collectDiagnosticsTools(ctx: ToolContext): StructuredToolInterface[] {
  return [
    getAnalyticsTool(ctx),
    getHealthStatusTool(ctx),
    restartOriginHealthTool(ctx),
    probeOriginUrlTool(ctx),
    checkCloudflareStatusTool(ctx),
  ];
}
