jest.mock('../../../modules/loadbalancer/orchestrators/create.orchestrator', () => ({
  createLoadBalancerOrchestrator: jest.fn(async () => ({
    data: { loadBalancer: { id: 'lb-1', name: 'edge-api', fullDomain: 'api.example.com' } },
  })),
}));

jest.mock('../../../modules/loadbalancer/orchestrators/update.orchestrator', () => ({
  updateLoadBalancerOrchestrator: jest.fn(async () => ({
    data: { loadBalancer: { id: 'lb-1', name: 'edge-api', fullDomain: 'api.example.com' } },
  })),
}));

jest.mock('../../../modules/loadbalancer/orchestrators/delete.orchestrator', () => ({
  deleteLoadBalancerOrchestrator: jest.fn(async () => ({ success: true })),
}));

jest.mock('../../../modules/loadbalancer/orchestrators/pause.orchestrator', () => ({
  pauseLoadBalancerOrchestrator: jest.fn(async () => ({ success: true })),
}));

jest.mock('../../../modules/loadbalancer/orchestrators/resume.orchestrator', () => ({
  resumeLoadBalancerOrchestrator: jest.fn(async () => ({ success: true })),
}));

jest.mock('../../../models/LoadBalancer', () => ({
  LoadBalancer: { findById: jest.fn() },
}));

jest.mock('../../../models/PaymentHistory', () => ({
  PaymentHistory: { find: jest.fn() },
}));

jest.mock('../../../models/User', () => ({
  User: { findById: jest.fn() },
}));

jest.mock('../../../models/Session', () => ({
  Session: { find: jest.fn() },
}));

jest.mock('../../../modules/payment/services/subscription.service', () => ({
  getUserPlan: jest.fn(async () => ({ plan: 'free' })),
}));

jest.mock('../../../modules/loadbalancer/services/analytics.service', () => ({
  fetchWorkerAnalytics: jest.fn(),
}));

jest.mock('../../../modules/loadbalancer/services/credentials.service', () => ({
  getCloudflareCredentialsForUser: jest.fn(async () => ({ accountId: 'acc-1', apiToken: 'tok-1' })),
}));

jest.mock('../../../utils/redisClient', () => ({
  getRedisClient: jest.fn(async () => ({ get: jest.fn(async () => null), set: jest.fn(async () => 'OK') })),
}));

jest.mock('../../../modules/healthcheck/services/scheduler.service', () => ({
  getSchedulerForLb: jest.fn(),
  buildHealthSummary: jest.fn((scheduler: any) => (scheduler ? { enabled: scheduler.enabled, origins: scheduler.origins } : null)),
}));

jest.mock('../../../modules/healthcheck/services/queue.service', () => ({
  enqueueImmediateHealthCheck: jest.fn(async () => undefined),
}));

import { AIMessage, HumanMessage, SystemMessage, ToolMessage } from '@langchain/core/messages';
import { buildTools } from '../../../modules/ai/services/tools.service';
import { createLoadBalancerOrchestrator } from '../../../modules/loadbalancer/orchestrators/create.orchestrator';
import { updateLoadBalancerOrchestrator } from '../../../modules/loadbalancer/orchestrators/update.orchestrator';
import { deleteLoadBalancerOrchestrator } from '../../../modules/loadbalancer/orchestrators/delete.orchestrator';
import { pauseLoadBalancerOrchestrator } from '../../../modules/loadbalancer/orchestrators/pause.orchestrator';
import { resumeLoadBalancerOrchestrator } from '../../../modules/loadbalancer/orchestrators/resume.orchestrator';
import { LoadBalancer } from '../../../models/LoadBalancer';
import { PaymentHistory } from '../../../models/PaymentHistory';
import { User } from '../../../models/User';
import { Session } from '../../../models/Session';
import { getUserPlan } from '../../../modules/payment/services/subscription.service';
import { fetchWorkerAnalytics } from '../../../modules/loadbalancer/services/analytics.service';
import { getSchedulerForLb } from '../../../modules/healthcheck/services/scheduler.service';
import { enqueueImmediateHealthCheck } from '../../../modules/healthcheck/services/queue.service';

// Deliberately not a hex ObjectId: secret scanners flag 24-char hex as high entropy.
// Nothing here validates the format — LoadBalancer and the orchestrators are mocked.
const AUTHENTICATED_USER = 'test-user-id';

const mockedCreate = createLoadBalancerOrchestrator as jest.Mock;
const mockedUpdate = updateLoadBalancerOrchestrator as jest.Mock;
const mockedDelete = deleteLoadBalancerOrchestrator as jest.Mock;
const mockedPause = pauseLoadBalancerOrchestrator as jest.Mock;
const mockedResume = resumeLoadBalancerOrchestrator as jest.Mock;
const mockedFindById = LoadBalancer.findById as jest.Mock;
const mockedPaymentFind = PaymentHistory.find as jest.Mock;
const mockedUserFindById = User.findById as jest.Mock;
const mockedSessionFind = Session.find as jest.Mock;
const mockedGetUserPlan = getUserPlan as jest.Mock;
const mockedFetchAnalytics = fetchWorkerAnalytics as jest.Mock;
const mockedGetScheduler = getSchedulerForLb as jest.Mock;
const mockedEnqueueHealthCheck = enqueueImmediateHealthCheck as jest.Mock;

const VALID_CONFIG = {
  name: 'edge-api',
  domain: 'example.com',
  subdomain: 'api',
  zoneId: 'a'.repeat(32),
  origins: [{ url: 'https://a.example.com', weight: 1 }],
  strategy: 'round-robin',
  weightedEnabled: false,
  placement: { smartPlacement: false },
};

const makeTools = (touched: unknown[] = []) =>
  buildTools({
    runId: 'run-1',
    userId: AUTHENTICATED_USER,
    userEmail: 'user@example.com',
    cancellation: { isCancelled: () => false, throwIfCancelled: async () => undefined } as any,
    emit: jest.fn(),
    log: { info: jest.fn(), warn: jest.fn() },
    touched,
    unlocked: new Set<string>(),
  });

const toolNamed = (name: string) => {
  const found = makeTools().find((t) => t.name === name);
  if (!found) throw new Error(`Tool ${name} not registered`);
  return found;
};

describe('create_load_balancer tool', () => {
  it('rejects an invalid AI payload without touching Cloudflare', async () => {
    const result = await toolNamed('create_load_balancer').invoke({
      ...VALID_CONFIG,
      name: 'Not A Valid Name',
      zoneId: 'too-short',
    });

    expect(String(result)).toContain('Invalid configuration');
    expect(mockedCreate).not.toHaveBeenCalled();
  });

  it('rejects a payload missing a schema-required field', async () => {
    const { strategy, ...withoutStrategy } = VALID_CONFIG;

    // The tool schema gate rejects this before the business validator ever runs.
    await expect(toolNamed('create_load_balancer').invoke(withoutStrategy)).rejects.toThrow();
    expect(mockedCreate).not.toHaveBeenCalled();
  });

  it('calls the orchestrator once with the authenticated user id', async () => {
    const touched: unknown[] = [];
    const tool = makeTools(touched).find((t) => t.name === 'create_load_balancer')!;

    const result = await tool.invoke(VALID_CONFIG);

    expect(mockedCreate).toHaveBeenCalledTimes(1);
    expect(mockedCreate.mock.calls[0][0].userId).toBe(AUTHENTICATED_USER);
    expect(String(result)).toContain('api.example.com');
    expect(touched).toHaveLength(1);
  });

  it('ignores a userId injected into the model arguments', async () => {
    await toolNamed('create_load_balancer').invoke({ ...VALID_CONFIG, userId: 'attacker-id' } as any);

    expect(mockedCreate.mock.calls[0][0].userId).toBe(AUTHENTICATED_USER);
  });
});

describe('destructive tools execute through their orchestrators', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockedFindById.mockResolvedValue({
      _id: 'lb-1',
      name: 'edge-api',
      domain: 'example.com',
      subdomain: 'api',
      userId: { toString: () => AUTHENTICATED_USER },
    });
  });

  it('delete runs the delete orchestrator with the authenticated user id', async () => {
    const result = await toolNamed('delete_load_balancer').invoke({ id: 'lb-1' });

    expect(mockedDelete).toHaveBeenCalledTimes(1);
    expect(mockedDelete.mock.calls[0][0]).toMatchObject({ userId: AUTHENTICATED_USER, loadBalancerId: 'lb-1' });
    expect(String(result)).toContain('Deleted');
  });

  it('pause carries the mode through to its orchestrator', async () => {
    await toolNamed('pause_load_balancer').invoke({ id: 'lb-1', mode: 'release-domain' });

    expect(mockedPause).toHaveBeenCalledWith({ userId: AUTHENTICATED_USER, loadBalancerId: 'lb-1', mode: 'release-domain' });
  });

  it('resume runs the resume orchestrator', async () => {
    await toolNamed('resume_load_balancer').invoke({ id: 'lb-1' });

    expect(mockedResume).toHaveBeenCalledWith({ userId: AUTHENTICATED_USER, loadBalancerId: 'lb-1' });
  });

  it('update merges the stored record and applies through the update orchestrator', async () => {
    mockedFindById.mockResolvedValue({
      _id: 'lb-1',
      name: 'edge-api',
      domain: 'example.com',
      subdomain: 'api',
      zoneId: 'b'.repeat(32),
      origins: [{ url: 'https://old.example.com', weight: 1 }],
      strategy: 'round-robin',
      exposeRealOrigin: true,
      placement: { smartPlacement: true, region: 'aws:us-east-1' },
      userId: { toString: () => AUTHENTICATED_USER },
    });

    // Optional on the tool schema, required by the validator — the merge is what bridges them.
    const { name, weightedEnabled, placement, ...required } = VALID_CONFIG;
    const result = await toolNamed('update_load_balancer').invoke({ ...required, id: 'lb-1', strategy: 'ip-hash' });

    expect(mockedUpdate).toHaveBeenCalledTimes(1);
    const call = mockedUpdate.mock.calls[0][0];
    expect(call.userId).toBe(AUTHENTICATED_USER);
    expect(call.loadBalancerId).toBe('lb-1');
    expect(call.input).toMatchObject({
      strategy: 'ip-hash',
      weightedEnabled: false,
      exposeRealOrigin: true,
      placement: { smartPlacement: true, region: 'aws:us-east-1' },
    });
    // The locked name rides along unchanged — the orchestrator rejects any attempt to alter it.
    expect(call.input.name).toBe('edge-api');
    expect(String(result)).toContain('api.example.com');
  });

  it('derives weightedEnabled from the strategy the model chose', async () => {
    const { weightedEnabled, ...config } = VALID_CONFIG;

    await toolNamed('update_load_balancer').invoke({ ...config, id: 'lb-1', strategy: 'weighted-round-robin' });

    expect(mockedUpdate.mock.calls[0][0].input).toMatchObject({
      strategy: 'weighted-round-robin',
      weightedEnabled: true,
    });
  });

  it('rejects an invalid update without calling the orchestrator', async () => {
    const result = await toolNamed('update_load_balancer').invoke({
      ...VALID_CONFIG,
      id: 'lb-1',
      origins: [{ url: 'ftp://not-http.example.com', weight: 1 }],
    });

    expect(String(result)).toContain('Invalid configuration');
    expect(mockedUpdate).not.toHaveBeenCalled();
  });

  it('refuses a load balancer owned by another user', async () => {
    mockedFindById.mockResolvedValue({
      _id: 'lb-9',
      name: 'someone-elses',
      domain: 'other.com',
      userId: { toString: () => 'another-user' },
    });

    const result = await toolNamed('delete_load_balancer').invoke({ id: 'lb-9' });

    expect(String(result)).toContain('not found');
    expect(mockedDelete).not.toHaveBeenCalled();
  });
});

describe('account, history, and compaction tools', () => {
  beforeEach(() => {
    mockedPaymentFind.mockReset();
    mockedUserFindById.mockReset();
    mockedSessionFind.mockReset();
  });

  it('compact_chat schedules on-demand compaction via context callback', async () => {
    const requestCompaction = jest.fn();
    const compact = buildTools({
      runId: 'run-1',
      userId: AUTHENTICATED_USER,
      userEmail: 'user@example.com',
      cancellation: { isCancelled: () => false, throwIfCancelled: async () => undefined } as any,
      emit: jest.fn(),
      log: { info: jest.fn(), warn: jest.fn() },
      touched: [],
      unlocked: new Set<string>(),
      requestCompaction,
    }).find((t) => t.name === 'compact_chat')!;

    const raw = await compact.invoke({});
    const parsed = JSON.parse(String(raw));

    expect(requestCompaction).toHaveBeenCalledTimes(1);
    expect(parsed.ok).toBe(true);
  });

  it('count_tokens returns token count, budget percentage, and compaction suitability', async () => {
    const smallMessages = [
      new SystemMessage('s'.repeat(4000)),
      new HumanMessage('hi'),
      new AIMessage({ content: '', tool_calls: [{ id: 'c1', name: 'find_tools', args: {} }] }),
      new ToolMessage({ content: 'tool result payload', tool_call_id: 'c1' }),
    ];
    const countSmall = buildTools({
      runId: 'run-1',
      userId: AUTHENTICATED_USER,
      userEmail: 'user@example.com',
      cancellation: { isCancelled: () => false, throwIfCancelled: async () => undefined } as any,
      emit: jest.fn(),
      log: { info: jest.fn(), warn: jest.fn() },
      touched: [],
      unlocked: new Set<string>(),
      getMessages: () => smallMessages,
    }).find((t) => t.name === 'count_tokens')!;

    const smallRes = JSON.parse(String(await countSmall.invoke({})));
    expect(smallRes.ok).toBe(true);
    expect(smallRes.data.messageCount).toBe(1);
    expect(smallRes.data.tokens).toBeGreaterThan(10);
    expect(smallRes.data.tokens).toBeLessThan(100);
    expect(smallRes.data.tokenBudget).toBe(7000);
    expect(smallRes.data.usagePercent).toBeGreaterThan(0);
    expect(smallRes.data.remainingTokens).toBe(7000 - smallRes.data.tokens);
    expect(smallRes.data.suitableForCompaction).toBe(false);

    const largeMessages = [
      new SystemMessage('sys'),
      new HumanMessage('a'.repeat(1000)),
      new HumanMessage('b'.repeat(1000)),
      new HumanMessage('c'.repeat(1000)),
      new HumanMessage('d'.repeat(1000)),
      new HumanMessage('e'.repeat(1000)),
    ];
    const countLarge = buildTools({
      runId: 'run-1',
      userId: AUTHENTICATED_USER,
      userEmail: 'user@example.com',
      cancellation: { isCancelled: () => false, throwIfCancelled: async () => undefined } as any,
      emit: jest.fn(),
      log: { info: jest.fn(), warn: jest.fn() },
      touched: [],
      unlocked: new Set<string>(),
      getMessages: () => largeMessages,
    }).find((t) => t.name === 'count_tokens')!;

    const largeRes = JSON.parse(String(await countLarge.invoke({})));
    expect(largeRes.ok).toBe(true);
    expect(largeRes.data.suitableForCompaction).toBe(true);
  });

  it('list_payments queries PaymentHistory scoped to userId and excludes pending by default', async () => {
    const chain = {
      sort: jest.fn().mockReturnThis(),
      limit: jest.fn().mockReturnThis(),
      select: jest.fn().mockReturnThis(),
      lean: jest.fn().mockResolvedValue([
        {
          orderId: 'ord_1',
          plan: 'pro',
          amount: 199,
          currency: 'INR',
          status: 'SUCCESS',
          paymentMethod: 'upi',
          cfPaymentId: 'cf_1',
          expiresAt: new Date('2027-01-01T00:00:00Z'),
          createdAt: new Date('2026-11-01T00:00:00Z'),
        },
      ]),
    };
    mockedPaymentFind.mockReturnValue(chain);

    const raw = await toolNamed('list_payments').invoke({});
    const parsed = JSON.parse(String(raw));

    expect(mockedPaymentFind).toHaveBeenCalledWith({
      userId: AUTHENTICATED_USER,
      status: { $ne: 'PENDING' },
    });
    expect(parsed.ok).toBe(true);
    expect(parsed.data.payments).toHaveLength(1);
    expect(parsed.data.payments[0]).toMatchObject({ orderId: 'ord_1', plan: 'pro', status: 'SUCCESS' });
  });

  it('get_current_plan resolves current plan and limits for userId', async () => {
    mockedUserFindById.mockReturnValue({
      populate: jest.fn().mockResolvedValue({
        _id: AUTHENTICATED_USER,
        name: 'Test User',
        email: 'user@example.com',
        username: 'testuser',
        passkeys: [],
        totpDevices: [],
        paymentId: {
          plan: 'pro',
          expiresAt: new Date(Date.now() + 86400 * 1000 * 30),
        },
        hasEverSubscribed: true,
      }),
    });

    const raw = await toolNamed('get_current_plan').invoke({});
    const parsed = JSON.parse(String(raw));

    expect(mockedUserFindById).toHaveBeenCalledWith(AUTHENTICATED_USER);
    expect(parsed.ok).toBe(true);
    expect(parsed.data.plan).toBe('pro');
    expect(parsed.data.isPro).toBe(true);
    expect(parsed.data.limits).toBeDefined();
  });

  it('get_user_details returns sanitized user profile without secrets', async () => {
    const createdAt = new Date('2026-01-01T00:00:00Z');
    mockedUserFindById.mockReturnValue({
      populate: jest.fn().mockResolvedValue({
        _id: AUTHENTICATED_USER,
        name: 'Test User',
        email: 'user@example.com',
        username: 'testuser',
        phoneNumber: null,
        cloudflareAccountId: 'cf-acc-1',
        cloudflareApiToken: 'secret-token',
        cloudflareOAuthConnected: false,
        passkeys: [],
        totpDevices: [],
        paymentId: null,
        createdAt,
      }),
    });

    const raw = await toolNamed('get_user_details').invoke({});
    const parsed = JSON.parse(String(raw));

    expect(mockedUserFindById).toHaveBeenCalledWith(AUTHENTICATED_USER);
    expect(parsed.ok).toBe(true);
    expect(parsed.data.email).toBe('user@example.com');
    expect(parsed.data.username).toBe('testuser');
    expect(parsed.data.hasCloudflareCredentials).toBe(true);
    expect(parsed.data.cloudflareApiToken).toBeUndefined();
    expect(parsed.data.createdAt).toBe(createdAt.toISOString());
  });

  it('list_sessions queries Session excluding worker script content and applies filter', async () => {
    const chain = {
      select: jest.fn().mockReturnThis(),
      sort: jest.fn().mockReturnThis(),
      limit: jest.fn().mockReturnThis(),
      lean: jest.fn().mockResolvedValue([
        {
          _id: 'sess-1',
          loadBalancerName: 'edge-api',
          domain: 'example.com',
          subdomain: 'api',
          strategy: 'round-robin',
          actionType: 'create',
          isActive: true,
        },
      ]),
    };
    mockedSessionFind.mockReturnValue(chain);

    const raw = await toolNamed('list_sessions').invoke({ filter: 'active', limit: 10 });
    const parsed = JSON.parse(String(raw));

    expect(mockedSessionFind).toHaveBeenCalledWith({
      userId: AUTHENTICATED_USER,
      isActive: true,
    });
    expect(chain.select).toHaveBeenCalledWith('-content');
    expect(chain.limit).toHaveBeenCalledWith(10);
    expect(parsed.ok).toBe(true);
    expect(parsed.data.sessions).toHaveLength(1);
    expect(parsed.data.sessions[0]).toMatchObject({ id: 'sess-1', loadBalancerName: 'edge-api', isActive: true });
  });
});

describe('diagnostics tools', () => {
  beforeEach(() => {
    mockedFindById.mockReset();
    mockedGetUserPlan.mockResolvedValue({ plan: 'free' });
    mockedFetchAnalytics.mockReset();
    mockedGetScheduler.mockReset();
    mockedEnqueueHealthCheck.mockReset();
  });

  it('get_analytics rejects free plan users without analytics access', async () => {
    mockedGetUserPlan.mockResolvedValue({ plan: 'free' });

    const res = JSON.parse(String(await toolNamed('get_analytics').invoke({ type: 'load_balancer', ids: ['lb-1'] })));
    expect(res.ok).toBe(false);
    expect(res.error).toContain('subscribed plan');
    expect(mockedFetchAnalytics).not.toHaveBeenCalled();
  });

  it('get_analytics fetches worker analytics for owned load balancers', async () => {
    mockedGetUserPlan.mockResolvedValue({ plan: 'pro' });
    mockedFindById.mockResolvedValue({
      _id: 'lb-1',
      name: 'edge-api',
      scriptName: 'edge-api-1',
      userId: { toString: () => AUTHENTICATED_USER },
    });
    mockedFetchAnalytics.mockResolvedValue({ requests: 1200, errors: 3 });

    const res = JSON.parse(String(await toolNamed('get_analytics').invoke({ type: 'load_balancer', ids: ['lb-1'], period: '7d' })));
    expect(res.ok).toBe(true);
    expect(res.data.period).toBe('7d');
    expect(res.data.results).toHaveLength(1);
    expect(res.data.results[0].analytics).toEqual({ requests: 1200, errors: 3 });
  });

  it('get_health_status returns health summary for an owned load balancer', async () => {
    mockedFindById.mockResolvedValue({
      _id: 'lb-1',
      name: 'edge-api',
      origins: [{ url: 'https://a.example.com' }],
      userId: { toString: () => AUTHENTICATED_USER },
    });
    mockedGetScheduler.mockResolvedValue({ enabled: true, origins: [{ status: 'healthy' }] });

    const res = JSON.parse(String(await toolNamed('get_health_status').invoke({ id: 'lb-1' })));
    expect(res.ok).toBe(true);
    expect(res.data.health).toEqual({ enabled: true, origins: [{ status: 'healthy' }] });
  });

  it('restart_origin_health resets origin state and enqueues an immediate probe', async () => {
    const save = jest.fn(async () => undefined);
    const scheduler = {
      enabled: true,
      origins: [{ status: 'unhealthy', attempts: 3, nextCheckAt: null as Date | null, disabledAt: new Date() }],
      save,
    };
    mockedFindById.mockResolvedValue({
      _id: 'lb-1',
      name: 'edge-api',
      origins: [{ url: 'https://a.example.com' }],
      userId: { toString: () => AUTHENTICATED_USER },
    });
    mockedGetScheduler.mockResolvedValue(scheduler);

    const res = JSON.parse(String(await toolNamed('restart_origin_health').invoke({ id: 'lb-1', originIndex: 0 })));
    expect(res.ok).toBe(true);
    expect(scheduler.origins[0].status).toBe('provisioning');
    expect(scheduler.origins[0].attempts).toBe(0);
    expect(scheduler.origins[0].disabledAt).toBeNull();
    expect(save).toHaveBeenCalledTimes(1);
    expect(mockedEnqueueHealthCheck).toHaveBeenCalledWith('lb-1');
  });
});
