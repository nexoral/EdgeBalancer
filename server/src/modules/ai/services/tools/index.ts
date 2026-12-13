import type { StructuredToolInterface } from '@langchain/core/tools';
import type { ToolContext } from './types';
import { collectLbTools } from './lb';
import { collectGatewayTools } from './gateway';
import { collectAccountTools } from './account';
import { collectCompactionTools } from './compaction';
import { collectDiagnosticsTools } from './diagnostics';
import { searchKnowledgeBaseTool } from './search-knowledge-base.tool';

/** Loading one of these is the model stating it means to change something. */
export const MUTATING_TOOL_NAMES = [
  'create_load_balancer',
  'update_load_balancer',
  'delete_load_balancer',
  'pause_load_balancer',
  'resume_load_balancer',
  'restart_origin_health',
  'create_gateway',
  'update_gateway',
  'delete_gateway',
  'pause_gateway',
  'resume_gateway',
  'rollback_to_session',
];


// Add tool name here,  so  that  System prompt get's aware about this tool and can load it when needed.  This is used in system prompt generation.
export const TOOL_GROUPS = [
  {
    category: 'LB',
    tools: [
      'list_zones', 'list_load_balancers', 'get_load_balancer',
      'create_load_balancer', 'update_load_balancer', 'delete_load_balancer',
      'pause_load_balancer', 'resume_load_balancer', 'get_origin_ip',
      'validate_hostname', 'list_dns_records',
    ],
  },
  {
    category: 'Gateway',
    tools: [
      'list_gateways', 'get_gateway', 'create_gateway', 'update_gateway',
      'delete_gateway', 'pause_gateway', 'resume_gateway',
    ],
  },
  { category: 'Knowledge', tools: ['search_knowledge_base'] },
  {
    category: 'Account & History',
    tools: [
      'get_user_details', 'get_current_plan', 'list_payments',
      'list_sessions', 'get_session_script', 'diff_sessions', 'rollback_to_session',
    ],
  },
  {
    category: 'Diagnostics',
    tools: [
      'get_analytics', 'get_health_status', 'restart_origin_health',
      'check_origin_url', 'check_cloudflare_status', 'lookup_ip_info',
    ],
  },
  { category: 'Utility', tools: ['compact_chat', 'count_tokens'] },
  { category: 'Research — RCA after tool failure ONLY', tools: ['web_search', 'fetch_url'] },
] as const;

export function collectDomainTools(ctx: ToolContext): StructuredToolInterface[] {
  return [
    ...collectLbTools(ctx),
    ...collectGatewayTools(ctx),
    ...collectAccountTools(ctx),
    ...collectCompactionTools(ctx),
    ...collectDiagnosticsTools(ctx),
    searchKnowledgeBaseTool(ctx),
  ];
}
