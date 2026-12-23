import { useEffect, useMemo, useRef, useState } from 'react';
import { z } from 'zod';
import {
  isRunningRunStatus,
  normalizeRunStatus,
} from '../../lib/agent-run-render-tree';
import {
  mergeAgentRunInfo,
  normalizeAgentRunInfo,
  type AgentRunInfo,
} from '../../lib/agent-runs';
import type { ExternalAssistantRun } from '../external-assistant/external-assistant-runs';
import {
  accessDenied,
  needsUpdate,
  type Scope,
  type RunUpdate,
} from './discovery';
const pageSchema = z.object({
  nextCursor: z.number().int().nonnegative(),
  hasMore: z.boolean(),
  items: z.array(z.unknown()),
});

function staleStart(current: AgentRunInfo, incoming: AgentRunInfo) {
  return (
    isRunningRunStatus(incoming.status) &&
    !['pending', 'waiting', 'running'].includes(
      normalizeRunStatus(current.status),
    )
  );
}

// Discovery can resolve a configured avatar after the streaming call was
// inserted. Patch only the avatar when the rest of the card is already current.
function messageUpdate(current: AgentRunInfo, incoming: AgentRunInfo) {
  if (
    !staleStart(current, incoming) &&
    (incoming.status !== current.status ||
      incoming.worker?.notification !== current.worker?.notification ||
      incoming.businessOutcome?.status !== current.businessOutcome?.status)
  )
    return incoming;
  if (!current.avatar && incoming.avatar)
    return { id: incoming.id, avatar: incoming.avatar };
}

/** One batched read per thread, including background work after the primary run has ended. */
export function useAgentRunIndex({
  client,
  threadId,
  source,
  activity,
  awaitSnapshot = false,
  active,
  primaryRunning,
  onUpdate,
}: Scope & {
  source: ExternalAssistantRun[];
  activity?: AgentRunInfo[] | null;
  awaitSnapshot?: boolean;
  active: boolean;
  primaryRunning: boolean;
  onUpdate?: RunUpdate;
}) {
  const scope = useMemo(() => ({ client, threadId }), [client, threadId]);
  const [index, setIndex] = useState<{
    scope: Scope;
    items: Map<string, AgentRunInfo>;
  }>();
  const latest = useRef({ source, onUpdate });
  latest.current = { source, onUpdate };
  const signature = JSON.stringify(
    source
      .filter((item) => item.info.transcriptVersion !== undefined)
      .map((item) => [item.id, item.info.status]),
  );
  const negotiated = useRef<Scope | null>(null);
  const live = active && activity !== undefined;
  const byId = useMemo(
    () =>
      activity ? new Map(activity.map((run) => [run.id, run])) : undefined,
    [activity],
  );
  useEffect(() => {
    if (!active || !byId || !threadId) return;
    for (const run of latest.current.source) {
      const info = byId.get(run.id);
      if (!info || run.info.transcriptVersion === undefined) continue;
      const update = messageUpdate(run.info, info);
      if (update) latest.current.onUpdate?.(threadId, update);
    }
  }, [active, byId, threadId, signature]);
  useEffect(() => {
    if (live) {
      negotiated.current = scope;
      setIndex(undefined);
      return;
    }
    if (!client || !threadId || !active || signature === '[]') return;
    const runs = client.runs;
    if (!('listAgentRuns' in runs) || typeof runs.listAgentRuns !== 'function')
      return;
    const list = runs.listAgentRuns.bind(runs);
    const request = new AbortController();
    let timer: ReturnType<typeof setTimeout>;
    const refresh = async () => {
      if (request.signal.aborted) return;
      if (document.hidden) {
        timer = setTimeout(refresh, 3000);
        return;
      }
      let again = true;
      try {
        const items = new Map<string, AgentRunInfo>();
        let after = 0;
        for (;;) {
          const page = pageSchema.parse(
            await list(threadId, { after, signal: request.signal }),
          );
          if (request.signal.aborted) return;
          for (const raw of page.items) {
            const info = normalizeAgentRunInfo(raw);
            if (info) items.set(info.id, info);
          }
          if (!page.hasMore) break;
          if (page.nextCursor <= after) throw Error('Invalid agent run cursor');
          after = page.nextCursor;
        }
        setIndex({ scope, items });
        again = false;
        for (const run of latest.current.source) {
          if (run.info.transcriptVersion === undefined) continue;
          const info = items.get(run.id);
          // A child can finish before its enclosing message is committed.
          // Refresh once more when the primary stream closes.
          if (
            needsUpdate(info ?? run.info) ||
            (primaryRunning && !info?.lastActivity)
          )
            again = true;
          const update = info && messageUpdate(run.info, info);
          if (update) latest.current.onUpdate?.(threadId, update);
        }
      } catch (error) {
        if (request.signal.aborted) return;
        if (accessDenied(error)) {
          setIndex(undefined);
          return;
        }
      }
      if (again) timer = setTimeout(refresh, 3000);
    };
    // Let the first SSE snapshot negotiate discovery before starting fallback reads.
    // Reconnecting after a confirmed subscription can fall back immediately.
    if (awaitSnapshot && negotiated.current !== scope) {
      timer = setTimeout(() => {
        negotiated.current = scope;
        void refresh();
      }, 2000);
    } else void refresh();
    return () => {
      request.abort();
      clearTimeout(timer);
    };
  }, [
    scope,
    client,
    threadId,
    active,
    signature,
    primaryRunning,
    live,
    awaitSnapshot,
  ]);
  return useMemo(() => {
    if (activity === null) return [];
    const selected = live
      ? byId
      : index?.scope === scope
        ? index.items
        : undefined;
    if (!selected || !active) return source;
    const items = new Map(selected);
    const merged = source.map((run) => {
      const incoming = items.get(run.id);
      items.delete(run.id);
      if (run.info.transcriptVersion === undefined) return run;
      if (!incoming) return live ? { ...run, liveIndex: true } : run;
      const info = staleStart(run.info, incoming)
        ? mergeAgentRunInfo(incoming, run.info)
        : mergeAgentRunInfo(run.info, incoming);
      return { ...run, info, liveIndex: live };
    });
    for (const info of items.values())
      merged.push({ id: info.id, info, segments: [], liveIndex: live });
    return merged;
  }, [scope, index, source, activity, live, byId, active]);
}
