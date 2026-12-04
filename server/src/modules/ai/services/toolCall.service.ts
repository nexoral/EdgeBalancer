import { ToolMessage } from '@langchain/core/messages';
import type { BaseMessage } from '@langchain/core/messages';
import type { RequestCancellation } from '../../../utils/requestCancellation';
import type { AiEmitter, ToolCallRecord } from '../types/ai.types';
import type { RunLogger } from './log.service';
import { MUTATING_TOOL_NAMES } from './tools';

const MUTATING_TOOLS = new Set<string>(MUTATING_TOOL_NAMES);

export interface ToolBatchCall {
  id?: string;
  name: string;
  args?: Record<string, unknown>;
}

export interface ToolCallSegment {
  parallel: boolean;
  calls: ToolBatchCall[];
  startIndex: number;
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

interface ExecutedCall {
  call: ToolBatchCall;
  args: Record<string, unknown>;
  outcome: ToolOutcome;
  durationMs: number;
}

/** Returns only non-mutating (read-only / research) tool calls from a batch. */
export function filterNonMutatingCalls(calls: ToolBatchCall[]): ToolBatchCall[] {
  return calls.filter((call) => !MUTATING_TOOLS.has(call.name));
}

/**
 * Splits a batch into contiguous segments: consecutive non-mutating calls are grouped
 * for parallel execution, while mutating calls stay isolated and sequential to preserve
 * causal order and orchestrator rollback semantics.
 */
export function partitionToolCalls(calls: ToolBatchCall[]): ToolCallSegment[] {
  const segments: ToolCallSegment[] = [];

  for (let i = 0; i < calls.length; i++) {
    const call = calls[i];
    if (MUTATING_TOOLS.has(call.name)) {
      segments.push({ parallel: false, calls: [call], startIndex: i });
      continue;
    }

    const last = segments[segments.length - 1];
    if (last?.parallel) {
      last.calls.push(call);
    } else {
      segments.push({ parallel: true, calls: [call], startIndex: i });
    }
  }

  return segments;
}

/**
 * Executes a batch of model-requested tool calls: contiguous non-mutating calls run
 * concurrently via `Promise.allSettled`, while mutating calls run sequentially.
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

  for (const segment of partitionToolCalls(calls)) {
    await cancellation.throwIfCancelled();

    if (segment.parallel) {
      const settled = await Promise.allSettled(
        segment.calls.map((call) => runSingleCall(call, toolsByName, emit, log)),
      );

      let triggerRca = false;
      for (const [offset, entry] of settled.entries()) {
        const call = segment.calls[offset];
        const executed: ExecutedCall = entry.status === 'fulfilled'
          ? entry.value
          : toRejectedExecutedCall(call, entry.reason, emit, log);

        if (recordExecutedCall(executed, messages, toolCalls, failuresByTool, rcaMode, maxFailuresPerTool, log)) {
          triggerRca = true;
        }
      }

      if (triggerRca) {
        skipRemaining(messages, calls, segment.startIndex + segment.calls.length - 1);
        return { shouldEnterRca: true };
      }
      continue;
    }

    const [call] = segment.calls;
    const executed = await runSingleCall(call, toolsByName, emit, log);
    if (recordExecutedCall(executed, messages, toolCalls, failuresByTool, rcaMode, maxFailuresPerTool, log)) {
      skipRemaining(messages, calls, segment.startIndex);
      return { shouldEnterRca: true };
    }
  }

  return { shouldEnterRca: false };
}

async function runSingleCall(
  call: ToolBatchCall,
  toolsByName: Map<string, { invoke: (args: any) => Promise<any> }>,
  emit: AiEmitter,
  log: RunLogger,
): Promise<ExecutedCall> {
  const args = (call.args ?? {}) as Record<string, unknown>;
  emit('tool_start', { name: call.name, args });
  log.info(`tool ${call.name} ← ${JSON.stringify(args)}`);

  const startedAt = Date.now();
  const outcome = await executeTool(toolsByName, call.name, args);
  const durationMs = Date.now() - startedAt;

  log[outcome.ok ? 'info' : 'warn'](
    `tool ${call.name} → ${outcome.ok ? 'ok' : 'failed'} in ${durationMs}ms: ${outcome.result.slice(0, 300)}`,
  );
  emit('tool_result', { name: call.name, ok: outcome.ok, summary: summarize(outcome.result) });

  return { call, args, outcome, durationMs };
}

function toRejectedExecutedCall(
  call: ToolBatchCall,
  reason: any,
  emit: AiEmitter,
  log: RunLogger,
): ExecutedCall {
  const args = (call.args ?? {}) as Record<string, unknown>;
  const statusCode = reason?.statusCode;
  const result = JSON.stringify({
    ok: false,
    error: reason?.message ?? 'Tool failed',
    ...(statusCode ? { statusCode } : {}),
  });
  log.warn(`tool ${call.name} → failed: ${result.slice(0, 300)}`);
  emit('tool_result', { name: call.name, ok: false, summary: summarize(result) });
  return {
    call,
    args,
    outcome: { result, ok: false, terminal: statusCode === 409 },
    durationMs: 0,
  };
}

function recordExecutedCall(
  executed: ExecutedCall,
  messages: BaseMessage[],
  toolCalls: ToolCallRecord[],
  failuresByTool: Map<string, number>,
  rcaMode: boolean,
  maxFailuresPerTool: number,
  log: RunLogger,
): boolean {
  const { call, args, outcome, durationMs } = executed;
  toolCalls.push({
    name: call.name,
    args,
    result: outcome.result,
    ok: outcome.ok,
    durationMs,
  });
  messages.push(new ToolMessage({ content: outcome.result, tool_call_id: call.id ?? call.name }));

  if (outcome.ok) {
    failuresByTool.delete(call.name);
    return false;
  }

  // A failed search during RCA is not worth a second RCA — the model writes up what it has.
  if (rcaMode) return false;

  // A conflict is the user's to resolve. Retrying can only "succeed" by silently changing
  // what they asked for — a different name, a different hostname — so stop and explain.
  if (outcome.terminal) {
    log.warn(`${call.name} hit a conflict — stopping without retrying`);
    return true;
  }

  const failures = (failuresByTool.get(call.name) ?? 0) + 1;
  failuresByTool.set(call.name, failures);

  if (failures >= maxFailuresPerTool) {
    log.warn(`${call.name} failed ${failures}x — stopping and explaining`);
    return true;
  }

  return false;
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
