import { useEffect, useMemo, useRef, useState } from 'react';
import { z } from 'zod';
import { accessDenied, needsUpdate, type Scope } from './discovery';
import type { AssistantMessageWithAgentRuns } from '../../lib/agent-run-render-tree';
import type { ExternalAssistantRun } from '../external-assistant/external-assistant-runs';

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
  const targetThreadId = run?.info.backgroundTask?.threadId;
  const targetConversationId = run?.info.backgroundTask?.conversationId;
  // Job snapshots replace a possibly mutable final reply; only delegated items use incremental cursors.
  const scope = useMemo(
    () => ({ client, threadId, id, targetThreadId, targetConversationId }),
    [client, threadId, id, targetThreadId, targetConversationId],
  );
  // Do not starve a slow read when the next activity snapshot arrives first.
  // Finish this page set, then read just the latest revision for this same task.
  const [reading, setReading] = useState<{
    scope: typeof scope;
    version: number;
  }>();
  const jobVersion = targetThreadId
    ? reading?.scope === scope
      ? reading.version
      : run?.info.transcriptVersion
    : undefined;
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
    complete: boolean;
  } | null>(null);
  const pending = !!run && needsUpdate(run.info);
  const live = !!run?.liveIndex;
  const revision =
    jobVersion ?? (live || !pending ? run?.info.transcriptVersion : undefined);
  useEffect(() => {
    if (!client || !threadId || !id || !active) {
      setReading(undefined);
      checkpoint.current = null;
      return;
    }
    const api = client.runs;
    if (!('getTranscript' in api) || typeof api.getTranscript !== 'function')
      return;
    const get = api.getTranscript.bind(api);
    const request = new AbortController();
    if (checkpoint.current?.scope !== scope || jobVersion !== undefined)
      checkpoint.current = {
        scope,
        items: new Map(),
        after: 0,
        complete: false,
      };
    const cursor = checkpoint.current;
    // A live read can reach the committed revision before discovery reports it.
    // On reconnect the fallback may briefly expose the original message's
    // placeholder version. Keep a completed reply until a newer revision arrives.
    if (cursor.complete && cursor.after > 0 && revision !== undefined) {
      if (live && revision === cursor.after) return;
      if (
        !live &&
        !pending &&
        revision <= cursor.after &&
        Array.from(cursor.items.values()).some(
          (item) => item.role === 'assistant',
        )
      )
        return;
    }
    const { items } = cursor;
    // A terminal execution may be visible before the enclosing reply is saved.
    let settleRetries = 3;
    let timer: ReturnType<typeof setTimeout>;
    const refresh = async () => {
      if (request.signal.aborted) return;
      if (document.hidden) {
        document.addEventListener('visibilitychange', refresh, {
          once: true,
          signal: request.signal,
        });
        return;
      }
      if (jobVersion !== undefined) setReading({ scope, version: jobVersion });
      try {
        for (;;) {
          const { after } = cursor;
          const options = {
            after,
            signal: request.signal,
            ...(targetThreadId
              ? {
                  background: true as const,
                  targetConversationId,
                  targetThreadId,
                }
              : {}),
          };
          const page = transcriptSchema.parse(await get(threadId, id, options));
          if (request.signal.aborted) return;
          if (
            page.run.id !== id ||
            (targetThreadId &&
              (page.run.threadId !== targetThreadId ||
                page.run.conversationId !== targetConversationId)) ||
            page.nextCursor < after ||
            (page.hasMore && page.nextCursor === after)
          )
            throw Error('Invalid transcript page');
          const sorted = mergeTranscript(items, page.items);
          setState({ scope, items: sorted, incomplete: page.incomplete });
          cursor.after = page.nextCursor;
          cursor.complete = !page.hasMore;
          if (!page.hasMore) break;
        }
      } catch (error) {
        if (request.signal.aborted) return;
        if (
          accessDenied(error) ||
          (targetThreadId &&
            error &&
            typeof error === 'object' &&
            'status' in error &&
            error.status === 404)
        ) {
          checkpoint.current = null;
          setState({ scope, items: [], failed: true });
          return;
        }
        setState({ scope, items: mergeTranscript(items, []), failed: true });
        if (live && settleRetries-- > 0) timer = setTimeout(refresh, 1500);
        if (live) return;
      } finally {
        if (jobVersion !== undefined && !request.signal.aborted)
          setReading(undefined);
      }
      if (live && !(targetThreadId && !pending)) return;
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
  }, [
    client,
    threadId,
    id,
    active,
    scope,
    pending,
    live,
    revision,
    targetThreadId,
    targetConversationId,
    jobVersion,
  ]);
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
