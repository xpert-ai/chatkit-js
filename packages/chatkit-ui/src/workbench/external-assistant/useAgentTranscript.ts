import { useEffect, useMemo, useRef, useState } from 'react';
import { z } from 'zod';
import type { Client } from '@xpert-ai/xpert-sdk';
import type { AssistantMessageWithAgentRuns } from '../../lib/agent-run-render-tree';
import { isRunningRunStatus } from '../../lib/agent-run-render-tree';
import {
  mergeAgentRunInfo,
  normalizeAgentRunInfo,
  type AgentRunInfo,
} from '../../lib/agent-runs';
import type { ExternalAssistantRun } from './external-assistant-runs';

const position = z.number().int().nonnegative();
const pageSchema = z.object({
  nextCursor: position,
  hasMore: z.boolean(),
  items: z.array(z.unknown()),
});
const itemSchema = z.object({
  id: z.string(),
  firstSeq: position,
  seq: position,
  role: z.enum(['user', 'assistant']),
  content: z.array(z.object({ type: z.string() }).passthrough()),
});
const transcriptSchema = pageSchema.extend({
  run: z.object({ id: z.string() }).passthrough(),
  items: z.array(itemSchema),
  incomplete: z.boolean().optional(),
});
type Item = z.infer<typeof itemSchema>;
type Scope = { client?: Client | null; threadId?: string | null };
type RunUpdate = (threadId: string, run: AgentRunInfo) => void;

function accessDenied(error: unknown) {
  return (
    error !== null &&
    typeof error === 'object' &&
    'status' in error &&
    (error.status === 401 || error.status === 403)
  );
}

function needsUpdate(info: AgentRunInfo) {
  return (
    isRunningRunStatus(info.status) ||
    info.status === 'pending' ||
    info.status === 'waiting' ||
    (info.worker?.returnMode === 'async' &&
      (!info.worker.notification ||
        ['running', 'waiting', 'pending'].includes(info.worker.notification)))
  );
}

/** One batched read per thread, including background work after the primary run has ended. */
export function useAgentRunIndex({
  client,
  threadId,
  source,
  active,
  primaryRunning,
  onUpdate,
}: Scope & {
  source: ExternalAssistantRun[];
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
  useEffect(() => {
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
          if (
            info &&
            (info.status !== run.info.status ||
              info.worker?.notification !== run.info.worker?.notification ||
              info.businessOutcome?.status !== run.info.businessOutcome?.status)
          )
            latest.current.onUpdate?.(threadId, info);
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
    void refresh();
    return () => {
      request.abort();
      clearTimeout(timer);
    };
  }, [scope, client, threadId, active, signature, primaryRunning]);
  return useMemo(() => {
    if (!index || index.scope !== scope || signature === '[]') return source;
    const items = new Map(index.items);
    const merged = source.map((run) => {
      const incoming = items.get(run.id);
      items.delete(run.id);
      if (!incoming || run.info.transcriptVersion === undefined) return run;
      const info =
        !isRunningRunStatus(run.info.status) &&
        isRunningRunStatus(incoming.status)
          ? mergeAgentRunInfo(incoming, run.info)
          : mergeAgentRunInfo(run.info, incoming);
      return { ...run, info };
    });
    for (const info of items.values())
      merged.push({ id: info.id, info, segments: [] });
    return merged;
  }, [scope, index, source, signature]);
}

export function mergeTranscript(items: Map<string, Item>, updates: Item[]) {
  for (const item of updates) {
    const previous = items.get(item.id);
    if (!previous || previous.seq < item.seq) items.set(item.id, item);
  }
  return [...items.values()].sort((a, b) => a.firstSeq - b.firstSeq);
}

export function useAgentTranscript({
  client,
  threadId,
  run,
  active,
  runs,
}: Scope & {
  run?: ExternalAssistantRun;
  active: boolean;
  runs: ExternalAssistantRun[];
}) {
  const id = run?.info.transcriptVersion !== undefined ? run.id : undefined;
  const scope = useMemo(
    () => ({ client, threadId, id }),
    [client, threadId, id],
  );
  const [state, setState] = useState<{
    scope: typeof scope;
    items: Item[];
    failed?: boolean;
    incomplete?: boolean;
  }>();
  // Keep the cursor across status updates, but never across clients, threads or executions.
  const checkpoint = useRef<{
    scope: typeof scope;
    items: Map<string, Item>;
    after: number;
  } | null>(null);
  const pending = !!run && needsUpdate(run.info);
  const terminalVersion = pending ? undefined : run?.info.transcriptVersion;
  useEffect(() => {
    if (!client || !threadId || !id || !active) {
      checkpoint.current = null;
      return;
    }
    const api = client.runs;
    if (!('getTranscript' in api) || typeof api.getTranscript !== 'function')
      return;
    const get = api.getTranscript.bind(api);
    const request = new AbortController();
    if (checkpoint.current?.scope !== scope)
      checkpoint.current = { scope, items: new Map(), after: 0 };
    const cursor = checkpoint.current;
    const { items } = cursor;
    // A terminal execution may be visible before the enclosing reply is saved.
    let settleRetries = 3;
    let timer: ReturnType<typeof setTimeout>;
    const refresh = async () => {
      if (request.signal.aborted) return;
      if (document.hidden) {
        timer = setTimeout(refresh, 1500);
        return;
      }
      try {
        for (;;) {
          const { after } = cursor;
          const page = transcriptSchema.parse(
            await get(threadId, id, { after, signal: request.signal }),
          );
          if (request.signal.aborted) return;
          if (
            page.run.id !== id ||
            page.nextCursor < after ||
            (page.hasMore && page.nextCursor === after)
          )
            throw Error('Invalid transcript page');
          const sorted = mergeTranscript(items, page.items);
          setState({ scope, items: sorted, incomplete: page.incomplete });
          cursor.after = page.nextCursor;
          if (!page.hasMore) break;
        }
      } catch (error) {
        if (request.signal.aborted) return;
        if (accessDenied(error)) {
          checkpoint.current = null;
          setState({ scope, items: [], failed: true });
          return;
        }
        setState({ scope, items: mergeTranscript(items, []), failed: true });
      }
      if (pending) {
        timer = setTimeout(refresh, 1500);
      } else if (
        settleRetries > 0 &&
        !Array.from(items.values()).some((item) => item.role === 'assistant')
      ) {
        settleRetries--;
        timer = setTimeout(refresh, 1000);
      }
    };
    void refresh();
    return () => {
      request.abort();
      clearTimeout(timer);
    };
  }, [client, threadId, id, active, scope, pending, terminalVersion]);
  const current = state?.scope === scope ? state : undefined;
  const messages = useMemo(() => {
    const result: AssistantMessageWithAgentRuns[] = [];
    if (!id || !current) return result;
    const content = current.items
      .filter((item) => item.role === 'assistant')
      .flatMap((item) => item.content);
    for (const item of current.items)
      if (item.role === 'user')
        result.push({ id: item.id, type: 'user', content: item.content });
    const children = new Set(
      content.flatMap((part) =>
        part.type === 'agent_call' ? [part.runId] : [],
      ),
    );
    if (content.length)
      result.push({
        id: id + ':transcript',
        type: 'assistant',
        executionId: id,
        content,
        agentRuns: runs
          .filter((item) => children.has(item.id))
          .map((item) => item.info),
      });
    return result;
  }, [id, current, runs]);
  return {
    enabled: !!id,
    messages,
    loading: !!id && !current,
    failed: current?.failed,
    incomplete: current?.incomplete,
  };
}
