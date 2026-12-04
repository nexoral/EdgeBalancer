import { ToolMessage } from '@langchain/core/messages';
import type { BaseMessage } from '@langchain/core/messages';
import type { RequestCancellation } from '../../../utils/requestCancellation';
import type { AiEmitter, ToolCallRecord } from '../types/ai.types';
import type { RunLogger } from './log.service';

export interface ToolBatchCall {
  id?: string;
  name: string;
  args?: Record<string, unknown>;
}

export interface RunToolBatchParams {
  calls: ToolBatchCall[];
  toolsByName: Map<string, { invoke: (args: any) => Promise<any> }>;
  messages: BaseMessage[];
  toolCalls: ToolCallRecord[];
  failuresByTool: Map<string, number>;
  rcaMode: boolean;
  maxFailuresPerTool: number;
  cancellation: RequestCancellation;
  emit: AiEmitter;
  log: RunLogger;
}

interface ToolOutcome {
  result: string;
  ok: boolean;
  /** Retrying cannot help — stop the run and explain instead. */
  terminal?: boolean;
}

/**
 * Executes a batch of model-requested tool calls sequentially, recording results,
 * streaming SSE events, and signalling when failures require entering RCA.
 */
export async function runToolBatch(params: RunToolBatchParams): Promise<{ shouldEnterRca: boolean }> {
  const {
    calls,
    toolsByName,
    messages,
    toolCalls,
    failuresByTool,
    rcaMode,
    maxFailuresPerTool,
    cancellation,
    emit,
    log,
  } = params;

  // Sequential: a create depends on the zone lookup before it, and serialised Cloudflare
  // writes keep the orchestrators' rollback semantics intact.
  for (const [index, call] of calls.entries()) {
    await cancellation.throwIfCancelled();

    const args = (call.args ?? {}) as Record<string, unknown>;
    emit('tool_start', { name: call.name, args });
    log.info(`tool ${call.name} ← ${JSON.stringify(args)}`);

    const startedAt = Date.now();
    const { result, ok, terminal } = await executeTool(toolsByName, call.name, args);
    const durationMs = Date.now() - startedAt;

    log[ok ? 'info' : 'warn'](`tool ${call.name} → ${ok ? 'ok' : 'failed'} in ${durationMs}ms: ${result.slice(0, 300)}`);

    toolCalls.push({
      name: call.name,
      args,
      result,
      ok,
      durationMs,
    });

    emit('tool_result', { name: call.name, ok, summary: summarize(result) });
    messages.push(new ToolMessage({ content: result, tool_call_id: call.id ?? call.name }));

    if (ok) {
      failuresByTool.delete(call.name);
      continue;
    }

    // A failed search during RCA is not worth a second RCA — the model writes up what it has.
    if (rcaMode) continue;

    // A conflict is the user's to resolve. Retrying can only "succeed" by silently changing
    // what they asked for — a different name, a different hostname — so stop and explain.
    if (terminal) {
      log.warn(`${call.name} hit a conflict — stopping without retrying`);
      skipRemaining(messages, calls, index);
      return { shouldEnterRca: true };
    }

    const failures = (failuresByTool.get(call.name) ?? 0) + 1;
    failuresByTool.set(call.name, failures);

    if (failures >= maxFailuresPerTool) {
      log.warn(`${call.name} failed ${failures}x — stopping and explaining`);
      skipRemaining(messages, calls, index);
      return { shouldEnterRca: true };
    }
  }

  return { shouldEnterRca: false };
}

// Providers reject an assistant message whose tool_calls are not all answered, so leaving a batch
// early means answering what will now never run.
function skipRemaining(messages: BaseMessage[], calls: ToolBatchCall[], from: number): void {
  for (const pending of calls.slice(from + 1)) {
    messages.push(new ToolMessage({
      content: JSON.stringify({ ok: false, error: 'Skipped — the run stopped after an earlier failure.' }),
      tool_call_id: pending.id ?? pending.name,
    }));
  }
}

async function executeTool(
  toolsByName: Map<string, { invoke: (args: any) => Promise<any> }>,
  name: string,
  args: Record<string, unknown>,
): Promise<ToolOutcome> {
  const selected = toolsByName.get(name);
  if (!selected) {
    return { result: JSON.stringify({ ok: false, error: `Unknown tool "${name}".` }), ok: false };
  }

  try {
    const output = await selected.invoke(args);
    const result = typeof output === 'string' ? output : JSON.stringify(output);
    return { result, ok: resultOk(result) };
  } catch (error: any) {
    // Surfaced back to the model so it can correct itself rather than killing the run.
    // `verboseParsingErrors` on every tool makes LangChain name the offending fields here.
    const statusCode = error?.statusCode;
    return {
      result: JSON.stringify({ ok: false, error: error?.message ?? 'Tool failed', ...(statusCode ? { statusCode } : {}) }),
      ok: false,
      terminal: statusCode === 409,
    };
  }
}

// Reads the flag rather than searching for it: `"ok":false` also occurs inside successful
// payloads — a fetched page, a search snippet — and two false failures divert the run into RCA.
const resultOk = (result: string): boolean => {
  try {
    return (JSON.parse(result) as { ok?: unknown })?.ok !== false;
  } catch {
    return true;
  }
};

const summarize = (result: string): string => {
  try {
    const parsed = JSON.parse(result);
    if (parsed?.ok === false) return String(parsed.error);
    if (parsed?.data?.zones) return `${parsed.data.zones.length} zone(s) found`;
    if (parsed?.data?.loadBalancers) return `${parsed.data.loadBalancers.length} load balancer(s) found`;
    if (parsed?.data?.fullDomain) return String(parsed.data.fullDomain);
    if (parsed?.data?.message) return String(parsed.data.message);
    return 'Completed';
  } catch {
    return result.slice(0, 160);
  }
};
