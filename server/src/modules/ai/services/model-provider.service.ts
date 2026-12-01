import { ChatOpenAI } from '@langchain/openai';
import { ChatGoogleGenerativeAI } from '@langchain/google-genai';
import type { BaseChatModel } from '@langchain/core/language_models/chat_models';
import type { ModelDescriptor, ModelProvider } from '../types/ai.types';

const OPENAI_BASE_URLS: Record<Exclude<ModelProvider, 'gemini'>, string> = {
  openrouter: 'https://openrouter.ai/api/v1',
  nvidia: 'https://integrate.api.nvidia.com/v1',
  groq: 'https://api.groq.com/openai/v1',
};

export function getApiKey(provider: ModelProvider): string | undefined {
  if (provider === 'openrouter') return process.env.OPENROUTER_API_KEY;
  if (provider === 'gemini') return process.env.GEMINI_API_KEY;
  if (provider === 'nvidia') return process.env.NVIDIA_API_KEY;
  if (provider === 'groq') return process.env.GROQ_API_KEY;
  return undefined;
}

export function hasAnyProviderConfigured(): boolean {
  return Boolean(
    process.env.OPENROUTER_API_KEY ||
    process.env.GEMINI_API_KEY ||
    process.env.NVIDIA_API_KEY ||
    process.env.GROQ_API_KEY,
  );
}

// The SDK default is measured in minutes, and an endpoint that accepts then stalls would hold the
// SSE stream for all of it, once per ladder entry.
const CALL_TIMEOUT_MS = 45_000;

export function createChatModel({ provider, model }: ModelDescriptor): BaseChatModel {
  const apiKey = getApiKey(provider);
  if (!apiKey) {
    throw new Error(`No API key configured for provider ${provider}`);
  }

  if (provider === 'gemini') {
    return new ChatGoogleGenerativeAI({
      model,
      apiKey,
      temperature: 0,
      maxOutputTokens: 4096,
      maxRetries: 0,
    });
  }

  return new ChatOpenAI({
    model,
    apiKey,
    temperature: 0,
    maxTokens: 4096,
    maxRetries: 0,
    timeout: CALL_TIMEOUT_MS,
    configuration: {
      baseURL: OPENAI_BASE_URLS[provider],
    },
  });
}
