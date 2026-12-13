import { randomUUID } from 'crypto';
import { createRequestCancellation } from '../utils/requestCancellation';
import { isCancellationError } from '../modules/loadbalancer/services/operation.service';
import { hasAnyProviderConfigured } from '../modules/ai/services/model-provider.service';
import { openSseChannel } from '../modules/ai/services/sse.service';
import { createTrace, runAgent } from '../modules/ai/services/agent.service';
import { recordAiRun } from '../modules/ai/services/audit.service';
import { getConversationTtl } from '../modules/ai/services/conversation.service';
import { AiRun } from '../models/AiRun';
import { isUserPro } from '../utils/proCache';
import { getServerTimer } from '../utils/serverTiming';
import mongoose from 'mongoose';
import type { ConversationTurn, ModelProvider } from '../modules/ai/types/ai.types';
import type { AppRequest as Request, AppResponse as Response, NextFunction } from '../types/http';

const MAX_PROMPT_LENGTH = 4000;
// The client replays its whole conversation chain on every call; a cap keeps the payload —
// and the tokens re-sent to the model each turn — bounded.
const MAX_HISTORY_TURNS = 30;
const MAX_TURN_LENGTH = 4000;
const MAX_CONVERSATION_ID_LENGTH = 64;
const VALID_PROVIDERS = new Set<ModelProvider>(['openrouter', 'gemini', 'nvidia', 'groq']);

/**
 * Validates the client-side conversation chain. Only plain user/assistant text is accepted —
 * anything else would let a crafted body inject tool output into the model's context.
 */
const parseHistory = (raw: unknown): ConversationTurn[] | null => {
  if (raw === undefined || raw === null) return [];
  if (!Array.isArray(raw) || raw.length > MAX_HISTORY_TURNS) return null;

  const turns: ConversationTurn[] = [];
  for (const item of raw) {
    const role = item?.role;
    const content = typeof item?.content === 'string' ? item.content.trim() : '';
    if ((role !== 'user' && role !== 'assistant') || !content || content.length > MAX_TURN_LENGTH) return null;
    turns.push({ role, content });
  }
  return turns;
};

export const generateWithAi = async (req: Request, res: Response, next: NextFunction) => {
  const userId = req.user?.userId;
  if (!userId) {
    res.status(401);
    return next(new Error('Not authenticated'));
  }

  // Pro check — gate AI feature
  if (!(await isUserPro(userId))) {
    res.status(403);
    return next(new Error('The AI Agent requires an EdgeBalancer Pro subscription'));
  }

  if (!hasAnyProviderConfigured()) {
    res.status(503);
    return next(new Error('The AI Agent is not configured on this server.'));
  }

  const prompt = typeof req.body?.prompt === 'string' ? req.body.prompt.trim() : '';
  if (!prompt) {
    res.status(400);
    return next(new Error('A prompt is required'));
  }
  if (prompt.length > MAX_PROMPT_LENGTH) {
    res.status(400);
    return next(new Error(`Prompt must not exceed ${MAX_PROMPT_LENGTH} characters`));
  }

  const history = parseHistory(req.body?.messages);
  if (!history) {
    res.status(400);
    return next(new Error('Invalid messages chain'));
  }
  // The newest user message is the prompt; earlier turns are context only.
  const conversation: ConversationTurn[] = [...history, { role: 'user', content: prompt }];

  // Groups every turn of one agent session into a single AiRun history entry.
  const rawConversationId = typeof req.body?.conversationId === 'string' ? req.body.conversationId.trim() : '';
  const conversationId = rawConversationId.slice(0, MAX_CONVERSATION_ID_LENGTH) || null;

  const rawProvider = req.body?.preferredProvider;
  let preferredProvider: ModelProvider | undefined;
  if (rawProvider !== undefined && rawProvider !== null && rawProvider !== '' && rawProvider !== 'auto') {
    if (typeof rawProvider !== 'string' || !VALID_PROVIDERS.has(rawProvider as ModelProvider)) {
      res.status(400);
      return next(new Error('Invalid preferredProvider'));
    }
    preferredProvider = rawProvider as ModelProvider;
  }

  const runId = randomUUID();
  const cancellation = createRequestCancellation(req, res, runId);

  // From here the response is a stream: every outcome, including failure, is an SSE frame.
  const stagedHeaders = res.getHeaders();
  res.hijack();
  const { emit, close } = openSseChannel(res.raw, stagedHeaders);
  emit('run_start', { runId });

  const startedAt = Date.now();
  const trace = createTrace();

  const conversationKey = conversationId || runId;

  const header = (name: string): string | undefined => {
    const val = req.headers?.[name];
    return Array.isArray(val) ? val[0] : typeof val === 'string' ? val : undefined;
  };
  const clientCtx = req.body?.clientContext;
  const tz =
    header('cf-timezone') ||
    (typeof clientCtx?.timezone === 'string' ? clientCtx.timezone.trim() : undefined);
  let localTime: string | undefined;
  if (tz) {
    try {
      localTime = new Intl.DateTimeFormat('en-US', {
        timeZone: tz,
        dateStyle: 'medium',
        timeStyle: 'short',
      }).format(new Date());
    } catch {
      localTime = undefined;
    }
  }
  const viewport =
    typeof clientCtx?.viewport === 'string' && /^\d{2,5}x\d{2,5}$/.test(clientCtx.viewport)
      ? clientCtx.viewport
      : undefined;
  const page =
    typeof clientCtx?.path === 'string' && clientCtx.path.startsWith('/')
      ? clientCtx.path
      : undefined;
  const network =
    typeof clientCtx?.network === 'string' && /^(slow-2g|2g|3g|4g)$/.test(clientCtx.network)
      ? clientCtx.network
      : undefined;
  const downlink =
    typeof clientCtx?.downlinkMbps === 'number' && Number.isFinite(clientCtx.downlinkMbps) && clientCtx.downlinkMbps > 0 && clientCtx.downlinkMbps <= 10000
      ? `${clientCtx.downlinkMbps} Mbps`
      : undefined;
  const dataSaver =
    typeof clientCtx?.saveData === 'boolean'
      ? clientCtx.saveData ? 'On' : 'Off'
      : undefined;
  const displayMode =
    clientCtx?.displayMode === 'PWA' || clientCtx?.displayMode === 'browser'
      ? clientCtx.displayMode
      : undefined;
  const rawLatencyMs =
    typeof clientCtx?.sentAt === 'number' && Number.isFinite(clientCtx.sentAt) && clientCtx.sentAt > 0
      ? Date.now() - clientCtx.sentAt
      : NaN;
  const requestLatency =
    Number.isFinite(rawLatencyMs) && rawLatencyMs >= 0 && rawLatencyMs < 60000
      ? `${Math.round(rawLatencyMs)} ms`
      : undefined;

  const ua = header('user-agent') || '';
  const vpWidth = viewport ? Number(viewport.split('x')[0]) : NaN;
  const deviceType =
    header('sec-ch-ua-mobile') === '?1' || /mobi|iphone|android.*mobile/i.test(ua)
      ? 'Mobile'
      : /ipad|tablet|android(?!.*mobile)/i.test(ua)
        ? 'Tablet'
        : Number.isFinite(vpWidth)
          ? vpWidth < 768
            ? 'Mobile'
            : vpWidth < 1024
              ? 'Tablet'
              : vpWidth <= 1536
                ? 'Laptop'
                : 'Desktop'
          : 'Desktop';

  const browserMatch =
    ua.match(/(Edg|OPR|Chrome|Firefox|Safari)\/(\d+)/);
  const browserName = browserMatch
    ? `${browserMatch[1].replace('Edg', 'Edge').replace('OPR', 'Opera')} ${browserMatch[2]}`
    : undefined;
  const osName =
    header('sec-ch-ua-platform')?.replace(/"/g, '') ||
    (/Windows/i.test(ua) ? 'Windows'
      : /Mac OS X/i.test(ua) ? 'macOS'
      : /Android/i.test(ua) ? 'Android'
      : /iPhone|iPad|iOS/i.test(ua) ? 'iOS'
      : /Linux/i.test(ua) ? 'Linux'
      : undefined);
  const language = header('accept-language')?.split(',')[0]?.split(';')[0]?.trim();
  const networkLabel =
    network === '4g' ? 'Fast (4G / Wi-Fi)'
      : network === '3g' ? 'Moderate (3G)'
      : network === '2g' ? 'Slow (2G)'
      : network === 'slow-2g' ? 'Very slow (2G)'
      : undefined;
  const coords =
    header('cf-iplatitude') && header('cf-iplongitude')
      ? `${header('cf-iplatitude')}, ${header('cf-iplongitude')}`
      : undefined;

  const environment = !conversationId
    ? ([
        ['Local time', localTime ?? new Date().toUTCString()],
        ['Timezone', tz],
        ['Connection', (header('x-forwarded-proto') || req.protocol)?.toUpperCase()],
        ['Current page', page],
        ['Screen size', viewport],
        ['Device', deviceType],
        ['App mode', displayMode === 'PWA' ? 'Installed app' : displayMode === 'browser' ? 'Web browser' : undefined],
        ['Internet speed', networkLabel],
        ['Estimated download speed', downlink],
        ['Data saver', dataSaver],
        ['Request delay', requestLatency],
        ['Browser', browserName],
        ['Operating system', osName],
        ['Language', language],
        ['IP address', header('cf-connecting-ip') || header('true-client-ip') || header('x-forwarded-for')?.split(',')[0]?.trim() || req.ip],
        ['Country', header('cf-ipcountry')],
        ['Continent', header('cf-ipcontinent')],
        ['State', header('cf-region')],
        ['City', header('cf-ipcity')],
        ['Postal code', header('cf-postal-code')],
        ['Coordinates', coords],
        ['Network ID (ASN)', header('cf-connecting-asn') || header('cf-asn')],
      ] as Array<[string, string | undefined]>)
        .filter((entry): entry is [string, string] => typeof entry[1] === 'string' && entry[1].trim().length > 0)
        .map(([k, v]) => `- ${k}: ${v.replace(/[\r\n<>]+/g, ' ').trim().slice(0, 240)}`)
        .join('\n')
    : undefined;

  try {
    const run = await runAgent({
      runId,
      userId,
      userEmail: req.user?.email ?? null,
      history: conversation,
      conversationKey,
      preferredProvider,
      environment,
      cancellation,
      emit,
      trace,
    });

    emit('done', {
      outcome: run.outcome,
      message: run.message,
      loadBalancers: run.loadBalancers,
    });

    await recordAiRun({
      runId,
      userId,
      prompt,
      trace,
      outcome: run.outcome,
      durationMs: Date.now() - startedAt,
      turns: conversation,
      finalMessage: run.message,
      conversationId,
    });
  } catch (error: any) {
    const message = isCancellationError(error) || cancellation.isCancelled()
      ? 'Request cancelled'
      : error?.message ?? 'AI generation failed';

    emit('error', { message });

    await recordAiRun({
      runId,
      userId,
      prompt,
      trace,
      outcome: 'failure',
      durationMs: Date.now() - startedAt,
      error: message,
      turns: conversation,
      conversationId,
    });
  } finally {
    close();
  }
};

export const listAiRuns = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const userId = req.user?.userId;
    if (!userId) { res.status(401); throw new Error('Not authenticated'); }

    const limit = Math.min(Math.max(Number(req.query?.limit) || 20, 1), 50);
    const cursor = typeof req.query?.cursor === 'string' ? req.query.cursor : null;

    const query: any = { userId };
    if (cursor) {
      if (!mongoose.Types.ObjectId.isValid(cursor)) {
        res.status(400);
        throw new Error('Invalid cursor');
      }
      const cursorDoc = await AiRun.findById(cursor).lean();
      if (cursorDoc) {
        query.$or = [
          { createdAt: { $lt: cursorDoc.createdAt } },
          { createdAt: cursorDoc.createdAt, _id: { $lt: cursorDoc._id } },
        ];
      }
    }

    const runs = await AiRun.find(query)
      .sort({ createdAt: -1, _id: -1 })
      .limit(limit + 1)
      .select('runId prompt outcome durationMs finalModel createdAt')
      .lean();

    const serializeRuns = () => {
      const more = runs.length > limit;
      const rawItems = more ? runs.slice(0, limit) : runs;
      const mapped = rawItems.map((r: any) => {
        const { modelsUsed, ...rest } = r;
        return rest;
      });
      const cursorOut = more ? mapped[mapped.length - 1]._id.toString() : null;
      return { items: mapped, nextCursor: cursorOut, hasMore: more };
    };

    const timer = getServerTimer();
    const { items, nextCursor, hasMore } = timer
      ? timer.timeSync('serialize', serializeRuns)
      : serializeRuns();

    res.json({
      success: true,
      message: 'AI runs retrieved',
      data: { runs: items, nextCursor, hasMore },
    });
  } catch (error) {
    next(error as Error);
  }
};

export const getAiRun = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const userId = req.user?.userId;
    if (!userId) { res.status(401); throw new Error('Not authenticated'); }

    const runId = req.params?.id;
    if (!runId || !mongoose.Types.ObjectId.isValid(runId)) {
      res.status(400);
      throw new Error('Invalid run ID');
    }

    const run = await AiRun.findOne({ _id: runId, userId })
      .select('-toolCalls.result -toolCalls.args')
      .lean();
    if (!run) {
      res.status(404);
      throw new Error('AI run not found');
    }

    const pro = await isUserPro(userId);

    if (!pro) {
      res.json({
        success: true,
        message: 'AI run retrieved',
        data: {
          run: {
            _id: run._id,
            prompt: run.prompt,
            outcome: run.outcome,
            durationMs: run.durationMs,
            createdAt: run.createdAt,
          },
        },
      });
      return;
    }

    const { finalModel, modelsUsed, ...sanitizedRun } = run as any;
    const ttlSeconds = run.runId ? await getConversationTtl(userId, run.runId) : 0;
    const resumable = ttlSeconds > 0;
    const resumableUntil = resumable ? new Date(Date.now() + ttlSeconds * 1000).toISOString() : null;

    res.json({
      success: true,
      message: 'AI run retrieved',
      data: { run: { ...sanitizedRun, resumable, resumableUntil } },
    });
  } catch (error) {
    next(error as Error);
  }
};
