import { registerCloudflareTools } from '../../../mcp/tools/cloudflare';
import { registerDiagnosticsTools } from '../../../mcp/tools/diagnostics';
import { getCloudflareCredentials } from '../../../services/credentialsService';
import { CloudflareClient } from '../../../services/cloudflareClient';
import { getCloudflareCredentialsForUser } from '../../../modules/loadbalancer/services/credentials.service';
import { assertHostnameAvailable, toHostname } from '../../../modules/loadbalancer/services/hostname.service';
import { getUserPlan } from '../../../modules/payment/services/subscription.service';
import { fetchWorkerAnalytics } from '../../../modules/loadbalancer/services/analytics.service';
import { LoadBalancer } from '../../../models/LoadBalancer';
import { getRedisClient } from '../../../utils/redisClient';

jest.mock('../../../services/credentialsService');
jest.mock('../../../services/cloudflareClient');
jest.mock('../../../modules/loadbalancer/services/credentials.service');
jest.mock('../../../modules/loadbalancer/services/hostname.service');
jest.mock('../../../modules/payment/services/subscription.service');
jest.mock('../../../modules/loadbalancer/services/analytics.service');
jest.mock('../../../models/LoadBalancer');
jest.mock('../../../utils/redisClient', () => ({
  getRedisClient: jest.fn(async () => ({ get: jest.fn(async () => null), set: jest.fn(async () => 'OK') })),
}));

type Handler = (args: any) => Promise<{ content: Array<{ type: string; text: string }> }>;

function createFakeServer() {
  const handlers = new Map<string, Handler>();
  return {
    handlers,
    server: {
      registerTool: (name: string, _meta: any, handler: Handler) => {
        handlers.set(name, handler);
      },
    } as any,
  };
}

const USER = { userId: 'user-1', email: 'test@example.com', scope: 'mcp:read' };
const parse = (res: { content: Array<{ text: string }> }) => JSON.parse(res.content[0].text);

describe('MCP batched tools', () => {
  const originalFetch = global.fetch;

  afterEach(() => {
    global.fetch = originalFetch;
    jest.clearAllMocks();
  });

  it('list_dns_records batches zoneIds, dedupes, and fetches getWorkerDomains once', async () => {
    (getCloudflareCredentials as jest.Mock).mockResolvedValue({ accountId: 'acc-1', apiToken: 'tok-1' });
    const getDnsRecords = jest.fn(async (zoneId: string) => [
      { id: `r-${zoneId}`, type: 'A', name: `${zoneId}.example.com`, content: '1.2.3.4', proxied: false, ttl: 1 },
    ]);
    const getWorkerDomains = jest.fn(async () => [
      { id: 'd1', zone_id: 'z1', hostname: 'z1.example.com', service: 'lb1', environment: 'production' },
    ]);
    const getWorkerRoutes = jest.fn(async () => []);
    (CloudflareClient as jest.Mock).mockImplementation(() => ({
      getDnsRecords,
      getWorkerDomains,
      getWorkerRoutes,
    }));

    const { handlers, server } = createFakeServer();
    registerCloudflareTools(server, USER);

    const res = parse(await handlers.get('list_dns_records')!({ zoneIds: ['z1', 'z2', 'z1'], type: 'A' }));

    expect(getWorkerDomains).toHaveBeenCalledTimes(1);
    expect(getDnsRecords).toHaveBeenCalledTimes(2);
    expect(res.results).toHaveLength(2);
    expect(res.results[0].customDomains).toHaveLength(1);
    expect(res.results[1].customDomains).toHaveLength(0);
  });

  it('validate_hostname checks hostnames in parallel with one credential lookup', async () => {
    (getCloudflareCredentials as jest.Mock).mockResolvedValue({ accountId: 'acc-1', apiToken: 'tok-1' });
    (toHostname as jest.Mock).mockImplementation((d: string, s?: string) => (s ? `${s}.${d}` : d));
    (assertHostnameAvailable as jest.Mock)
      .mockResolvedValueOnce(undefined)
      .mockRejectedValueOnce(new Error('Already in use'));

    const { handlers, server } = createFakeServer();
    registerCloudflareTools(server, USER);

    const res = parse(
      await handlers.get('validate_hostname')!({
        hostnames: [
          { domain: 'example.com', subdomain: 'api', zoneId: 'z1' },
          { domain: 'example.com', subdomain: 'app', zoneId: 'z1' },
        ],
      }),
    );

    expect(getCloudflareCredentials).toHaveBeenCalledTimes(1);
    expect(res.results).toEqual([
      { hostname: 'api.example.com', available: true },
      { hostname: 'app.example.com', available: false, error: 'Already in use' },
    ]);
  });

  it('check_origin_url checks multiple URLs and blocks private IPs', async () => {
    global.fetch = jest.fn().mockResolvedValue(new Response(null, { status: 200, statusText: 'OK' })) as typeof fetch;

    const { handlers, server } = createFakeServer();
    registerDiagnosticsTools(server, USER);

    const res = parse(await handlers.get('check_origin_url')!({ urls: ['https://1.1.1.1/health', 'http://127.0.0.1'] }));

    expect(res.results).toHaveLength(2);
    expect(res.results[0].reachable).toBe(true);
    expect(res.results[0].status).toBe(200);
    expect(res.results[1].reachable).toBe(false);
    expect(res.results[1].error).toMatch(/private|loopback/i);
  });

  it('get_analytics enforces plan gating and caches results in Redis', async () => {
    (getUserPlan as jest.Mock).mockResolvedValueOnce({ plan: 'free' });
    const { handlers, server } = createFakeServer();
    registerDiagnosticsTools(server, USER);

    const denied = parse(await handlers.get('get_analytics')!({ ids: ['lb-1'] }));
    expect(denied.error).toMatch(/subscribed plan/i);

    const redisGet = jest.fn().mockResolvedValueOnce(null).mockResolvedValueOnce(JSON.stringify({ requests: 99 }));
    const redisSet = jest.fn().mockResolvedValue('OK');
    (getRedisClient as jest.Mock).mockResolvedValue({ get: redisGet, set: redisSet });
    (getUserPlan as jest.Mock).mockResolvedValue({ plan: 'pro' });
    (LoadBalancer.findById as jest.Mock).mockResolvedValue({
      _id: 'lb-1',
      name: 'edge-api',
      scriptName: 'edge-api-1',
      userId: { toString: () => USER.userId },
    });
    (getCloudflareCredentialsForUser as jest.Mock).mockResolvedValue({ accountId: 'acc-1', apiToken: 'tok-1' });
    (fetchWorkerAnalytics as jest.Mock).mockResolvedValue({ requests: 99 });

    const first = parse(await handlers.get('get_analytics')!({ ids: ['lb-1'], period: '7d' }));
    const second = parse(await handlers.get('get_analytics')!({ ids: ['lb-1'], period: '7d' }));

    expect(first.results[0].analytics).toEqual({ requests: 99 });
    expect(second.results[0].analytics).toEqual({ requests: 99 });
    expect(fetchWorkerAnalytics).toHaveBeenCalledTimes(1);
    expect(redisSet).toHaveBeenCalledTimes(1);
  });
});
