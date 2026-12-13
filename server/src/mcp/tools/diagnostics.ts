import dns from 'node:dns/promises';
import net from 'node:net';
import { z } from 'zod';
import type { McpServer } from '@modelcontextprotocol/server';
import type { McpUserContext } from '../types';
import { User } from '../../models/User';
import { LoadBalancer } from '../../models/LoadBalancer';
import { Gateway } from '../../models/Gateway';
import { PLANS } from '../../config/plans';
import { getRedisClient } from '../../utils/redisClient';
import { getUserPlan } from '../../modules/payment/services/subscription.service';
import { fetchWorkerAnalytics } from '../../modules/loadbalancer/services/analytics.service';
import { getCloudflareCredentialsForUser } from '../../modules/loadbalancer/services/credentials.service';
import { getCloudflareCredentials } from '../../services/credentialsService';
import { CloudflareClient } from '../../services/cloudflareClient';
import { buildHealthSummary, getSchedulerForLb } from '../../modules/healthcheck/services/scheduler.service';
import { enqueueImmediateHealthCheck } from '../../modules/healthcheck/services/queue.service';
import { isBlockedIp } from '../../modules/ai/services/tools/diagnostics/check-origin-url.tool';
import { lookupIpInfo } from '../../modules/ai/services/tools/diagnostics/ip-lookup.tool';

const text = (data: unknown) => ({ content: [{ type: 'text' as const, text: JSON.stringify(data) }] });

export function registerDiagnosticsTools(server: McpServer, user: McpUserContext) {
  server.registerTool(
    'get_analytics',
    {
      description: 'Fetch Cloudflare Worker traffic and error analytics (24h or 7d) for one or more load balancers or API gateways in parallel.',
      inputSchema: {
        ids: z.array(z.string()).min(1).max(20),
        type: z.enum(['load_balancer', 'gateway']).optional(),
        period: z.enum(['24h', '7d']).optional(),
      },
    },
    async ({ ids, type = 'load_balancer', period = '24h' }) => {
      const requested = [...new Set(ids.map((v) => v.trim()).filter(Boolean))];
      if (requested.length === 0) return text({ error: 'Provide at least one resource id in ids.' });

      try {
        const { plan } = await getUserPlan(user.userId);
        if (!PLANS[plan].hasAnalytics) {
          return text({ error: 'Analytics requires a subscribed plan.' });
        }

        let credsPromise: Promise<{ accountId: string; apiToken: string }> | null = null;
        const getCreds = () => (credsPromise ??= getCloudflareCredentialsForUser(user.userId));

        const results = await Promise.all(
          requested.map(async (id) => {
            try {
              const resource = type === 'gateway'
                ? await Gateway.findById(id)
                : await LoadBalancer.findById(id);

              if (!resource || resource.userId.toString() !== user.userId) {
                return { id, error: `${type === 'gateway' ? 'Gateway' : 'Load balancer'} not found.` };
              }

              const cacheKey = `analytics:${resource.scriptName}:${period}`;
              try {
                const redis = await getRedisClient();
                const cached = await redis.get(cacheKey);
                if (cached) {
                  return { id, name: resource.name, scriptName: resource.scriptName, analytics: JSON.parse(cached) };
                }
              } catch {
                // Redis unavailable — fall through to live fetch
              }

              const { accountId, apiToken } = await getCreds();
              const analytics = await fetchWorkerAnalytics({
                accountId,
                apiToken,
                scriptName: resource.scriptName,
                period,
              });

              try {
                const redis = await getRedisClient();
                await redis.set(cacheKey, JSON.stringify(analytics), { expiration: { type: 'EX', value: 600 } });
              } catch {
                // Non-fatal cache write failure
              }

              return { id, name: resource.name, scriptName: resource.scriptName, analytics };
            } catch (err: any) {
              return { id, error: err?.message || 'Failed to fetch analytics.' };
            }
          }),
        );

        return text({ period, results });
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
    'check_origin_url',
    {
      description: 'Check one or more public origin URLs (http/https) in parallel for reachability, HTTP status, redirect target, and response latency in ms.',
      inputSchema: { urls: z.array(z.string()).min(1).max(20) },
    },
    async ({ urls }) => {
      const requested = [...new Set(urls.map((u) => u.trim()).filter(Boolean))];
      if (requested.length === 0) return text({ error: 'Provide at least one URL in urls.' });

      const results = await Promise.all(
        requested.map(async (rawUrl) => {
          let parsed: URL;
          try {
            parsed = new URL(rawUrl);
          } catch {
            return { url: rawUrl, reachable: false, error: 'Invalid URL.' };
          }
          if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
            return { url: rawUrl, reachable: false, error: 'Only http:// and https:// URLs are supported.' };
          }
          const hostname = parsed.hostname.replace(/^\[|\]$/g, '');
          if (net.isIP(hostname)) {
            if (isBlockedIp(hostname)) {
              return { url: rawUrl, reachable: false, error: 'Refusing to probe private, loopback, or reserved IP addresses.' };
            }
          } else {
            try {
              const addresses = await dns.lookup(hostname, { all: true });
              if (addresses.length === 0 || addresses.some((entry) => isBlockedIp(entry.address))) {
                return { url: rawUrl, reachable: false, error: 'Hostname resolves to a private, loopback, or reserved IP address.' };
              }
            } catch {
              return { url: rawUrl, reachable: false, error: `DNS lookup failed for ${hostname}.` };
            }
          }

          const started = performance.now();
          try {
            let res = await fetch(parsed.toString(), { method: 'HEAD', redirect: 'manual', signal: AbortSignal.timeout(5000) });
            if (res.status === 405) {
              res = await fetch(parsed.toString(), { method: 'GET', redirect: 'manual', signal: AbortSignal.timeout(5000) });
              await res.body?.cancel();
            }
            return {
              url: parsed.toString(),
              reachable: true,
              status: res.status,
              statusText: res.statusText,
              latencyMs: Math.round(performance.now() - started),
              redirectLocation: res.headers.get('location'),
            };
          } catch (err: any) {
            return {
              url: parsed.toString(),
              reachable: false,
              latencyMs: Math.round(performance.now() - started),
              error: err?.message || 'Connection failed',
            };
          }
        }),
      );

      return text({ results });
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

  server.registerTool(
    'lookup_ip_info',
    {
      description: 'Look up geolocation, timezone, ISP, and ASN details for one or more public IP addresses in parallel (max 3) with automatic provider fallback.',
      inputSchema: { ips: z.array(z.string()).min(1).max(3) },
    },
    async ({ ips }) => {
      const res = await lookupIpInfo({ ips });
      return text(res.ok ? { results: res.results } : { error: res.error });
    },
  );
}
