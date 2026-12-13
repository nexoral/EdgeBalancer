import { AIMessage, HumanMessage, SystemMessage, ToolMessage } from '@langchain/core/messages';
import type { BaseMessage } from '@langchain/core/messages';
import { ENVIRONMENT_PLACEHOLDER, RCA_PROMPT, SYSTEM_PROMPT } from '../config/systemPrompt';
import { invokeWithFallback, createRouterState } from './model-router.service';
import { buildTools, MUTATING_TOOL_NAMES } from './tools.service';
import { RESEARCH_TOOL_NAMES } from './research.service';
import { logRun } from './log.service';
import { compactHistory, estimateTokens, needsCompaction, TOKEN_BUDGET } from './compaction.service';
import { saveConversation, loadConversation } from './conversation.service';
import { runToolBatch } from './toolCall.service';
import type { RequestCancellation } from '../../../utils/requestCancellation';
import type { AiEmitter, AiOutcome, ConversationTurn, ModelAttempt, ModelProvider, ToolCallRecord } from '../types/ai.types';
import { MODEL_LADDER } from '../config/models';

const MAX_ITERATIONS = 12;
// A model that fails the same tool twice is guessing, not converging. Stop and explain instead
// of burning the rate limit on a third identical mistake.
const MAX_FAILURES_PER_TOOL = 2;

// The iteration cap bounds steps, not time: a stalling provider is bounded only by the per-call
// timeout, which the ladder then multiplies.
const RUN_DEADLINE_MS = 6 * 60 * 1000;

// Always bound. Every other bucket tool is sent only once find_tools has loaded it, trading one
// discovery call for not re-sending ~1,500 tokens of schema on every iteration.
const TOOL_FINDER = 'find_tools';

// RCA gets its own budget so a failure at iteration 12 still gets explained.
const MAX_RCA_ITERATIONS = 3;
const RESEARCH_TOOLS = new Set<string>(RESEARCH_TOOL_NAMES);
const MUTATING_TOOLS = new Set<string>(MUTATING_TOOL_NAMES);

/**
 * Accumulated in place so a run that throws mid-way still leaves the caller a complete audit
 * trail of the models tried and the tools already executed.
 */
export interface AgentTrace {
  modelAttempts: ModelAttempt[];
  toolCalls: ToolCallRecord[];
  loadBalancers: unknown[];
  finalModel: string | null;
}

export const createTrace = (): AgentTrace => ({
  modelAttempts: [],
  toolCalls: [],
  loadBalancers: [],
  finalModel: null,
});

export interface AgentRun {
  outcome: AiOutcome;
  message: string;
  loadBalancers: unknown[];
}

const textOf = (message: AIMessage): string =>
  typeof message.content === 'string'
    ? message.content.trim()
    : (message.content as any[])
        .map((part) => (typeof part === 'string' ? part : part?.text ?? ''))
        .join('')
        .trim();

interface ExtractedCall {
  name: string;
  args: Record<string, unknown>;
  id: string;
}

/**
 * Gemini occasionally returns raw `[{"type":"functionCall","functionCall":{...}}]` inside
 * `content` while leaving `tool_calls` empty. Extract those so the agent executes them as tools.
 */
function extractToolCalls(response: AIMessage): ExtractedCall[] {
  const existing = [...(response.tool_calls ?? [])] as ExtractedCall[];

  const extractFromParts = (parts: any[]): ExtractedCall[] => {
    const out: ExtractedCall[] = [];
    for (let i = 0; i < parts.length; i++) {
      const p = parts[i];
      if (p?.type === 'functionCall' && typeof p?.functionCall?.name === 'string') {
        out.push({
          name: p.functionCall.name,
          args: (p.functionCall.args && typeof p.functionCall.args === 'object' ? p.functionCall.args : {}) as Record<string, unknown>,
          id: typeof p.functionCall.id === 'string' && p.functionCall.id ? p.functionCall.id : `call_fc_${Date.now()}_${i}`,
        });
      }
    }
    return out;
  };

  let extracted: ExtractedCall[] = Array.isArray(response.content) ? extractFromParts(response.content) : [];
  if (extracted.length === 0) {
    const raw = textOf(response);
    if (raw.startsWith('[') || raw.startsWith('{')) {
      try {
        const parsed = JSON.parse(raw);
        extracted = extractFromParts(Array.isArray(parsed) ? parsed : [parsed]);
      } catch {
        extracted = [];
      }
    }
  }

  const seenIds = new Set(existing.map((c) => c.id).filter(Boolean));
  const seenSignatures = new Set(existing.map((c) => `${c.name}:${JSON.stringify(c.args ?? {})}`));
  const added = extracted.filter((c) => {
    if (c.id && seenIds.has(c.id)) return false;
    const sig = `${c.name}:${JSON.stringify(c.args ?? {})}`;
    if (!c.id && seenSignatures.has(sig)) return false;
    if (c.id) seenIds.add(c.id);
    seenSignatures.add(sig);
    return true;
  });

  if (added.length > 0) {
    if (Array.isArray(response.tool_calls)) {
      response.tool_calls.push(...(added as any));
    } else {
      (response as any).tool_calls = [...existing, ...added];
    }
  }

  return [...existing, ...added];
}

/** Replays the client-side conversation chain under the system prompt. */
const buildHistory = (history: ConversationTurn[]): BaseMessage[] =>
  history
    .filter((turn) => typeof turn?.content === 'string' && turn.content.trim().length > 0)
    .map((turn) => (turn.role === 'user' ? new HumanMessage(turn.content) : new AIMessage(turn.content)));

export async function runAgent(params: {
  runId: string;
  userId: string;
  userEmail: string | null;
  history: ConversationTurn[];
  conversationKey?: string | null;
  preferredProvider?: ModelProvider;
  environment?: string;
  cancellation: RequestCancellation;
  emit: AiEmitter;
  trace: AgentTrace;
}): Promise<AgentRun> {
  const { runId, userId, userEmail, history, conversationKey, preferredProvider, environment, cancellation, emit, trace } = params;
  const { modelAttempts, toolCalls, loadBalancers } = trace;
  const log = logRun(runId);

  log.info(`prompt: ${history[history.length - 1]?.content ?? ''} (${history.length} turn(s))`);

  let compactionRequested = false;
  const unlocked = new Set<string>([TOOL_FINDER]);
  const tools = buildTools({
    runId,
    userId,
    userEmail,
    cancellation,
    emit,
    log,
    touched: loadBalancers,
    unlocked,
    requestCompaction: () => {
      compactionRequested = true;
    },
    getMessages: () => messages,
  });
  const toolsByName = new Map(tools.map((t) => [t.name, t]));

  const loadInitialMessages = async (): Promise<BaseMessage[]> => {
    if (conversationKey) {
      const saved = await loadConversation(userId, conversationKey);
      if (saved && saved.length > 0) {
        const restored: BaseMessage[] = saved.map((s) => {
          if (s.type === 'system') return new SystemMessage(s.content);
          if (s.type === 'human') return new HumanMessage(s.content);
          if (s.type === 'ai') {
            for (const tc of (s.toolCalls as any[]) ?? []) {
              if (typeof tc?.name === 'string' && toolsByName.has(tc.name)) unlocked.add(tc.name);
              if (tc?.name === TOOL_FINDER && Array.isArray(tc?.args?.names)) {
                for (const n of tc.args.names) {
                  if (typeof n === 'string' && toolsByName.has(n)) unlocked.add(n);
                }
              }
            }
            return new AIMessage({ content: s.content, tool_calls: (s.toolCalls as any) ?? [] });
          }
          if (s.type === 'tool') return new ToolMessage({ content: s.content, tool_call_id: s.toolCallId || 'call_default' });
          return new AIMessage({ content: s.content, tool_calls: (s.toolCalls as any) ?? [] });
        });

        const baseList = restored.some((m) => m instanceof SystemMessage)
          ? restored
          : [new SystemMessage(SYSTEM_PROMPT), ...restored];

        const latestUserPrompt = history[history.length - 1]?.content;
        const tail = baseList[baseList.length - 1];
        const isAlreadyAtTail = tail instanceof HumanMessage && tail.content === latestUserPrompt;

        const combined = isAlreadyAtTail || !latestUserPrompt
          ? baseList
          : [...baseList, new HumanMessage(latestUserPrompt)];

        log.info(`loaded ${combined.length} messages from Redis (${saved.length} restored)`);
        return combined;
      }
    }

    log.info(`initialized from client history (${history.length} turn(s))`);
    const prompt = environment
      ? SYSTEM_PROMPT.replace(ENVIRONMENT_PLACEHOLDER, environment)
      : SYSTEM_PROMPT;
    return [new SystemMessage(prompt), ...buildHistory(history)];
  };

  let messages: BaseMessage[] = await loadInitialMessages();

  const emitContextUsage = () =>
    emit('context_usage', { tokens: estimateTokens(messages), tokenBudget: TOKEN_BUDGET });

  emitContextUsage();

  const failuresByTool = new Map<string, number>();
  const routerState = createRouterState();

  const saveCurrentState = (): Promise<void> => {
    if (!conversationKey) return Promise.resolve();
    return saveConversation(userId, conversationKey, messages);
  };

  const finish = async (outcome: AiOutcome, message: string): Promise<AgentRun> => {
    log.info(`outcome=${outcome} — ${message}`);
    const last = messages[messages.length - 1];
    if (!(last instanceof AIMessage) && message) {
      messages.push(new AIMessage(message));
    }
    emitContextUsage();
    // Persist in the background so the SSE `done` frame flushes without waiting on Redis.
    void saveCurrentState();
    return { outcome, message, loadBalancers };
  };

  const rawError = (): string => {
    const failed = [...toolCalls].reverse().find((call) => !call.ok);
    return failed ? errorTextOf(failed.result) : 'The request could not be completed.';
  };

  let iteration = 0;
  let rcaStep = 0;
  let rcaMode = false;
  let rcaFallback = '';
  let leakedToolRetryUsed = false;
  const deadline = Date.now() + RUN_DEADLINE_MS;

  // Everything that forces a run into RCA:
  //   - one tool fails MAX_FAILURES_PER_TOOL times,
  //   - a 409 conflict (terminal — retrying could only succeed by changing what was asked),
  //   - the model ends its turn after a failed tool call and nothing changed,
  //   - MAX_ITERATIONS pass while the model is still calling tools.
  // The deadline is the exception: no budget remains there for extra model calls, so an
  // over-deadline run finishes as failure immediately instead of entering RCA.
  //
  // Keeps the same chain — the model explains from the tool results already in it.
  const enterRca = () => {
    messages.push(new HumanMessage(RCA_PROMPT));
    rcaMode = true;
    log.info('entering RCA — research tools only');
  };

  while (true) {
    if (!rcaMode && iteration >= MAX_ITERATIONS) enterRca();
    if (rcaMode && rcaStep >= MAX_RCA_ITERATIONS) break;

    if (rcaMode) rcaStep += 1;
    else iteration += 1;

    await cancellation.throwIfCancelled();

    // Finished, not thrown: the client keeps its retry affordance, and RCA — another model call
    // there is no time budget for — is skipped.
    if (Date.now() > deadline) {
      log.warn(`run exceeded ${RUN_DEADLINE_MS}ms — stopping`);
      return finish('failure', 'This run took too long and was stopped. Try a simpler request.');
    }

    emit('status', {
      // The first RCA step announces the transition itself; later ones report ongoing diagnosis.
      message: !rcaMode
        ? iteration === 1 ? 'Interpreting your request' : 'Deciding the next step'
        : rcaStep === 1 ? 'Hit a problem — analysing what went wrong' : 'Working out what went wrong',
      progress: rcaMode ? 95 : progressFor(iteration - 1),
    });

    // Only what the model sees is filtered; toolsByName stays complete. RCA narrows to the
    // read-only web tools so it can research the failure but never retry it.
    const bound = rcaMode
      ? tools.filter((t) => RESEARCH_TOOLS.has(t.name))
      : tools.filter((t) => unlocked.has(t.name));
    log.info(`${rcaMode ? 'rca' : 'iteration'} ${rcaMode ? rcaStep : iteration - 1} — bound ${bound.length}/${tools.length}: ${bound.map((t) => t.name).join(', ')}`);

    if (needsCompaction(messages) || compactionRequested) {
      compactionRequested = false;
      const compactionProvider =
        MODEL_LADDER.find((d) => d.model === trace.finalModel)?.provider ?? preferredProvider;
      const { messages: compacted, summarized } = await compactHistory(
        messages,
        log,
        routerState,
        emit,
        compactionProvider,
      );
      if (summarized) {
        messages = compacted;
        emitContextUsage();
        log.info(`History compacted: ${messages.length} messages retained`);
      }
    }

    let response;
    let model;
    try {
      ({ response, model } = await invokeWithFallback({
        messages,
        tools: bound,
        attempts: modelAttempts,
        emit,
        log,
        state: routerState,
        preferredProvider,
      }));
    } catch (error: any) {
      // The run has already failed by then, so a dead ladder must not swallow the real error.
      if (!rcaMode) throw error;

      log.warn(`RCA generation failed: ${error?.message}`);
      return finish('failure', rcaFallback || rawError());
    }

    trace.finalModel = model;

    const calls = extractToolCalls(response);
    messages.push(response);
    if (calls.length === 0) {
      const message = textOf(response);
      if (rcaMode) return finish('failure', message || rcaFallback || rawError());

      if (/"type"\s*:\s*"functionCall"|"functionCall"\s*:|<tool_call>|"tool_calls"\s*:/.test(message)) {
        if (!leakedToolRetryUsed) {
          leakedToolRetryUsed = true;
          log.warn('model emitted raw tool-call JSON as text — retrying once');
          messages.push(
            new HumanMessage(
              'Do not output functionCall or tool_call JSON as plain text. Invoke the tool using the structured tool-calling API.'
            )
          );
          continue;
        }
        return finish('failure', 'The AI model returned a malformed tool call. Please try again.');
      }

      // A turn that ends without tools is conversational — a question for the user, an answer,
      // or an out-of-scope refusal. ask_user used to mark questions; now the always-visible chat
      // input carries them, so every such ending settles as success with its message.
      //
      // Exception: a tool call actually failed and nothing changed. The model explaining the
      // error in prose must not read as a done deal — send it to RCA for the root-cause write-up.
      // A *successful* mutating call proves the change happened; a delete succeeds by making the
      // balancer disappear, so `touched` stays empty — success there is read off the executed
      // calls, not off what remains.
      const failed = toolCalls.some((call) => !call.ok);
      const changed = toolCalls.some((call) => call.ok && MUTATING_TOOLS.has(call.name));

      if (failed && !changed && loadBalancers.length === 0) {
        log.warn(`model ended without acting after a failure — said: ${message.slice(0, 300)}`);
        rcaFallback = message;
        enterRca();
        continue;
      }

      return finish('success', message || 'Done.');
    }

    const { shouldEnterRca } = await runToolBatch({
      calls,
      toolsByName,
      messages,
      toolCalls,
      failuresByTool,
      rcaMode,
      maxFailuresPerTool: MAX_FAILURES_PER_TOOL,
      cancellation,
      emit,
      log,
    });
    if (shouldEnterRca) enterRca();
  }

  return finish('failure', rcaFallback || rawError());
}

const errorTextOf = (result: string): string => {
  try {
    return String(JSON.parse(result)?.error ?? result);
  } catch {
    return result;
  }
};

// Asymptotic: the loop length is unknown up front, so approach 90% without ever claiming done.
const progressFor = (iteration: number): number => Math.round(90 - 70 / (iteration + 1));
