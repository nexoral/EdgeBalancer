import mongoose from 'mongoose';
import { z } from 'zod';
import type { McpServer } from '@modelcontextprotocol/server';
import type { McpUserContext } from '../types';
import { User } from '../../models/User';
import { Session } from '../../models/Session';
import { LoadBalancer } from '../../models/LoadBalancer';
import { PaymentHistory } from '../../models/PaymentHistory';
import { toUserPayload } from '../../utils/authSession';
import { PLANS, isStrategyAllowed } from '../../config/plans';
import { getUserPlan } from '../../modules/payment/services/subscription.service';
import { validateCreateLoadBalancerBody } from '../../middleware/validators/loadBalancerValidators';
import { updateLoadBalancerOrchestrator } from '../../modules/loadbalancer/orchestrators/update.orchestrator';
import { isWeightedStrategy } from '../../modules/loadbalancer/services/strategy.service';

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

  server.registerTool(
    'diff_sessions',
    {
      description: 'Compare two deployment session snapshots (metadata + script diff when available).',
      inputSchema: { fromSessionId: z.string(), toSessionId: z.string() },
    },
    async ({ fromSessionId, toSessionId }) => {
      if (!mongoose.Types.ObjectId.isValid(fromSessionId) || !mongoose.Types.ObjectId.isValid(toSessionId)) {
        return text({ error: 'Invalid session ID.' });
      }
      const userObjectId = new mongoose.Types.ObjectId(user.userId);
      const [fromDoc, toDoc] = await Promise.all([
        Session.findOne({ _id: fromSessionId, userId: userObjectId }).lean() as Promise<any>,
        Session.findOne({ _id: toSessionId, userId: userObjectId }).lean() as Promise<any>,
      ]);
      if (!fromDoc) return text({ error: `Session "${fromSessionId}" not found.` });
      if (!toDoc) return text({ error: `Session "${toSessionId}" not found.` });

      const fields = ['loadBalancerName', 'domain', 'subdomain', 'strategy', 'exposeRealOrigin', 'actionType', 'isActive'] as const;
      const metadataChanges: Record<string, { from: unknown; to: unknown }> = {};
      for (const field of fields) {
        const a = fromDoc[field] ?? null;
        const b = toDoc[field] ?? null;
        if (a !== b) metadataChanges[field] = { from: a, to: b };
      }
      if (JSON.stringify(fromDoc.placement ?? null) !== JSON.stringify(toDoc.placement ?? null)) {
        metadataChanges.placement = { from: fromDoc.placement ?? null, to: toDoc.placement ?? null };
      }

      const scriptDiffAvailable = Boolean(fromDoc.content && toDoc.content);
      let scriptDiff: { addedCount: number; removedCount: number } | null = null;
      if (scriptDiffAvailable) {
        const oldSet = new Set(String(fromDoc.content).split('\n'));
        const newSet = new Set(String(toDoc.content).split('\n'));
        scriptDiff = {
          addedCount: String(toDoc.content).split('\n').filter((l) => !oldSet.has(l)).length,
          removedCount: String(fromDoc.content).split('\n').filter((l) => !newSet.has(l)).length,
        };
      }

      return text({
        from: { id: String(fromDoc._id), createdAt: fromDoc.createdAt, actionType: fromDoc.actionType },
        to: { id: String(toDoc._id), createdAt: toDoc.createdAt, actionType: toDoc.actionType },
        metadataChanges,
        scriptDiffAvailable,
        scriptDiff,
      });
    },
  );

  server.registerTool(
    'rollback_to_session',
    {
      description: 'Roll back a load balancer to the configuration recorded in a previous Session snapshot.',
      inputSchema: { sessionId: z.string() },
    },
    async ({ sessionId }) => {
      if (!mongoose.Types.ObjectId.isValid(sessionId)) {
        return text({ error: 'Invalid session ID.' });
      }
      const userObjectId = new mongoose.Types.ObjectId(user.userId);
      const session = await Session.findOne({ _id: sessionId, userId: userObjectId }).lean() as any;
      if (!session) return text({ error: 'Session not found.' });

      const existing = session.loadBalancerId
        ? await LoadBalancer.findOne({ _id: session.loadBalancerId, userId: userObjectId })
        : await LoadBalancer.findOne({ userId: userObjectId, name: session.loadBalancerName });
      if (!existing) return text({ error: 'Target load balancer no longer exists.' });

      const strategy = session.strategy || existing.strategy;
      const toPlacement = (p: { smartPlacement?: boolean; region?: string | null } | null | undefined) =>
        p ? { smartPlacement: Boolean(p.smartPlacement), region: p.region ?? undefined } : { smartPlacement: false };
      const merged = {
        name: existing.name,
        domain: session.domain ?? existing.domain,
        subdomain: session.subdomain ?? undefined,
        zoneId: existing.zoneId,
        origins: existing.origins,
        strategy,
        weightedEnabled: isWeightedStrategy(strategy),
        exposeRealOrigin: session.exposeRealOrigin ?? existing.exposeRealOrigin,
        corsEnabled: existing.corsEnabled,
        corsOrigins: existing.corsOrigins,
        rateLimitEnabled: existing.rateLimitEnabled,
        rateLimitRequestsPerMinute: existing.rateLimitRequestsPerMinute ?? undefined,
        pathRoutes: existing.pathRoutes ?? [],
        pathRateLimits: existing.pathRateLimits ?? [],
        healthCheckEnabled: existing.healthCheckEnabled,
        healthCheckIntervalSeconds: existing.healthCheckIntervalSeconds ?? undefined,
        placement: toPlacement(session.placement ?? existing.placement),
      };

      const errors = validateCreateLoadBalancerBody(merged);
      if (errors.length > 0) return text({ error: `Invalid rollback configuration: ${errors.join(', ')}` });

      const { plan } = await getUserPlan(user.userId);
      const planConfig = PLANS[plan];
      if (!isStrategyAllowed(plan, merged.strategy)) {
        return text({ error: `The "${merged.strategy}" strategy requires a higher plan.` });
      }
      if (!planConfig.canEditPlacement) merged.placement = toPlacement(existing.placement);

      const result = await updateLoadBalancerOrchestrator({
        userId: user.userId,
        userEmail: user.email,
        loadBalancerId: String(existing._id),
        input: merged,
        cancellation: { isCancelled: () => false, throwIfCancelled: async () => {} },
      });

      return text({ rolledBackToSessionId: sessionId, loadBalancer: result.data.loadBalancer });
    },
  );
}
