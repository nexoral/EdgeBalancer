import { tool } from '@langchain/core/tools';
import { formatGateway } from '../../../../gateway/services/formatter.service';
import { findOwnedGateway } from './find-owned';
import { fail, ok } from '../shared';
import type { ToolContext } from '../types';

export function getGatewayTool(ctx: ToolContext) {
  return tool(
    async (input: any) => {
      const id = typeof input?.id === 'string' ? input.id.trim() : '';
      if (!id) return fail('Gateway id is required.');

      const gw = await findOwnedGateway(ctx, id);
      if (!gw) return fail('Gateway not found.');

      return ok(formatGateway(gw));
    },
    {
      name: 'get_gateway',
      description: 'Get full details of a single API gateway by id.',
      verboseParsingErrors: true,
      schema: {
        type: 'object',
        properties: {
          id: { type: 'string', description: 'Gateway id from list_gateways.' },
        },
        required: ['id'],
      },
    },
  );
}
