import dns from 'node:dns/promises';
import net from 'node:net';
import { z } from 'zod';
import type { McpServer } from '@modelcontextprotocol/server';
import type { McpUserContext } from '../types';
import { User } from '../../models/User';
import { LoadBalancer } from '../../models/LoadBalancer';
import { Gateway } from '../../models/Gateway';
import { PLANS } from '../../config/plans';
import { getUserPlan } from '../../modules/payment/services/subscription.service';
import { fetchWorkerAnalytics } from '../../modules/loadbalancer/services/analytics.service';
import { getCloudflareCredentialsForUser } from '../../modules/loadbalancer/services/credentials.service';
import { getCloudflareCredentials } from '../../services/credentialsService';
import { CloudflareClient } from '../../services/cloudflareClient';
import { buildHealthSummary, getSchedulerForLb } from '../../modules/healthcheck/services/scheduler.service';
import { enqueueImmediateHealthCheck } from '../../modules/healthcheck/services/queue.service';
import { isBlockedIp } from '../../modules/ai/services/tools/diagnostics/probe-origin-url.tool';

const text = (data: unknown) => ({ content: [{ type: 'text' as const, text: JSON.stringify(data) }] });

export function registerDiagnosticsTools(server: McpServer, user: McpUserContext) {
  server.registerTool(
    'get_analytics',
    {
      description: 'Fetch Cloudflare Worker traffic and error analytics (24h or 7d) for a load balancer or API gateway.',
      inputSchema: {
        id: z.string(),
        type: z.enum(['load_balancer', 'gateway']).optional(),
        period: z.enum(['24h', '7d']).optional(),
      },
    },
    async ({ id, type = 'load_balancer', period = '24h' }) => {
      try {
        const { plan } = await getUserPlan(user.userId);
        if (!PLANS[plan].hasAnalytics) {
          return text({ error: 'Analytics requires a subscribed plan.' });
        }

        const resource = type === 'gateway'
          ? await Gateway.findById(id)
          : await LoadBalancer.findById(id);

        if (!resource || resource.userId.toString() !== user.userId) {
          return text({ error: `${type === 'gateway' ? 'Gateway' : 'Load balancer'} not found.` });
        }

        const { accountId, apiToken } = await getCloudflareCredentialsForUser(user.userId);
        const analytics = await fetchWorkerAnalytics({
          accountId,
          apiToken,
          scriptName: resource.scriptName,
          period,
        });

        return text({ name: resource.name, scriptName: resource.scriptName, period, analytics });
      } catch (err: any) {
        return text({ error: err?.message || 'Failed to fetch analytics.' });
      }
    },
  );

  server.registerTool(
    'get_health_status',
    {
      description: 'Get live origin health-check status for a load balancer by id.',
      inputSchema: { id: z.string() },
    },
    async ({ id }) => {
      try {
        const lb = await LoadBalancer.findById(id);
        if (!lb || lb.userId.toString() !== user.userId) {
          return text({ error: 'Load balancer not found.' });
        }

        const scheduler = await getSchedulerForLb(id);
        return text({
          loadBalancerId: id,
          name: lb.name,
          health: buildHealthSummary(scheduler, lb.origins.length),
        });
      } catch (err: any) {
        return text({ error: err?.message || 'Failed to fetch health status.' });
      }
    },
  );

  server.registerTool(
    'restart_origin_health',
    {
      description: 'Re-enable and immediately probe a specific origin (0-based originIndex) on a load balancer.',
      inputSchema: {
        id: z.string(),
        originIndex: z.number().int().min(0),
      },
    },
    async ({ id, originIndex }) => {
      try {
        const lb = await LoadBalancer.findById(id);
        if (!lb || lb.userId.toString() !== user.userId) {
          return text({ error: 'Load balancer not found.' });
        }
        if (originIndex < 0 || originIndex >= lb.origins.length) {
          return text({ error: `originIndex must be between 0 and ${lb.origins.length - 1}.` });
        }

        const scheduler = await getSchedulerForLb(id);
        if (!scheduler || scheduler.enabled !== true) {
          return text({ error: 'Health checks are not enabled for this load balancer.' });
        }

        const origin = scheduler.origins[originIndex];
        origin.status = 'provisioning';
        origin.attempts = 0;
        origin.nextCheckAt = new Date();
        origin.disabledAt = null;

        await scheduler.save();
        await enqueueImmediateHealthCheck(id);

        return text({
          loadBalancerId: id,
          name: lb.name,
          originIndex,
          message: 'Origin queued for immediate health check.',
          health: buildHealthSummary(scheduler, lb.origins.length),
        });
      } catch (err: any) {
        return text({ error: err?.message || 'Failed to restart origin health check.' });
      }
    },
  );

  server.registerTool(
    'probe_origin_url',
    {
      description: 'Probe a public origin URL (http/https) to check reachability, HTTP status, redirect target, and response latency in ms.',
      inputSchema: { url: z.string() },
    },
    async ({ url }) => {
      let parsed: URL;
      try {
        parsed = new URL(url.trim());
      } catch {
        return text({ error: 'Invalid URL.' });
      }
      if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
        return text({ error: 'Only http:// and https:// URLs are supported.' });
      }
      const hostname = parsed.hostname.replace(/^\[|\]$/g, '');
      if (net.isIP(hostname)) {
        if (isBlockedIp(hostname)) return text({ error: 'Refusing to probe private, loopback, or reserved IP addresses.' });
      } else {
        try {
          const addresses = await dns.lookup(hostname, { all: true });
          if (addresses.length === 0 || addresses.some((entry) => isBlockedIp(entry.address))) {
            return text({ error: 'Hostname resolves to a private, loopback, or reserved IP address.' });
          }
        } catch {
          return text({ error: `DNS lookup failed for ${hostname}.` });
        }
      }

      const started = performance.now();
      try {
        let res = await fetch(parsed.toString(), { method: 'HEAD', redirect: 'manual', signal: AbortSignal.timeout(5000) });
        if (res.status === 405) {
          res = await fetch(parsed.toString(), { method: 'GET', redirect: 'manual', signal: AbortSignal.timeout(5000) });
          await res.body?.cancel();
        }
        return text({
          url: parsed.toString(),
          reachable: true,
          status: res.status,
          statusText: res.statusText,
          latencyMs: Math.round(performance.now() - started),
          redirectLocation: res.headers.get('location'),
        });
      } catch (err: any) {
        return text({
          url: parsed.toString(),
          reachable: false,
          latencyMs: Math.round(performance.now() - started),
          error: err?.message || 'Connection failed',
        });
      }
    },
  );

  server.registerTool(
    'check_cloudflare_status',
    {
      description: "Verify the user's connected Cloudflare credentials and test Workers Scripts, Zone Read, and DNS Edit permissions.",
      inputSchema: { zoneId: z.string().optional() },
    },
    async ({ zoneId }) => {
      const credentials = await getCloudflareCredentials(user.userId);
      if (!credentials) {
        return text({
          connected: false,
          accountId: null,
          authMethod: null,
          permissions: { workersScripts: false, zoneRead: false, dnsEdit: false },
        });
      }
      const doc = await User.findById(user.userId).select('cloudflareOAuthConnected').lean();
      const client = new CloudflareClient(credentials.apiToken);
      const [workersScripts, zoneRead, dnsEdit] = await Promise.all([
        client.testWorkerScriptsPermission(credentials.accountId),
        client.testZoneReadPermission(credentials.accountId),
        client.testDnsEditPermission(credentials.accountId, zoneId),
      ]);
      return text({
        connected: true,
        accountId: credentials.accountId,
        authMethod: doc?.cloudflareOAuthConnected ? 'oauth' : 'api_token',
        permissions: { workersScripts, zoneRead, dnsEdit },
      });
    },
  );
}
