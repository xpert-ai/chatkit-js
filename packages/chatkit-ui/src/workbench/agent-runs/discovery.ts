import type { Client } from '@xpert-ai/xpert-sdk';
import { isRunningRunStatus } from '../../lib/agent-run-render-tree';
import type { AgentRunInfo } from '../../lib/agent-runs';
export type Scope = { client?: Client | null; threadId?: string | null };
export type RunUpdate = (threadId: string, run: AgentRunInfo) => void;

export function accessDenied(error: unknown) {
  return (
    error !== null &&
    typeof error === 'object' &&
    'status' in error &&
    (error.status === 401 || error.status === 403)
  );
}

export function needsUpdate(info: AgentRunInfo) {
  return (
    isRunningRunStatus(info.status) ||
    info.status === 'pending' ||
    info.status === 'waiting' ||
    (info.worker?.returnMode === 'async' &&
      (!info.worker.notification ||
        ['running', 'waiting', 'pending'].includes(info.worker.notification)))
  );
}
