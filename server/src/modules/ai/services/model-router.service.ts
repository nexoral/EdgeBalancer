import type { BaseMessage } from '@langchain/core/messages';
import type { AIMessage, AIMessageChunk } from '@langchain/core/messages';
import type { StructuredToolInterface } from '@langchain/core/tools';
import { concat } from '@langchain/core/utils/stream';
import { MODEL_LADDER } from '../config/models';
import { createChatModel, getApiKey } from './model-provider.service';
import {
  isModelExhausted,
  isProviderExhausted,
  markModelExhausted,
  markProviderExhausted,
  modelCooldownFor,
} from './quota.service';
import type { RunLogger } from './log.service';
import type { AiEmitter, ModelAttempt, ModelDescriptor, ModelProvider } from '../types/ai.types';

const NOOP_LOGGER: RunLogger = { info: () => undefined, warn: () => undefined };

export interface InvokeResult {
  response: AIMessage;
  model: string;
}

// Shared by every call of one run: a model that fails once will fail again a second later.
export interface RouterState {
  skippedModels: Set<string>;
  deadProviders: Set<ModelProvider>;
  exhaustedProviders: Set<ModelProvider>;
}

export const createRouterState = (): RouterState => ({
  skippedModels: new Set(),
  deadProviders: new Set(),
  exhaustedProviders: new Set(),
});

// Process-wide cache of models unavailable on the current subscription tier (403 tier_not_allowed or 0 RPM).
export const disabledModels = new Set<string>();

const statusOf = (error: any): number | undefined =>
  error?.status ?? error?.statusCode ?? error?.response?.status;

// Providers bury the useful text at different depths depending on whether the SDK or the HTTP
// layer threw, so check every place it plausibly lands.
const messageOf = (error: any): string =>
  [
    error?.message,
    error?.error?.message,
    error?.response?.data?.error?.message,
    error?.response?.data?.message,
  ]
    .filter(Boolean)
    .join(' ');

// Upstream per-minute token/request caps clear shortly after the Retry-After window, so the
// provider's own header beats any fixed guess.
const retryAfterSeconds = (error: any): number | undefined => {
  const headers = error?.headers ?? error?.response?.headers;
  if (!headers) return undefined;

  const raw = typeof headers.get === 'function' ? headers.get('retry-after') : headers['retry-after'];
  const seconds = Number(raw);

  return Number.isFinite(seconds) && seconds > 0 ? seconds : undefined;
};

const isTierRestricted = (error: any): boolean => {
  const status = statusOf(error);
  const msg = messageOf(error);
  const limitReq =
    typeof error?.headers?.get === 'function'
      ? error.headers.get('x-ratelimit-limit-req-minute')
      : (error?.headers?.['x-ratelimit-limit-req-minute'] ?? error?.response?.headers?.['x-ratelimit-limit-req-minute']);

  // Model disabled, unsupported tier, or decommissioned (404/403/0 RPM)
  if (status === 404 && /model|not found|no such model|unknown model/i.test(msg)) return true;
  if (status === 403 && /tier_not_allowed|subscription tier|not available|no endpoints/i.test(msg)) return true;
  if (status === 429 && String(limitReq).trim() === '0') return true;
  // OpenRouter upstream model congestion/unstable endpoint (dynamically disable this model, keep provider alive)
  if (status === 429 && /provider returned error|upstream error|temporarily unavailable/i.test(msg)) return true;
  return false;
};

const isAuthFailure = (error: any): boolean => {
  const status = statusOf(error);
  return status === 401 || status === 403 ||
    /\b(401|403|unauthorized|invalid api key|no api key)\b/i.test(messageOf(error));
};

type Disposition =
  | 'provider-exhausted'
  | 'provider-throttled'
  | 'model-exhausted'
  | 'provider-dead'
  | 'model-unsupported'
  | 'transient';

/**
 * Only the first three are shared with other users. A timeout or a 500 is this run's problem alone
 * and is skipped locally, so one user's bad minute never stands a model down for everybody.
 */
function classify(error: any, provider: ModelProvider): Disposition {
  if (isTierRestricted(error)) return 'model-unsupported';
  if (isAuthFailure(error)) return 'provider-dead';

  // OpenRouter free tier is account-wide, so any 429 stands the whole provider down for a day.
  // Groq, Gemini & NVIDIA separate daily quota exhaustion (RPD/TPD -> 24h provider stand-down) from rolling minute bursts (RPM/TPM -> 90s model cooldown).
  if (statusOf(error) === 429) {
    if (provider === 'openrouter') return 'provider-exhausted';
    if (provider === 'nvidia') {
      const msg = messageOf(error).toLowerCase();
      return /per day|\brpd\b|\btpd\b|daily/i.test(msg) ? 'provider-exhausted' : 'provider-throttled';
    }
    if (provider === 'groq' || provider === 'gemini') {
      const msg = messageOf(error).toLowerCase();
      if (/per day|\brpd\b|\btpd\b|daily/i.test(msg)) {
        return 'provider-exhausted';
      }
      return 'model-exhausted';
    }
    return 'model-exhausted';
  }

  return 'transient';
}

export async function invokeWithFallback(params: {
  messages: BaseMessage[];
  tools: StructuredToolInterface[];
  attempts: ModelAttempt[];
  emit: AiEmitter;
  log?: RunLogger;
  state?: RouterState;
  preferredProvider?: ModelProvider;
}): Promise<InvokeResult> {
  const {
    messages,
    tools,
    attempts,
    emit,
    log = NOOP_LOGGER,
    state = createRouterState(),
    preferredProvider,
  } = params;
  const { skippedModels, deadProviders, exhaustedProviders } = state;

  const ladder = preferredProvider
    ? [
        ...MODEL_LADDER.filter((d) => d.provider === preferredProvider),
        ...MODEL_LADDER.filter((d) => d.provider !== preferredProvider),
      ]
    : MODEL_LADDER;

  const candidates = ladder.filter(
    ({ provider, model }) =>
      !disabledModels.has(model) &&
      !deadProviders.has(provider) &&
      !exhaustedProviders.has(provider) &&
      Boolean(getApiKey(provider)) &&
      !skippedModels.has(model),
  );

  // Batch Redis quota lookups in one parallel round-trip instead of sequential awaits per model.
  const candidateProviders = [...new Set(candidates.map((c) => c.provider))];
  const [providerFlags, modelFlags] = await Promise.all([
    Promise.all(candidateProviders.map((p) => isProviderExhausted(p))),
    Promise.all(candidates.map((c) => isModelExhausted(c.model))),
  ]);
  const exhaustedProviderSet = new Set(candidateProviders.filter((_, i) => providerFlags[i]));
  const exhaustedModelSet = new Set(candidates.filter((_, i) => modelFlags[i]).map((c) => c.model));

  let lastError: Error | null = null;
  // Only models actually called — one skipped by a cooldown was never a candidate.
  let lastAttempted: string | null = null;

  for (const descriptor of candidates) {
    const { provider, model } = descriptor;

    if (deadProviders.has(provider) || exhaustedProviders.has(provider)) continue;
    if (exhaustedProviderSet.has(provider)) {
      log.info(`${provider} is in quota cooldown — skipping its models`);
      exhaustedProviders.add(provider);
      continue;
    }

    if (exhaustedModelSet.has(model)) continue;

    // Announced before the call so `to` is the replacement — the client renders "Falling back to".
    if (lastAttempted) {
      emit('model_switch', {
        from: lastAttempted,
        to: model,
        reason: lastError?.message ?? 'Previous model unavailable',
      });
    }

    lastAttempted = model;
    const startedAt = Date.now();

    try {
      log.info(`calling ${provider}/${model}…`);
      const response = await invokeOne(descriptor, messages, tools, emit);
      attempts.push({ provider, model, ok: true });
      log.info(`${model} replied in ${Date.now() - startedAt}ms`);
      return { response, model };
    } catch (error: any) {
      lastError = error;
      attempts.push({ provider, model, ok: false, error: error?.message ?? 'Unknown error' });

      const disposition = classify(error, provider);
      log.warn(`${model} failed after ${Date.now() - startedAt}ms (${disposition}): ${error?.message}`);

      const retryAfter = retryAfterSeconds(error);

      if (disposition === 'model-unsupported') {
        disabledModels.add(model);
        skippedModels.add(model);
        log.warn(`${model} is not supported on current subscription tier — dynamically disabled for future requests`);
      } else if (disposition === 'provider-dead') {
        deadProviders.add(provider);
      } else if (disposition === 'provider-exhausted') {
        exhaustedProviders.add(provider);
        await markProviderExhausted(provider);
        log.warn(`${provider} rate limited — standing the whole provider down for 24h`);
      } else if (disposition === 'provider-throttled') {
        exhaustedProviders.add(provider);
        await markProviderExhausted(provider, 60);
        log.warn(`${provider} account RPM limited — cooling down provider for 60s`);
      } else if (disposition === 'model-exhausted') {
        const cooldown = modelCooldownFor(provider);
        await markModelExhausted(model, retryAfter, cooldown);
        log.warn(`${model} rate limited — cooling down for ${retryAfter ?? cooldown}s`);
      } else {
        skippedModels.add(model);
      }
    }
  }

  throw new Error(friendlyUnavailableMessage(lastError));
}

function friendlyUnavailableMessage(error: unknown): string {
  const status = statusOf(error);
  const msg = messageOf(error);
  if (status === 429 || /rate limit|too many requests|quota/i.test(msg)) {
    return 'All AI models are unavailable right now due to rate limits. Please try again in a moment.';
  }
  if (status === 401 || status === 402 || status === 403 || /unauthorized|subscription|billing|api key/i.test(msg)) {
    return 'All AI models are unavailable due to a provider configuration issue.';
  }
  return 'All AI models are unavailable. Please try again shortly.';
}

const chunkTextOf = (chunk: AIMessageChunk): string => {
  if (typeof chunk.content === 'string') return chunk.content;
  if (!Array.isArray(chunk.content)) return '';
  return chunk.content
    .map((part: any) => (typeof part === 'string' ? part : part?.type === 'text' ? (part.text ?? '') : ''))
    .join('');
};

async function invokeOne(
  descriptor: ModelDescriptor,
  messages: BaseMessage[],
  tools: StructuredToolInterface[],
  emit: AiEmitter,
): Promise<AIMessage> {
  const chat = createChatModel(descriptor);

  if (!chat.bindTools) {
    throw new Error(`${descriptor.model} does not support tool calling`);
  }

  const bound = chat.bindTools(tools);
  if (typeof bound.stream !== 'function') {
    const res = (await bound.invoke(messages)) as AIMessage;
    emit('model_active', { model: descriptor.model });
    return res;
  }

  const stream = await bound.stream(messages);
  let accumulated: AIMessageChunk | undefined;
  let emittedActive = false;
  let suppressText = false;
  let streamingProse = false;
  let pendingPrefix = '';

  for await (const rawChunk of stream) {
    const chunk = rawChunk as AIMessageChunk;
    if (!emittedActive) {
      emittedActive = true;
      emit('model_active', { model: descriptor.model });
    }

    accumulated = accumulated ? concat(accumulated, chunk) : chunk;

    if ((chunk.tool_call_chunks?.length ?? 0) > 0 || (chunk.tool_calls?.length ?? 0) > 0) {
      suppressText = true;
      continue;
    }
    if (suppressText) continue;

    const text = chunkTextOf(chunk);
    if (!text) continue;

    if (!streamingProse) {
      pendingPrefix += text;
      const trimmed = pendingPrefix.trimStart();
      if (!trimmed) continue;
      // Hold back raw JSON / XML tool-call leaks so they never flash in the UI.
      if (trimmed.startsWith('{') || trimmed.startsWith('[') || trimmed.startsWith('<tool_call')) {
        suppressText = true;
        pendingPrefix = '';
        continue;
      }
      streamingProse = true;
      emit('token', { text: pendingPrefix });
      pendingPrefix = '';
      continue;
    }

    emit('token', { text });
  }

  if (!accumulated) {
    throw new Error(`${descriptor.model} returned an empty stream`);
  }

  return accumulated as unknown as AIMessage;
}
