import type { StructuredToolInterface } from '@langchain/core/tools';
import type { ToolContext } from '../types';
import { listZonesTool } from './list-zones.tool';
import { listLoadBalancersTool } from './list-load-balancers.tool';
import { getLoadBalancerTool } from './get-load-balancer.tool';
import { createLoadBalancerTool } from './create-load-balancer.tool';
import { updateLoadBalancerTool } from './update-load-balancer.tool';
import { deleteLoadBalancerTool } from './delete-load-balancer.tool';
import { pauseLoadBalancerTool } from './pause-load-balancer.tool';
import { resumeLoadBalancerTool } from './resume-load-balancer.tool';
import { getOriginIpTool } from './get-origin-ip.tool';
import { validateHostnameTool } from './validate-hostname.tool';
import { listDnsRecordsTool } from './list-dns-records.tool';

export function collectLbTools(ctx: ToolContext): StructuredToolInterface[] {
  return [
    listZonesTool(ctx),
    listLoadBalancersTool(ctx),
    getLoadBalancerTool(ctx),
    createLoadBalancerTool(ctx),
    updateLoadBalancerTool(ctx),
    deleteLoadBalancerTool(ctx),
    pauseLoadBalancerTool(ctx),
    resumeLoadBalancerTool(ctx),
    getOriginIpTool(ctx),
    validateHostnameTool(ctx),
    listDnsRecordsTool(ctx),
  ];
}
