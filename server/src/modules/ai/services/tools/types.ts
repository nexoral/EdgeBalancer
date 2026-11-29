import type { BaseMessage } from '@langchain/core/messages';
import type { RequestCancellation } from '../../../../utils/requestCancellation';
import type { AiEmitter } from '../../types/ai.types';
import type { RunLogger } from '../log.service';

export interface ToolContext {
  runId: string;
  userId: string;
  userEmail: string | null;
  cancellation: RequestCancellation;
  emit: AiEmitter;
  log: RunLogger;
  /** Load balancers created or modified during the run, surfaced to the client on completion. */
  touched: unknown[];
  /** Tool names find_tools has loaded; the agent loop binds only these plus find_tools. */
  unlocked: Set<string>;
  /** Signals the agent loop to compact conversation history before the next model call. */
  requestCompaction?: () => void;
  /** Returns the current conversation messages for token counting. */
  getMessages?: () => BaseMessage[];
}
