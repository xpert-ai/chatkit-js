import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useChatkitTranslation } from '../../i18n/useChatkitTranslation';
import type { AgentRunInfo } from '../../lib/agent-runs';
import type {
  ExecutionNavigationRequest,
  ExecutionNavigationResult,
} from '../client-command-payload';
import type { WorkbenchRuntime } from '../WorkbenchRuntime';
import type { ExternalAssistantRun } from '../external-assistant/external-assistant-runs';
import { BACKGROUND_TASKS_VIEW_KEY, backgroundInfo } from './background-task';
import { accessDenied, needsUpdate } from './discovery';

type Selection = {
  scope: string;
  id: string | null;
  legacy?: AgentRunInfo;
  closed?: boolean;
};
export function useBackgroundTasks(
  stream: WorkbenchRuntime,
  scope: string,
  enabled: boolean,
  select: (key: string) => void,
  setOpen: (open: boolean) => void,
) {
  const { t } = useChatkitTranslation();
  const [session, setSession] = useState<Selection>();
  const authorized = enabled && stream.agentActivity !== null;
  const current = session?.scope === scope && authorized ? session : undefined;
  useEffect(() => {
    setSession((prev) =>
      authorized && prev?.scope === scope ? prev : undefined,
    );
  }, [authorized, scope]);
  const entries = useMemo(
    () =>
      enabled
        ? (stream.agentActivity?.filter((info) => info.backgroundTask) ?? [])
        : [],
    [enabled, stream.agentActivity],
  );
  const runs = useMemo<ExternalAssistantRun[]>(() => {
    const items = [...entries];
    if (
      current?.legacy &&
      !items.some((item) => item.id === current.legacy?.id)
    )
      items.push(current.legacy);
    return items.map((info) => ({
      id: info.id,
      segments: [],
      liveIndex: true,
      info:
        info.backgroundTask && info.backgroundTask.attempt > 1
          ? {
              ...info,
              title: t('workbench.externalAssistants.attempt', {
                name: info.title,
                count: info.backgroundTask.attempt,
              }),
            }
          : info,
    }));
  }, [entries, current?.legacy, t]);
  const byMessage = useMemo(() => {
    const index = new Map<string, ExternalAssistantRun[]>();
    for (const run of runs) {
      const id = run.info.anchorMessageId;
      if (!id) continue;
      const group = index.get(id);
      if (group) group.push(run);
      else index.set(id, [run]);
    }
    return index;
  }, [runs]);
  const latest = useRef(scope);
  latest.current = scope;
  const request = useRef<AbortController | null>(null);
  useEffect(
    () => () => {
      request.current?.abort();
    },
    [scope, authorized, stream.client],
  );
  const show = useCallback(
    (id: string | null) => {
      request.current?.abort();
      setSession((prev) => ({
        scope,
        id,
        legacy: prev?.scope === scope ? prev.legacy : undefined,
      }));
      select(BACKGROUND_TASKS_VIEW_KEY);
      setOpen(true);
    },
    [scope, select, setOpen],
  );
  const { client, threadId, projectId } = stream;
  const lookup = useCallback(
    async (ref: ExecutionNavigationRequest, signal: AbortSignal) => {
      if (!threadId || !ref.threadId || !client.runs?.getTranscript) return;
      const options = {
        background: true as const,
        targetConversationId: ref.conversationId,
        targetThreadId: ref.threadId,
        limit: 1,
        signal,
      };
      const page = await client.runs.getTranscript(
        threadId,
        ref.executionId,
        options,
      );
      const info = backgroundInfo(page.run);
      if (
        info?.id === ref.executionId &&
        info.backgroundTask?.conversationId === ref.conversationId &&
        info.backgroundTask.threadId === ref.threadId
      )
        return info;
    },
    [client, threadId],
  );
  const openReference = useCallback(
    async (
      ref: ExecutionNavigationRequest,
    ): Promise<ExecutionNavigationResult> => {
      const unsupported = { success: false as const, code: 'unsupported' };
      if (
        !authorized ||
        !threadId ||
        (ref.projectId && ref.projectId !== projectId)
      )
        return unsupported;
      const found = entries.find(
        (item) =>
          item.id === ref.executionId &&
          item.backgroundTask?.conversationId === ref.conversationId &&
          (!ref.threadId || item.backgroundTask.threadId === ref.threadId),
      );
      if (found) {
        show(found.id);
        return { success: true, status: 'opened' };
      }
      if (!ref.threadId) return unsupported;
      request.current?.abort();
      const controller = new AbortController();
      request.current = controller;
      try {
        const info = await lookup(ref, controller.signal);
        if (controller.signal.aborted || latest.current !== scope)
          return { success: false, code: 'stale_context' };
        if (!info) return unsupported;
        setSession({ scope, id: info.id, legacy: info });
        select(BACKGROUND_TASKS_VIEW_KEY);
        setOpen(true);
        return { success: true, status: 'opened' };
      } catch (error) {
        if (controller.signal.aborted)
          return { success: false, code: 'stale_context' };
        if (
          accessDenied(error) ||
          (current?.legacy?.id === ref.executionId &&
            error &&
            typeof error === 'object' &&
            'status' in error &&
            error.status === 404)
        ) {
          setSession((prev) =>
            prev?.legacy?.id === ref.executionId ? undefined : prev,
          );
          return { success: false, code: 'execution_load_failed' };
        }
        return unsupported;
      }
    },
    [
      entries,
      current?.legacy?.id,
      authorized,
      scope,
      projectId,
      threadId,
      show,
      select,
      setOpen,
      lookup,
    ],
  );
  // Older task-manager records have no source link and cannot be discovered by the source stream.
  const legacy = current?.legacy;
  useEffect(() => {
    const ref = legacy?.backgroundTask;
    if (
      !legacy ||
      !ref ||
      current?.closed ||
      !needsUpdate(legacy) ||
      entries.some((item) => item.id === legacy.id)
    )
      return;
    const ctrl = new AbortController();
    const timer = setTimeout(async () => {
      const next = await lookup(
        { ...ref, executionId: legacy.id },
        ctrl.signal,
      ).catch((error: unknown) => {
        if (
          accessDenied(error) ||
          (error &&
            typeof error === 'object' &&
            'status' in error &&
            error.status === 404)
        )
          return undefined;
        return { ...legacy };
      });
      if (!ctrl.signal.aborted)
        setSession((prev) =>
          prev?.legacy === legacy ? { ...prev, legacy: next } : prev,
        );
    }, 2500);
    return () => {
      clearTimeout(timer);
      ctrl.abort();
    };
  }, [entries, legacy, current?.closed, lookup]);
  const close = useCallback(() => {
    request.current?.abort();
    setSession({ scope, id: null, closed: true });
  }, [scope]);
  return useMemo(
    () => ({
      runs,
      byMessage,
      show,
      close,
      openReference,
      selectedId: runs.find((run) => run.id === current?.id)?.id ?? null,
      opened: enabled && !current?.closed && runs.length > 0,
    }),
    [runs, byMessage, show, close, openReference, current, enabled],
  );
}
