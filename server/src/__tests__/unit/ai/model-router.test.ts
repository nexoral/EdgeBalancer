jest.mock('../../../modules/ai/config/models', () => ({
  MODEL_LADDER: [
    { provider: 'openrouter', model: 'free-a' },
    { provider: 'openrouter', model: 'free-b' },
    { provider: 'groq', model: 'paid-best' },
    { provider: 'groq', model: 'paid-small' },
    { provider: 'gemini', model: 'gemini-fast' },
    { provider: 'nvidia', model: 'nvidia-fast' },
    { provider: 'nvidia', model: 'nvidia-second' },
  ],
}));

jest.mock('../../../modules/ai/services/model-provider.service', () => ({
  getApiKey: jest.fn(() => 'test-key'),
  createChatModel: jest.fn(),
}));

jest.mock('../../../modules/ai/services/quota.service', () => ({
  MODEL_COOLDOWN_SECONDS: 60,
  modelCooldownFor: jest.fn(() => 60),
  isProviderExhausted: jest.fn(async () => false),
  isModelExhausted: jest.fn(async () => false),
  markProviderExhausted: jest.fn(async () => undefined),
  markModelExhausted: jest.fn(async () => undefined),
}));

import { invokeWithFallback, createRouterState } from '../../../modules/ai/services/model-router.service';
import { AIMessageChunk } from '@langchain/core/messages';
import { createChatModel, getApiKey } from '../../../modules/ai/services/model-provider.service';
import {
  isModelExhausted,
  isProviderExhausted,
  markModelExhausted,
  markProviderExhausted,
} from '../../../modules/ai/services/quota.service';

const mockedCreate = createChatModel as jest.Mock;
const mockedGetApiKey = getApiKey as jest.Mock;
const mockedProviderExhausted = isProviderExhausted as jest.Mock;
const mockedModelExhausted = isModelExhausted as jest.Mock;

/** Stands in for a chat model whose invoke either resolves or throws. */
const chatModel = (behaviour: () => any) => ({
  bindTools: () => ({ invoke: async () => behaviour() }),
});

const answers = () => chatModel(() => ({ content: 'ok' }));
const throws = (error: any) => chatModel(() => { throw error; });
const rateLimited = (message: string) => Object.assign(new Error(message), { status: 429 });

const run = () => invokeWithFallback({ messages: [], tools: [], attempts: [], emit: jest.fn() });

describe('invokeWithFallback', () => {
  beforeEach(() => {
    mockedGetApiKey.mockReturnValue('test-key');
    mockedProviderExhausted.mockResolvedValue(false);
    mockedModelExhausted.mockResolvedValue(false);
  });

  it('returns the first ladder entry that answers', async () => {
    mockedCreate.mockImplementation(answers);

    expect((await run()).model).toBe('free-a');
    expect(mockedCreate).toHaveBeenCalledTimes(1);
  });

  it('falls through to the next model when one fails', async () => {
    mockedCreate.mockImplementationOnce(() => throws(new Error('boom'))).mockImplementation(answers);

    expect((await run()).model).toBe('free-b');
  });

  it('does not retry a model that already failed earlier in the same run', async () => {
    const state = createRouterState();
    const call = () => invokeWithFallback({ messages: [], tools: [], attempts: [], emit: jest.fn(), state });

    mockedCreate.mockImplementationOnce(() => throws(new Error('boom'))).mockImplementation(answers);

    expect((await call()).model).toBe('free-b');
    // free-a is remembered as broken, so the second call starts at free-b instead of retrying it.
    expect((await call()).model).toBe('free-b');
    expect(mockedCreate).toHaveBeenCalledTimes(3);
  });

  it('names the model being switched to, not the one that just failed', async () => {
    mockedCreate.mockImplementationOnce(() => throws(new Error('boom'))).mockImplementation(answers);

    const emit = jest.fn();
    await invokeWithFallback({ messages: [], tools: [], attempts: [], emit });

    const switches = emit.mock.calls.filter(([event]) => event === 'model_switch');
    expect(switches).toHaveLength(1);
    expect(switches[0][1]).toMatchObject({ from: 'free-a', to: 'free-b', reason: 'boom' });
  });

  it('says nothing when the first model answers', async () => {
    mockedCreate.mockImplementation(answers);

    const emit = jest.fn();
    await invokeWithFallback({ messages: [], tools: [], attempts: [], emit });

    expect(emit).not.toHaveBeenCalled();
  });

  it('does not report a switch for a model skipped by its cooldown', async () => {
    mockedModelExhausted.mockImplementation(async (model: string) => model === 'free-a');
    mockedCreate.mockImplementation(answers);

    const emit = jest.fn();
    expect((await invokeWithFallback({ messages: [], tools: [], attempts: [], emit })).model).toBe('free-b');
    expect(emit).not.toHaveBeenCalled();
  });

  it('records every attempt in order', async () => {
    mockedCreate.mockImplementationOnce(() => throws(new Error('boom'))).mockImplementation(answers);

    const attempts: any[] = [];
    await invokeWithFallback({ messages: [], tools: [], attempts, emit: jest.fn() });

    expect(attempts).toEqual([
      { provider: 'openrouter', model: 'free-a', ok: false, error: 'boom' },
      { provider: 'openrouter', model: 'free-b', ok: true },
    ]);
  });

  it('skips a whole provider once its key is rejected', async () => {
    mockedCreate
      .mockImplementationOnce(() => throws(Object.assign(new Error('bad key'), { status: 401 })))
      .mockImplementation(answers);

    expect((await run()).model).toBe('paid-best');
  });
});

describe('quota handling', () => {
  beforeEach(() => {
    mockedGetApiKey.mockReturnValue('test-key');
    mockedProviderExhausted.mockResolvedValue(false);
    mockedModelExhausted.mockResolvedValue(false);
  });

  it('stands OpenRouter down for everyone when the daily allowance is gone', async () => {
    mockedCreate
      .mockImplementationOnce(() => throws(rateLimited('Rate limit exceeded: free-models-per-day')))
      .mockImplementation(answers);

    expect((await run()).model).toBe('paid-best');
    expect(markProviderExhausted).toHaveBeenCalledWith('openrouter');
  });

  it('passes a Retry-After header through as the cooldown', async () => {
    mockedProviderExhausted.mockImplementation(async (p: string) => p === 'openrouter');
    mockedCreate
      .mockImplementationOnce(() => throws(Object.assign(rateLimited('slow down'), {
        headers: { 'retry-after': '12' },
      })))
      .mockImplementation(answers);

    await run();

    expect(markModelExhausted).toHaveBeenCalledWith('paid-best', 12, 60);
  });

  it('reads Retry-After from a Headers-style object too', async () => {
    mockedProviderExhausted.mockImplementation(async (p: string) => p === 'openrouter');
    mockedCreate
      .mockImplementationOnce(() => throws(Object.assign(rateLimited('slow down'), {
        response: { headers: { get: (name: string) => (name === 'retry-after' ? '30' : null) } },
      })))
      .mockImplementation(answers);

    await run();

    expect(markModelExhausted).toHaveBeenCalledWith('paid-best', 30, 60);
  });

  it('leaves the cooldown to the default when no Retry-After is sent', async () => {
    mockedProviderExhausted.mockImplementation(async (p: string) => p === 'openrouter');
    mockedCreate
      .mockImplementationOnce(() => throws(rateLimited('slow down')))
      .mockImplementation(answers);

    await run();

    expect(markModelExhausted).toHaveBeenCalledWith('paid-best', undefined, 60);
  });

  it('stands OpenRouter down on a burst 429 too — the free tier is not reliable enough to retry', async () => {
    mockedCreate
      .mockImplementationOnce(() => throws(rateLimited('Rate limit exceeded, please slow down')))
      .mockImplementation(answers);

    // Not free-b: the whole provider is skipped, so the run drops straight to Groq.
    expect((await run()).model).toBe('paid-best');
    expect(markProviderExhausted).toHaveBeenCalledWith('openrouter');
  });

  it('ignores Retry-After for OpenRouter — the cooldown is always the full 24h', async () => {
    mockedCreate
      .mockImplementationOnce(() => throws(Object.assign(rateLimited('slow down'), {
        headers: { 'retry-after': '5' },
      })))
      .mockImplementation(answers);

    await run();

    expect(markProviderExhausted).toHaveBeenCalledWith('openrouter');
  });

  it('does not share an ordinary failure with other users', async () => {
    mockedCreate.mockImplementationOnce(() => throws(new Error('socket hang up'))).mockImplementation(answers);

    await run();

    expect(markProviderExhausted).not.toHaveBeenCalled();
    expect(markModelExhausted).not.toHaveBeenCalled();
  });

  it('stands a single Groq model down on its own 429', async () => {
    mockedProviderExhausted.mockImplementation(async (p: string) => p === 'openrouter');
    mockedCreate
      .mockImplementationOnce(() => throws(rateLimited('Requests rate limit exceeded')))
      .mockImplementation(answers);

    expect((await run()).model).toBe('paid-small');
    expect(markModelExhausted).toHaveBeenCalledWith('paid-best', undefined, 60);
  });

  it('stands Gemini down for 24h on daily 429 and 60s on minute 429', async () => {
    mockedProviderExhausted.mockImplementation(async (p: string) => p !== 'gemini');
    mockedCreate.mockImplementation(() => throws(rateLimited('Quota exceeded for requests per day (RPD)')));

    await expect(run()).rejects.toThrow('All AI models are unavailable right now due to rate limits.');
    expect(markProviderExhausted).toHaveBeenCalledWith('gemini');

    jest.clearAllMocks();
    mockedGetApiKey.mockReturnValue('test-key');
    mockedProviderExhausted.mockImplementation(async (p: string) => p !== 'gemini');
    mockedModelExhausted.mockResolvedValue(false);
    mockedCreate.mockImplementation(() => throws(rateLimited('Resource exhausted: RPM limit reached')));

    await expect(run()).rejects.toThrow('All AI models are unavailable right now due to rate limits.');
    expect(markModelExhausted).toHaveBeenCalledWith('gemini-fast', undefined, 60);
  });

  it('stands NVIDIA down for 24h on daily 429 and 60s on minute 429', async () => {
    mockedProviderExhausted.mockImplementation(async (p: string) => p !== 'nvidia');
    mockedCreate.mockImplementation(() => throws(rateLimited('Daily request quota exceeded')));

    await expect(run()).rejects.toThrow('All AI models are unavailable right now due to rate limits.');
    expect(markProviderExhausted).toHaveBeenCalledWith('nvidia');

    jest.clearAllMocks();
    mockedGetApiKey.mockReturnValue('test-key');
    mockedProviderExhausted.mockImplementation(async (p: string) => p !== 'nvidia');
    mockedModelExhausted.mockResolvedValue(false);
    mockedCreate.mockImplementation(() => throws(rateLimited('Too many requests per minute')));

    await expect(run()).rejects.toThrow('All AI models are unavailable right now due to rate limits.');
    expect(markProviderExhausted).toHaveBeenCalledWith('nvidia', 60);
    // Only the first NVIDIA model is called before the whole provider is stood down.
    expect(mockedCreate).toHaveBeenCalledTimes(1);
  });

  it('skips every model of a provider already in cooldown', async () => {
    mockedProviderExhausted.mockImplementation(async (p: string) => p === 'openrouter');
    mockedCreate.mockImplementation(answers);

    expect((await run()).model).toBe('paid-best');
    // Both free models skipped without a single HTTP call.
    expect(mockedCreate).toHaveBeenCalledTimes(1);
  });

  it('skips an individually exhausted model', async () => {
    mockedModelExhausted.mockImplementation(async (m: string) => m === 'free-a');
    mockedCreate.mockImplementation(answers);

    expect((await run()).model).toBe('free-b');
  });

  it('sanitizes raw provider details when all models fail', async () => {
    mockedCreate.mockImplementation(() =>
      throws(
        rateLimited(
          '429 Rate limit reached in organization org_12345. Upgrade at https://console.groq.com/settings/billing Troubleshooting URL: https://docs.langchain.com/oss/javascript/langchain/errors/MODEL_RATE_LIMIT/',
        ),
      ),
    );

    await expect(run()).rejects.toThrow(
      'All AI models are unavailable right now due to rate limits. Please try again in a moment.',
    );
  });

  it('tries preferredProvider models first and falls back to the normal ladder when exhausted', async () => {
    mockedCreate.mockImplementation(answers);

    const preferred = await invokeWithFallback({
      messages: [],
      tools: [],
      attempts: [],
      emit: jest.fn(),
      preferredProvider: 'gemini',
    });
    expect(preferred.model).toBe('gemini-fast');

    mockedProviderExhausted.mockImplementation(async (p: string) => p === 'gemini');
    const fallback = await invokeWithFallback({
      messages: [],
      tools: [],
      attempts: [],
      emit: jest.fn(),
      preferredProvider: 'gemini',
    });
    expect(fallback.model).toBe('free-a');
  });

  it('streams prose tokens incrementally and emits model_active on first chunk', async () => {
    mockedCreate.mockImplementation(() => ({
      bindTools: () => ({
        stream: async function* () {
          yield new AIMessageChunk({ content: 'Hello ' });
          yield new AIMessageChunk({ content: 'world' });
        },
      }),
    }));

    const emit = jest.fn();
    const res = await invokeWithFallback({ messages: [], tools: [], attempts: [], emit });

    expect(res.response.content).toBe('Hello world');
    expect(emit).toHaveBeenCalledWith('model_active', { model: 'free-a' });
    expect(emit).toHaveBeenCalledWith('token', { text: 'Hello ' });
    expect(emit).toHaveBeenCalledWith('token', { text: 'world' });
  });

  it('suppresses token events for tool_call_chunks and raw JSON leaks', async () => {
    mockedCreate.mockImplementation(() => ({
      bindTools: () => ({
        stream: async function* () {
          yield new AIMessageChunk({
            content: '',
            tool_call_chunks: [{ name: 'list_zones', args: '{}', id: 'call_1', index: 0 }],
          });
          yield new AIMessageChunk({ content: '{"type":"functionCall"}' });
        },
      }),
    }));

    const emit = jest.fn();
    const res = await invokeWithFallback({ messages: [], tools: [], attempts: [], emit });

    const tokenEvents = emit.mock.calls.filter(([name]) => name === 'token');
    expect(tokenEvents).toHaveLength(0);
    expect(res.response.tool_calls).toHaveLength(1);
    expect(res.response.tool_calls?.[0]?.name).toBe('list_zones');
  });
});
