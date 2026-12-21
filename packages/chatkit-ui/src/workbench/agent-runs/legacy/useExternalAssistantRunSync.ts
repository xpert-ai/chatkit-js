import * as React from 'react';
import type { Client, Run } from '@xpert-ai/xpert-sdk';
import {
  mergeAgentRunInfo,
  normalizeAgentRunInfo,
  type AgentRunInfo,
} from '../../../lib/agent-runs';
import {
  getAgentRunDuration,
  isRunningRunStatus,
} from '../../../lib/agent-run-render-tree';
import type { ExternalAssistantRun } from '../../external-assistant/external-assistant-runs';

function needsRefresh(info: AgentRunInfo) {
  if (info.transcriptVersion !== undefined) return false;
  if (info.worker?.returnMode !== 'async')
    return isRunningRunStatus(info.status);
  const state = info.worker.notification;
  return (
    !state || state === 'running' || state === 'waiting' || state === 'pending'
  );
}

/** A cancel receipt is not an end event. Reconcile with persisted executions when SSE is delayed or lost. */
export function useExternalAssistantRunSync({
  client,
  threadId,
  runs,
  active,
  statusOnly = false,
  onRunUpdate,
}: {
  client?: Client | null;
  threadId?: string | null;
  runs: ExternalAssistantRun[];
  active: boolean;
  /** Poll only the small status endpoint when the Workbench is mounted but closed. */
  statusOnly?: boolean;
  onRunUpdate?: (threadId: string, run: AgentRunInfo) => void;
}) {
  const [confirmed, setConfirmed] = React.useState<
    Record<string, AgentRunInfo>
  >({});
  const scope = React.useMemo(() => ({ client, threadId }), [client, threadId]);
  const current = React.useRef({ scope, runs, onRunUpdate });
  current.current = { scope, runs, onRunUpdate };
  const mounted = React.useRef(true);
  const pending = React.useRef(new Map<string, Promise<void>>());
  const cacheScope = React.useRef(scope);
  const legacyStatus = React.useRef(false);
  React.useEffect(() => {
    legacyStatus.current = false;
    if (cacheScope.current !== scope) {
      cacheScope.current = scope;
      setConfirmed({});
      pending.current.clear();
    }
  }, [scope]);
  const keyFor = (id: string) => `${threadId}:${id}`;
  const reconciled = runs.map((run) => {
    const snapshot =
      cacheScope.current === scope ? confirmed[keyFor(run.id)] : undefined;
    return snapshot &&
      (isRunningRunStatus(run.info.status) ||
        run.info.worker?.returnMode === 'async')
      ? { ...run, info: mergeAgentRunInfo(run.info, snapshot) }
      : run;
  });
  const runningIds = JSON.stringify(
    reconciled.filter((run) => needsRefresh(run.info)).map((run) => run.id),
  );
  const idsRef = React.useRef<string[]>([]);
  idsRef.current = reconciled
    .filter((run) => needsRefresh(run.info))
    .map((run) => run.id);

  const refresh = React.useCallback(async () => {
    if (
      !client ||
      !threadId ||
      !mounted.current ||
      current.current.scope !== scope
    )
      return;
    await Promise.allSettled(
      idsRef.current.map((id) => {
        const key = `${threadId}:${id}`;
        const existing = pending.current.get(key);
        if (existing) return existing;
        const background =
          current.current.runs.find((run) => run.id === id)?.info.worker
            ?.returnMode === 'async';
        const useStatusEndpoint =
          !legacyStatus.current && typeof client.runs.getStatus === 'function';
        const request = (
          useStatusEndpoint && (statusOnly || !background)
            ? client.runs.getStatus(threadId, id).catch((error: unknown) => {
                if (
                  error &&
                  typeof error === 'object' &&
                  'status' in error &&
                  (error.status === 404 || error.status === 405)
                ) {
                  legacyStatus.current = true;
                  return client.runs.get(threadId, id);
                }
                throw error;
              })
            : client.runs.get(threadId, id)
        )
          .then((snapshot) => {
            if (
              !mounted.current ||
              current.current.scope !== scope ||
              snapshot.run_id !== id ||
              snapshot.thread_id !== threadId ||
              (!background && isRunningRunStatus(snapshot.status))
            )
              return;
            const run = current.current.runs.find((item) => item.id === id);
            if (!run) return;
            const info = confirmedRunInfo(snapshot, run.info);
            setConfirmed((previous) => ({ ...previous, [key]: info }));
            // Keep private activity local to this view. Only the execution status repairs the thread.
            if (!background || statusOnly)
              current.current.onRunUpdate?.(threadId, info);
            else if (run.info.status !== info.status)
              current.current.onRunUpdate?.(threadId, {
                id,
                status: info.status,
                elapsedTime: info.elapsedTime,
                updatedAt: info.updatedAt,
              });
          })
          .finally(() => {
            if (pending.current.get(key) === request)
              pending.current.delete(key);
          });
        pending.current.set(key, request);
        return request;
      }),
    );
  }, [client, threadId, scope, statusOnly]);

  React.useEffect(() => {
    if (!active || !client || !threadId || runningIds === '[]') return;
    const refreshVisible = () => {
      if (!document.hidden) void refresh();
    };
    refreshVisible();
    const timer = window.setInterval(() => {
      refreshVisible();
    }, 5000);
    document.addEventListener('visibilitychange', refreshVisible);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener('visibilitychange', refreshVisible);
    };
  }, [active, client, threadId, runningIds, refresh]);

  React.useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);
  return { runs: reconciled, refresh };
}

function confirmedRunInfo(snapshot: Run, previous: AgentRunInfo): AgentRunInfo {
  const summary = normalizeAgentRunInfo(snapshot.metadata?.agentRun);
  if (summary?.id === snapshot.run_id && summary.status === snapshot.status)
    return summary;
  // Older servers expose only the Run envelope. Freeze timing when its terminal status is observed.
  const observedAt = Date.now();
  return {
    id: snapshot.run_id,
    status: snapshot.status,
    updatedAt: snapshot.updated_at,
    endedAt: snapshot.updated_at,
    elapsedTime: getAgentRunDuration(previous, observedAt) ?? undefined,
  };
}
