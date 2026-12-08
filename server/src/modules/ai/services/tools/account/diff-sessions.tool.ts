import mongoose from 'mongoose';
import { tool } from '@langchain/core/tools';
import type { StructuredToolInterface } from '@langchain/core/tools';
import { Session } from '../../../../../models/Session';
import { fail, ok } from '../shared';
import type { ToolContext } from '../types';

const MAX_DIFF_LINES = 80;

function computeLineDiff(before: string, after: string) {
  const oldLines = before.split('\n');
  const newLines = after.split('\n');
  const oldSet = new Set(oldLines);
  const newSet = new Set(newLines);

  const removed = oldLines.filter((line) => !newSet.has(line));
  const added = newLines.filter((line) => !oldSet.has(line));

  return {
    addedCount: added.length,
    removedCount: removed.length,
    addedSample: added.slice(0, MAX_DIFF_LINES),
    removedSample: removed.slice(0, MAX_DIFF_LINES),
    truncated: added.length > MAX_DIFF_LINES || removed.length > MAX_DIFF_LINES,
  };
}

export function diffSessionsTool(ctx: ToolContext): StructuredToolInterface {
  return tool(
    async ({ fromSessionId, toSessionId }: { fromSessionId: string; toSessionId: string }) => {
      if (!mongoose.Types.ObjectId.isValid(fromSessionId) || !mongoose.Types.ObjectId.isValid(toSessionId)) {
        return fail('Invalid session ID format.');
      }

      const userObjectId = mongoose.Types.ObjectId.isValid(ctx.userId)
        ? new mongoose.Types.ObjectId(ctx.userId)
        : ctx.userId;

      const [fromDoc, toDoc] = await Promise.all([
        Session.findOne({ _id: fromSessionId, userId: userObjectId }).lean(),
        Session.findOne({ _id: toSessionId, userId: userObjectId }).lean(),
      ]);

      if (!fromDoc) return fail(`Session "${fromSessionId}" not found.`);
      if (!toDoc) return fail(`Session "${toSessionId}" not found.`);

      const fields = [
        'loadBalancerName',
        'domain',
        'subdomain',
        'strategy',
        'exposeRealOrigin',
        'actionType',
        'isActive',
      ] as const;

      const metadataChanges: Record<string, { from: unknown; to: unknown }> = {};
      for (const field of fields) {
        const a = (fromDoc as any)[field] ?? null;
        const b = (toDoc as any)[field] ?? null;
        if (a !== b) metadataChanges[field] = { from: a, to: b };
      }

      const fromPlacement = JSON.stringify((fromDoc as any).placement ?? null);
      const toPlacement = JSON.stringify((toDoc as any).placement ?? null);
      if (fromPlacement !== toPlacement) {
        metadataChanges.placement = {
          from: (fromDoc as any).placement ?? null,
          to: (toDoc as any).placement ?? null,
        };
      }

      const scriptDiffAvailable = Boolean(fromDoc.content && toDoc.content);
      const scriptDiff = scriptDiffAvailable
        ? computeLineDiff(fromDoc.content, toDoc.content)
        : null;
      ctx.log.info(`diff_sessions ${fromSessionId}..${toSessionId} → scriptDiffAvailable=${scriptDiffAvailable}`);

      return ok({
        from: { id: String(fromDoc._id), createdAt: fromDoc.createdAt, actionType: fromDoc.actionType },
        to: { id: String(toDoc._id), createdAt: toDoc.createdAt, actionType: toDoc.actionType },
        metadataChanges,
        scriptDiffAvailable,
        scriptDiff,
      });
    },
    {
      name: 'diff_sessions',
      description: 'Compare two deployment session snapshots (metadata + Worker script diff) to see what changed between deploys.',
      verboseParsingErrors: true,
      schema: {
        type: 'object',
        properties: {
          fromSessionId: { type: 'string', description: 'Baseline sessionId from list_sessions' },
          toSessionId: { type: 'string', description: 'Target sessionId from list_sessions' },
        },
        required: ['fromSessionId', 'toSessionId'],
      },
    }
  );
}
