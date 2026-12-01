import type { ModelDescriptor } from '../types/ai.types';

// OpenRouter free tier, quality-gated & verified: ordered best-first by reasoning, tool reliability & parameter scale.
export const FREE_MODELS = [
  'nvidia/nemotron-3-ultra-550b-a55b:free', // 550B MoE / 55B active — Frontier reasoning & orchestration (1M context)
  'nvidia/nemotron-3.5-super-vl:free', // 120B MoE / 12B active — Fast, accurate tool calling (1M context)
  'particle-ai/particle-1:free', // DeepSeek V4.1 Flash base — Agentic coding & SWE (1M context)
  'nvidia/nemotron-3.5-lightning:free', // 30B MoE / 3B active — High-throughput fast calls (1M context)
  'dots-studio/dots-3-note-preview:free', // 280B MoE / 16B active — Large MoE fallback (512k context)
  'recursive/flint-v1.0:free', // 40B MoE / 2.5B active — Fallback runner (256k context)
];

export const GEMINI_MODELS = [
  { model: 'gemini-3.5-flash-lite' }, // 15 req/min (500 RPD, 250k TPM)
];

export const NVIDIA_MODELS = [
  { model: 'nvidia/nemotron-3.5-super-vl-120b-a12b' }, // ~533ms latency (40 RPM account-level)
  { model: 'nvidia/nemotron-3.5-bolt-e4b' }, // ~558ms latency (40 RPM account-level)
  { model: 'nvidia/nemotron-3.5-lightning-30b-a3b' }, // ~571ms latency (40 RPM account-level)
  { model: 'minimaxai/minimax-m3.1-flash' }, // ~826ms latency (40 RPM account-level)
  { model: 'stepfun-ai/step-5-preview' }, // ~1175ms latency (40 RPM account-level)
  { model: 'nvidia/nemotron-3-ultra-550b-a55b' }, // ~1351ms latency (40 RPM account-level)
];

export const GROQ_MODELS = [
  { model: 'qwen/qwen3.8-27b' }, // 613ms latency (30 req/min, 1K RPD, 8k TPM, 131k context)
  { model: 'openai/gpt-oss-20b' }, // 906ms latency (30 req/min, 1K RPD, 8k TPM, 840 t/s, 131k context)
  { model: 'openai/gpt-oss-120b' }, // 1078ms latency (30 req/min, 1K RPD, 8k TPM, 120B reasoning, 131k context)
];

export const MODEL_LADDER: ModelDescriptor[] = [
  ...FREE_MODELS.map((model) => ({ provider: 'openrouter' as const, model })),
  ...GEMINI_MODELS.map(({ model }) => ({ provider: 'gemini' as const, model })),
  ...NVIDIA_MODELS.map(({ model }) => ({ provider: 'nvidia' as const, model })),
  ...GROQ_MODELS.map(({ model }) => ({ provider: 'groq' as const, model })),
];
