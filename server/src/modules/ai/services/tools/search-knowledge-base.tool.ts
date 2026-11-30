import { tool } from '@langchain/core/tools';
import { searchKnowledgeBase } from '../../../../config/knowledge';
import { fail, ok } from './shared';
import type { ToolContext } from './types';

export function searchKnowledgeBaseTool(ctx: ToolContext) {
  return tool(
    async (input: any) => {
      const rawQuery = typeof input?.query === 'string' ? input.query.trim() : '';
      if (!rawQuery) {
        return fail('A search query is required.');
      }

      const requestedCol = typeof input?.collection === 'string' ? input.collection.trim().toLowerCase() : undefined;
      const limit = typeof input?.limit === 'number' && input.limit > 0 ? Math.min(input.limit, 10) : 5;

      try {
        const results = await searchKnowledgeBase(rawQuery, { collection: requestedCol, limit });
        ctx.log.info(`search_knowledge_base "${rawQuery}" → ${results.length} result(s)`);
        return ok({ results });
      } catch (err: any) {
        return fail(`Knowledge base search failed: ${err?.message || 'unknown error'}`);
      }
    },
    {
      name: 'search_knowledge_base',
      description:
        'Search EdgeBalancer knowledge base documentation for architecture, features, plans/quotas, common errors, troubleshooting, and security FAQs.',
      verboseParsingErrors: true,
      schema: {
        type: 'object',
        properties: {
          query: {
            type: 'string',
            description: 'Search keywords or topic (e.g. "409", "jwt", "body shaping", "rate limit quotas").',
          },
          collection: {
            type: 'string',
            description:
              'Optional subcategory to filter: architecture, features, edge_infrastructure, tiers, quotas_and_limits, feature_matrix, common_errors, troubleshooting, security_faqs.',
          },
          limit: {
            type: 'integer',
            description: 'Maximum number of results to return (default 5, max 10).',
            minimum: 1,
            maximum: 10,
          },
        },
        required: ['query'],
      },
    },
  );
}
