import type { BaseMessage } from '@langchain/core/messages';
import { ToolMessage } from '@langchain/core/messages';
import {
  filterNonMutatingCalls,
  partitionToolCalls,
  runToolBatch,
  type ToolBatchCall,
} from '../../../modules/ai/services/toolCall.service';
import type { ToolCallRecord } from '../../../modules/ai/types/ai.types';

const noopLog = {
  info: jest.fn(),
  warn: jest.fn(),
  error: jest.fn(),
} as any;

const noopCancellation = {
  throwIfCancelled: jest.fn().mockResolvedValue(undefined),
} as any;

describe('toolCall.service', () => {
  describe('filterNonMutatingCalls', () => {
    it('filters out mutating tool calls and keeps read-only calls', () => {
      const calls: ToolBatchCall[] = [
        { id: '1', name: 'list_zones' },
        { id: '2', name: 'create_load_balancer' },
        { id: '3', name: 'get_analytics' },
        { id: '4', name: 'delete_gateway' },
      ];

      expect(filterNonMutatingCalls(calls).map((c) => c.name)).toEqual([
        'list_zones',
        'get_analytics',
      ]);
    });
  });

  describe('partitionToolCalls', () => {
    it('groups contiguous non-mutating calls and isolates mutating calls in order', () => {
      const calls: ToolBatchCall[] = [
        { id: '1', name: 'list_zones' },
        { id: '2', name: 'get_analytics' },
        { id: '3', name: 'create_load_balancer' },
        { id: '4', name: 'list_load_balancers' },
      ];

      expect(partitionToolCalls(calls)).toEqual([
        { parallel: true, calls: [calls[0], calls[1]], startIndex: 0 },
        { parallel: false, calls: [calls[2]], startIndex: 2 },
        { parallel: true, calls: [calls[3]], startIndex: 3 },
      ]);
    });
  });

  describe('runToolBatch', () => {
    it('runs contiguous non-mutating calls in parallel via Promise.allSettled', async () => {
      let active = 0;
      let maxActive = 0;

      const makeSlowTool = (payload: unknown) => ({
        invoke: jest.fn(async () => {
          active += 1;
          maxActive = Math.max(maxActive, active);
          await new Promise((r) => setTimeout(r, 25));
          active -= 1;
          return JSON.stringify({ ok: true, data: payload });
        }),
      });

      const toolsByName = new Map([
        ['list_zones', makeSlowTool({ zones: [] })],
        ['get_analytics', makeSlowTool({ requests: 42 })],
      ]);

      const messages: BaseMessage[] = [];
      const toolCalls: ToolCallRecord[] = [];
      const emit = jest.fn();

      const { shouldEnterRca } = await runToolBatch({
        calls: [
          { id: 'c1', name: 'list_zones', args: {} },
          { id: 'c2', name: 'get_analytics', args: { type: 'load_balancer', id: '1' } },
        ],
        toolsByName,
        messages,
        toolCalls,
        failuresByTool: new Map(),
        rcaMode: false,
        maxFailuresPerTool: 2,
        cancellation: noopCancellation,
        emit,
        log: noopLog,
      });

      expect(shouldEnterRca).toBe(false);
      expect(maxActive).toBe(2);
      expect(toolCalls).toHaveLength(2);
      expect(messages).toHaveLength(2);
      expect((messages[0] as ToolMessage).tool_call_id).toBe('c1');
      expect((messages[1] as ToolMessage).tool_call_id).toBe('c2');
    });

    it('does not stop other parallel calls when one fails, and skips later segments on terminal error', async () => {
      const conflictErr: any = new Error('Already exists');
      conflictErr.statusCode = 409;

      const toolsByName = new Map([
        ['list_zones', { invoke: jest.fn().mockRejectedValue(conflictErr) }],
        ['get_analytics', { invoke: jest.fn().mockResolvedValue(JSON.stringify({ ok: true, data: { ok: 1 } })) }],
        ['create_load_balancer', { invoke: jest.fn() }],
      ]);

      const messages: BaseMessage[] = [];
      const toolCalls: ToolCallRecord[] = [];

      const { shouldEnterRca } = await runToolBatch({
        calls: [
          { id: 'c1', name: 'list_zones', args: {} },
          { id: 'c2', name: 'get_analytics', args: {} },
          { id: 'c3', name: 'create_load_balancer', args: {} },
        ],
        toolsByName,
        messages,
        toolCalls,
        failuresByTool: new Map(),
        rcaMode: false,
        maxFailuresPerTool: 2,
        cancellation: noopCancellation,
        emit: jest.fn(),
        log: noopLog,
      });

      expect(shouldEnterRca).toBe(true);
      expect(toolsByName.get('get_analytics')!.invoke).toHaveBeenCalledTimes(1);
      expect(toolsByName.get('create_load_balancer')!.invoke).not.toHaveBeenCalled();
      expect(toolCalls.map((t) => [t.name, t.ok])).toEqual([
        ['list_zones', false],
        ['get_analytics', true],
      ]);
      expect(messages).toHaveLength(3);
      expect((messages[2] as ToolMessage).tool_call_id).toBe('c3');
    });
  });
});
