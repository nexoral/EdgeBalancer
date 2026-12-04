import mongoose from 'mongoose';
import { z } from 'zod';
import type { McpServer } from '@modelcontextprotocol/server';
import type { McpUserContext } from '../types';
import { User } from '../../models/User';
import { Session } from '../../models/Session';
import { PaymentHistory } from '../../models/PaymentHistory';
import { toUserPayload } from '../../utils/authSession';
import { PLANS } from '../../config/plans';
import { getUserPlan } from '../../modules/payment/services/subscription.service';

const text = (data: unknown) => ({ content: [{ type: 'text' as const, text: JSON.stringify(data) }] });

export function registerAccountTools(server: McpServer, user: McpUserContext) {
  server.registerTool(
    'get_user_details',
    {
      description:
        "Get the signed-in user's account profile and security status (name, email, username, phoneNumber, Cloudflare connection status, 2FA/passkeys, subscription plan, and creation date).",
      inputSchema: {},
    },
    async () => {
      const doc = await User.findById(user.userId).populate('paymentId');
      if (!doc) return text({ error: 'User account not found.' });
      return text({ ...toUserPayload(doc), createdAt: doc.createdAt ?? null });
    },
  );

  server.registerTool(
    'get_current_plan',
    {
      description: 'Get the current subscription plan, expiry date, and feature limits.',
      inputSchema: {},
    },
    async () => {
      const doc = await User.findById(user.userId).populate('paymentId');
      if (!doc) return text({ error: 'User account not found.' });
      const payload = toUserPayload(doc);
      const limits = PLANS[payload.plan];
      return text({
        plan: payload.plan,
        planName: limits.name,
        label: limits.label,
        planExpiresAt: payload.planExpiresAt,
        isPro: payload.isPro,
        isSubscribed: payload.isSubscribed,
        limits,
      });
    },
  );

  server.registerTool(
    'list_sessions',
    {
      description: 'List deployment history snapshots (sessions) for load balancers.',
      inputSchema: {
        limit: z.number().int().min(1).max(50).optional(),
        filter: z.enum(['all', 'active', 'inactive']).optional(),
      },
    },
    async ({ limit = 20, filter = 'all' }) => {
      const userObjectId = mongoose.Types.ObjectId.isValid(user.userId)
        ? new mongoose.Types.ObjectId(user.userId)
        : user.userId;

      const query: Record<string, unknown> = { userId: userObjectId };
      if (filter === 'active') query.isActive = true;
      else if (filter === 'inactive') query.isActive = false;

      const records = await Session.find(query)
        .select('-content')
        .sort({ _id: -1 })
        .limit(limit)
        .lean();

      return text({
        sessions: records.map((s: any) => ({
          id: String(s._id),
          loadBalancerName: s.loadBalancerName,
          domain: s.domain,
          subdomain: s.subdomain ?? null,
          strategy: s.strategy,
          actionType: s.actionType,
          isActive: s.isActive,
          loadBalancerId: s.loadBalancerId ? String(s.loadBalancerId) : null,
          createdAt: s.createdAt ?? null,
        })),
      });
    },
  );

  server.registerTool(
    'get_session_script',
    {
      description: 'Get the compiled Cloudflare Worker JS script for an active deployment session.',
      inputSchema: { sessionId: z.string() },
    },
    async ({ sessionId }) => {
      const { plan } = await getUserPlan(user.userId);
      if (!PLANS[plan].hasScriptDownload) {
        return text({ error: 'Script download requires a Student or Pro subscription.' });
      }
      if (!mongoose.Types.ObjectId.isValid(sessionId)) {
        return text({ error: 'Invalid session ID.' });
      }

      const session = await Session.findOne({
        _id: new mongoose.Types.ObjectId(sessionId),
        userId: new mongoose.Types.ObjectId(user.userId),
      }).lean() as any;

      if (!session) return text({ error: 'Session not found.' });
      if (!session.isActive) return text({ error: 'Script is only available for active sessions.' });

      return text({
        sessionId,
        loadBalancerName: session.loadBalancerName,
        script: session.content,
      });
    },
  );

  server.registerTool(
    'list_payments',
    {
      description: 'List payment history records (orderId, plan, amount, currency, status, createdAt).',
      inputSchema: { limit: z.number().int().min(1).max(50).optional() },
    },
    async ({ limit = 20 }) => {
      const records = await PaymentHistory.find({ userId: user.userId })
        .sort({ createdAt: -1, _id: -1 })
        .limit(limit)
        .select('orderId plan amount currency status paymentMethod expiresAt createdAt')
        .lean();

      return text({ payments: records });
    },
  );
}
