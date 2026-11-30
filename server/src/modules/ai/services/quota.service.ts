import { getRedisClient } from '../../../utils/redisClient';
import type { ModelProvider } from '../types/ai.types';

// OpenRouter's free allowance is account-wide and resets daily, so once it is gone it is gone
// for every user of this deployment until the reset.
export const PROVIDER_COOLDOWN_SECONDS = 24 * 60 * 60;

// Per-model rate limits (e.g. Groq RPM/TPM bursts) clear within ~a minute, so a 429 cools that
// model for 90s by default. A Retry-After header on the response always wins over this default.
export const MODEL_COOLDOWN_SECONDS = 90;

export function modelCooldownFor(_provider: ModelProvider): number {
  return MODEL_COOLDOWN_SECONDS;
}

// Never trust an upstream header to park a model for hours.
const MAX_COOLDOWN_SECONDS = 24 * 60 * 60;

const providerKey = (provider: ModelProvider) => `ai:quota:provider:${provider}`;
const modelKey = (model: string) => `ai:quota:model:${model}`;

/**
 * Only genuine quota exhaustion is recorded here, and it is deliberately global: the upstream
 * allowance is shared by everyone on this deployment, so hiding that from other users would just
 * make them wait for the same rejection. Transient failures are NOT recorded — the router skips
 * those for the current run only.
 */
export async function markProviderExhausted(provider: ModelProvider, seconds?: number): Promise<void> {
  await write(providerKey(provider), clamp(seconds, PROVIDER_COOLDOWN_SECONDS));
}

export async function markModelExhausted(
  model: string,
  seconds?: number,
  fallbackSeconds: number = MODEL_COOLDOWN_SECONDS,
): Promise<void> {
  await write(modelKey(model), clamp(seconds, fallbackSeconds));
}

const clamp = (seconds: number | undefined, fallback: number): number =>
  seconds && seconds > 0 ? Math.min(Math.ceil(seconds), MAX_COOLDOWN_SECONDS) : fallback;

export async function isProviderExhausted(provider: ModelProvider): Promise<boolean> {
  return exists(providerKey(provider));
}

export async function isModelExhausted(model: string): Promise<boolean> {
  return exists(modelKey(model));
}

// A Redis outage must never disable the feature: an unreadable cooldown reads as "not exhausted",
// matching how the rate limiter treats the same failure.
async function exists(key: string): Promise<boolean> {
  try {
    const redis = await getRedisClient();
    return (await redis.exists(key)) === 1;
  } catch {
    return false;
  }
}

async function write(key: string, seconds: number): Promise<void> {
  try {
    const redis = await getRedisClient();
    await redis.set(key, '1', { EX: seconds });
  } catch {
    // Best-effort: losing the marker costs wasted calls, never correctness.
  }
}
