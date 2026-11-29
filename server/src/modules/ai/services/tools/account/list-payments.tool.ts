import { tool } from '@langchain/core/tools';
import type { StructuredToolInterface } from '@langchain/core/tools';
import { PaymentHistory } from '../../../../../models/PaymentHistory';
import { fail, ok } from '../shared';
import type { ToolContext } from '../types';

const MAX_LIMIT = 50;

export function listPaymentsTool(ctx: ToolContext): StructuredToolInterface {
  return tool(
    async (input: any) => {
      const rawLimit = typeof input?.limit === 'number' ? input.limit : 20;
      const limit = Math.min(Math.max(Math.trunc(rawLimit), 1), MAX_LIMIT);
      const includePending = input?.includePending === true;

      try {
        const query: Record<string, unknown> = { userId: ctx.userId };
        if (!includePending) {
          query.status = { $ne: 'PENDING' };
        }

        const records = await PaymentHistory.find(query)
          .sort({ createdAt: -1, _id: -1 })
          .limit(limit)
          .select('orderId plan amount currency status paymentMethod cfPaymentId expiresAt createdAt')
          .lean();

        const payments = records.map((p: any) => ({
          orderId: p.orderId,
          plan: p.plan,
          amount: p.amount,
          currency: p.currency,
          status: p.status,
          paymentMethod: p.paymentMethod ?? null,
          cfPaymentId: p.cfPaymentId ?? null,
          expiresAt: p.expiresAt ?? null,
          createdAt: p.createdAt ?? null,
        }));

        ctx.log.info(`list_payments → ${payments.length} record(s)`);
        return ok({ payments, count: payments.length });
      } catch (err: any) {
        return fail(`Failed to fetch payment history: ${err?.message || 'unknown error'}`);
      }
    },
    {
      name: 'list_payments',
      description:
        "List the signed-in user's payment history and transaction details (orderId, plan, amount, currency, status, paymentMethod, cfPaymentId, expiresAt, createdAt).",
      verboseParsingErrors: true,
      schema: {
        type: 'object',
        properties: {
          limit: {
            type: 'integer',
            minimum: 1,
            maximum: 50,
            description: 'Maximum number of payment records to return (default 20, max 50).',
          },
          includePending: {
            type: 'boolean',
            description: 'Include PENDING orders (default false, matching /payments).',
          },
        },
      },
    },
  ) as unknown as StructuredToolInterface;
}
