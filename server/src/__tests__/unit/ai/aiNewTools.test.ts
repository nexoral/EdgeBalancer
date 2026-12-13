import mongoose from 'mongoose';
import { isBlockedIp, probeOriginUrlTool } from '../../../modules/ai/services/tools/diagnostics/probe-origin-url.tool';
import { checkCloudflareStatusTool } from '../../../modules/ai/services/tools/diagnostics/check-cloudflare-status.tool';
import { listDnsRecordsTool } from '../../../modules/ai/services/tools/lb/list-dns-records.tool';
import { validateHostnameTool } from '../../../modules/ai/services/tools/lb/validate-hostname.tool';
import { getCloudflareCredentialsForUser } from '../../../modules/loadbalancer/services/credentials.service';
import { assertHostnameAvailable, toHostname } from '../../../modules/loadbalancer/services/hostname.service';
import { diffSessionsTool } from '../../../modules/ai/services/tools/account/diff-sessions.tool';
import { rollbackToSessionTool } from '../../../modules/ai/services/tools/account/rollback-to-session.tool';
import { collectDomainTools, MUTATING_TOOL_NAMES } from '../../../modules/ai/services/tools';
import { getCloudflareCredentials } from '../../../services/credentialsService';
import { CloudflareClient } from '../../../services/cloudflareClient';
import { User } from '../../../models/User';
import { Session } from '../../../models/Session';
import { LoadBalancer } from '../../../models/LoadBalancer';
import { findOwnedLoadBalancer } from '../../../modules/ai/services/tools/lb/find-owned';
import { updateLoadBalancerOrchestrator } from '../../../modules/loadbalancer/orchestrators/update.orchestrator';
import { getUserPlan } from '../../../modules/payment/services/subscription.service';

jest.mock('../../../services/credentialsService');
jest.mock('../../../services/cloudflareClient');
jest.mock('../../../models/User');
jest.mock('../../../models/Session');
jest.mock('../../../models/LoadBalancer');
jest.mock('../../../modules/ai/services/tools/lb/find-owned');
jest.mock('../../../modules/loadbalancer/orchestrators/update.orchestrator');
jest.mock('../../../modules/payment/services/subscription.service');
jest.mock('../../../modules/loadbalancer/services/credentials.service');
jest.mock('../../../modules/loadbalancer/services/hostname.service');

const createCtx = () => ({
  runId: 'run-1',
  userId: new mongoose.Types.ObjectId().toString(),
  userEmail: 'test@example.com',
  touched: [] as any[],
  unlocked: new Set<string>(),
  emit: jest.fn(),
  log: { info: jest.fn(), warn: jest.fn(), error: jest.fn() } as any,
  cancellation: { throwIfCancelled: jest.fn(), isCancelled: () => false } as any,
});

describe('new AI agent tools', () => {
  const originalFetch = global.fetch;

  afterEach(() => {
    global.fetch = originalFetch;
    jest.restoreAllMocks();
    jest.clearAllMocks();
  });

  it('registers all 5 new tools and marks rollback_to_session as mutating', () => {
    const tools = collectDomainTools(createCtx());
    const names = tools.map((t) => t.name);
    expect(names).toEqual(
      expect.arrayContaining([
        'probe_origin_url',
        'check_cloudflare_status',
        'list_dns_records',
        'diff_sessions',
        'rollback_to_session',
      ])
    );
    expect(MUTATING_TOOL_NAMES).toContain('rollback_to_session');
  });

  it('probe_origin_url blocks private/loopback IPs and invalid protocols', async () => {
    expect(isBlockedIp('127.0.0.1')).toBe(true);
    expect(isBlockedIp('10.0.0.5')).toBe(true);
    expect(isBlockedIp('169.254.169.254')).toBe(true);
    expect(isBlockedIp('::1')).toBe(true);
    expect(isBlockedIp('1.1.1.1')).toBe(false);

    const t = probeOriginUrlTool(createCtx());
    const res = JSON.parse(await t.invoke({ urls: ['ftp://1.1.1.1', 'http://127.0.0.1:8080/health'] }));
    expect(res.ok).toBe(true);
    expect(res.data.results[0].reachable).toBe(false);
    expect(res.data.results[0].error).toMatch(/http/i);
    expect(res.data.results[1].reachable).toBe(false);
    expect(res.data.results[1].error).toMatch(/private|loopback/i);
  });

  it('probe_origin_url probes public IP and falls back to GET on 405', async () => {
    const fetchMock = jest
      .fn()
      .mockResolvedValueOnce(new Response(null, { status: 405, statusText: 'Method Not Allowed' }))
      .mockResolvedValueOnce(new Response('ok', { status: 200, statusText: 'OK' }));
    global.fetch = fetchMock as typeof fetch;

    const t = probeOriginUrlTool(createCtx());
    const res = JSON.parse(await t.invoke({ urls: ['https://1.1.1.1/health'] }));

    expect(res.ok).toBe(true);
    expect(res.data.results).toHaveLength(1);
    expect(res.data.results[0].reachable).toBe(true);
    expect(res.data.results[0].status).toBe(200);
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it('check_cloudflare_status reports connection and permissions', async () => {
    (getCloudflareCredentials as jest.Mock).mockResolvedValueOnce(null);
    const t = checkCloudflareStatusTool(createCtx());
    const disconnected = JSON.parse(await t.invoke({}));
    expect(disconnected.ok).toBe(true);
    expect(disconnected.data.connected).toBe(false);

    (getCloudflareCredentials as jest.Mock).mockResolvedValueOnce({
      accountId: 'acc-1',
      apiToken: 'tok-1',
    });
    (User.findById as jest.Mock).mockReturnValue({
      select: () => ({ lean: async () => ({ cloudflareOAuthConnected: true }) }),
    });
    (CloudflareClient as jest.Mock).mockImplementation(() => ({
      testWorkerScriptsPermission: async () => true,
      testZoneReadPermission: async () => true,
      testDnsEditPermission: async () => false,
    }));

    const connected = JSON.parse(await t.invoke({ zoneId: 'z-1' }));
    expect(connected.ok).toBe(true);
    expect(connected.data.connected).toBe(true);
    expect(connected.data.authMethod).toBe('oauth');
    expect(connected.data.permissions).toEqual({
      workersScripts: true,
      zoneRead: true,
      dnsEdit: false,
    });
  });

  it('list_dns_records returns DNS records, custom domains, and worker routes', async () => {
    (getCloudflareCredentials as jest.Mock).mockResolvedValue({
      accountId: 'acc-1',
      apiToken: 'tok-1',
    });
    (CloudflareClient as jest.Mock).mockImplementation(() => ({
      getDnsRecords: async () => [
        { id: 'r1', type: 'CNAME', name: 'api.example.com', content: 'origin.example.com', proxied: true, ttl: 1 },
      ],
      getWorkerDomains: async () => [
        { id: 'd1', zone_id: 'z1', hostname: 'api.example.com', service: 'my-lb', environment: 'production' },
      ],
      getWorkerRoutes: async () => [
        { id: 'rt1', pattern: 'api.example.com/*', script: 'my-lb' },
      ],
    }));

    const t = listDnsRecordsTool(createCtx());
    const res = JSON.parse(await t.invoke({ zoneIds: ['z1'], name: 'api.example.com' }));

    expect(res.ok).toBe(true);
    expect(res.data.results).toHaveLength(1);
    expect(res.data.results[0].records).toHaveLength(1);
    expect(res.data.results[0].customDomains).toHaveLength(1);
    expect(res.data.results[0].workerRoutes).toHaveLength(1);
  });

  it('list_dns_records batches zoneIds in parallel and calls getWorkerDomains once', async () => {
    (getCloudflareCredentials as jest.Mock).mockResolvedValue({
      accountId: 'acc-1',
      apiToken: 'tok-1',
    });
    const getDnsRecords = jest.fn(async (zoneId: string) => [
      { id: `r-${zoneId}`, type: 'A', name: `${zoneId}.example.com`, content: '1.2.3.4', proxied: false, ttl: 1 },
    ]);
    const getWorkerDomains = jest.fn(async () => [
      { id: 'd1', zone_id: 'z1', hostname: 'z1.example.com', service: 'lb1', environment: 'production' },
      { id: 'd2', zone_id: 'z2', hostname: 'z2.example.com', service: 'lb2', environment: 'production' },
    ]);
    const getWorkerRoutes = jest.fn(async () => []);

    (CloudflareClient as jest.Mock).mockImplementation(() => ({
      getDnsRecords,
      getWorkerDomains,
      getWorkerRoutes,
    }));

    const t = listDnsRecordsTool(createCtx());
    const res = JSON.parse(await t.invoke({ zoneIds: ['z1', 'z2', 'z1'], type: 'A' }));

    expect(res.ok).toBe(true);
    expect(getWorkerDomains).toHaveBeenCalledTimes(1);
    expect(getDnsRecords).toHaveBeenCalledTimes(2);
    expect(res.data.results).toHaveLength(2);
    expect(res.data.results[0].zoneId).toBe('z1');
    expect(res.data.results[0].customDomains).toHaveLength(1);
    expect(res.data.results[1].zoneId).toBe('z2');
    expect(res.data.results[1].customDomains).toHaveLength(1);
  });

  it('validate_hostname checks hostnames in parallel with one credential lookup', async () => {
    (getCloudflareCredentialsForUser as jest.Mock).mockResolvedValue({
      accountId: 'acc-1',
      apiToken: 'tok-1',
    });
    (toHostname as jest.Mock).mockImplementation((domain: string, sub?: string) =>
      sub ? `${sub}.${domain}` : domain
    );
    (assertHostnameAvailable as jest.Mock)
      .mockResolvedValueOnce(undefined)
      .mockRejectedValueOnce(new Error('Already in use'));

    const t = validateHostnameTool(createCtx());
    const res = JSON.parse(
      await t.invoke({
        hostnames: [
          { domain: 'example.com', subdomain: 'api', zoneId: 'z1' },
          { domain: 'example.com', subdomain: 'app', zoneId: 'z1' },
        ],
      })
    );

    expect(res.ok).toBe(true);
    expect(getCloudflareCredentialsForUser).toHaveBeenCalledTimes(1);
    expect(res.data.results).toEqual([
      { hostname: 'api.example.com', available: true },
      { hostname: 'app.example.com', available: false, error: 'Already in use' },
    ]);
  });

  it('diff_sessions compares metadata and script content', async () => {
    const id1 = new mongoose.Types.ObjectId().toString();
    const id2 = new mongoose.Types.ObjectId().toString();
    (Session.findOne as jest.Mock)
      .mockReturnValueOnce({
        lean: async () => ({
          _id: id1,
          loadBalancerName: 'api-lb',
          domain: 'example.com',
          subdomain: 'api',
          strategy: 'round-robin',
          placement: { smartPlacement: false },
          exposeRealOrigin: false,
          actionType: 'create',
          isActive: false,
          content: 'line1\nline2',
        }),
      })
      .mockReturnValueOnce({
        lean: async () => ({
          _id: id2,
          loadBalancerName: 'api-lb',
          domain: 'example.com',
          subdomain: 'api',
          strategy: 'failover',
          placement: { smartPlacement: true },
          exposeRealOrigin: false,
          actionType: 'edit',
          isActive: true,
          content: 'line1\nline3',
        }),
      });

    const t = diffSessionsTool(createCtx());
    const res = JSON.parse(await t.invoke({ fromSessionId: id1, toSessionId: id2 }));

    expect(res.ok).toBe(true);
    expect(res.data.metadataChanges.strategy).toEqual({ from: 'round-robin', to: 'failover' });
    expect(res.data.scriptDiff.addedCount).toBe(1);
    expect(res.data.scriptDiff.removedCount).toBe(1);
  });

  it('rollback_to_session restores older inactive session by loadBalancerName fallback', async () => {
    const sessionId = new mongoose.Types.ObjectId().toString();
    const lbId = new mongoose.Types.ObjectId().toString();
    (Session.findOne as jest.Mock).mockReturnValue({
      lean: async () => ({
        _id: sessionId,
        loadBalancerId: null,
        loadBalancerName: 'api-lb',
        domain: 'example.com',
        subdomain: 'api',
        strategy: 'round-robin',
        placement: { smartPlacement: false },
        exposeRealOrigin: false,
      }),
    });
    (LoadBalancer.findOne as jest.Mock).mockResolvedValue({
      _id: lbId,
      name: 'api-lb',
      domain: 'example.com',
      subdomain: 'api',
      zoneId: '0123456789abcdef0123456789abcdef',
      origins: [
        { url: 'https://a.example.com', weight: 1 },
        { url: 'https://b.example.com', weight: 1 },
      ],
      strategy: 'failover',
      exposeRealOrigin: false,
      corsEnabled: false,
      corsOrigins: [],
      rateLimitEnabled: false,
      rateLimitRequestsPerMinute: 60,
      pathRoutes: [],
      pathRateLimits: [],
      healthCheckEnabled: false,
      healthCheckIntervalSeconds: 60,
      placement: { smartPlacement: false },
    });
    (getUserPlan as jest.Mock).mockResolvedValue({ plan: 'pro' });
    (updateLoadBalancerOrchestrator as jest.Mock).mockResolvedValue({
      data: { loadBalancer: { _id: lbId, name: 'api-lb', strategy: 'round-robin' } },
    });

    const ctx = createCtx();
    const t = rollbackToSessionTool(ctx);
    const res = JSON.parse(await t.invoke({ sessionId }));

    expect(res.ok).toBe(true);
    expect(res.data.rolledBackToSessionId).toBe(sessionId);
    expect(updateLoadBalancerOrchestrator).toHaveBeenCalledWith(
      expect.objectContaining({
        loadBalancerId: lbId,
        input: expect.objectContaining({ strategy: 'round-robin' }),
      })
    );
    expect(ctx.touched).toHaveLength(1);
  });
});
