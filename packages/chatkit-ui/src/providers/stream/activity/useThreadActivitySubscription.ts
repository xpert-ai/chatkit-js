import { backgroundActivity } from '../../../workbench/agent-runs/background-task';
import { combineRequestSignals } from '../../../lib/request-abort';
import type { ReadRecovery } from '../connection/read-recovery';
import { readAgentActivity } from './agent-activity';
import { useMemo, useState, useEffect, useRef } from 'react';
import type { Client, ThreadActivitySnapshot } from '@xpert-ai/xpert-sdk';
import { parseResourceCardContent } from '@xpert-ai/chatkit-types';
import { applyResourceCard } from '../../../lib/stream-resource-card';
import { normalizeConversationMessagesPage } from '../history/pagination';
import { waitForAbortableDelay } from '../history/reconciliation';
import { upsertMessages } from '../messages/reducer';
import { hasLoadedRunMessages } from './message-baseline';
import { reconcileInputMessages } from './input-messages';
import type { useStreamMessages } from '../messages/useStreamMessages';
import type { useStreamRunState } from '../runs/useStreamRunState';
import type { useStreamTransport } from '../transport/useStreamTransport';
import type { StateType } from '../types';

type Options = Pick<
  ReturnType<typeof useStreamMessages>,
  'valuesRef' | 'setValues'
> &
  Pick<
    ReturnType<typeof useStreamRunState>,
    'isLoadingRef' | 'pauseRequestedRef'
  > &
  Pick<ReturnType<typeof useStreamTransport>, 'runStream'> & {
    recovery: ReadRecovery;
    client: Client<StateType>;
    threadId: string | null;
    conversationId: string | null;
    enabled: boolean;
    scopeKey: string;
  };

/** Discovery outlives individual answers. Its cancellation never cancels a server run. */
export function useThreadActivitySubscription(options: Options) {
  const current = useRef(options);
  current.current = options;
  const { client, threadId, conversationId, enabled, scopeKey, recovery } =
    options;
  const scope = useMemo(
    () => ({ client, threadId, conversationId, scopeKey, recovery, enabled }),
    [client, threadId, conversationId, scopeKey, recovery, enabled],
  );
  const [discovery, setDiscovery] = useState<{
    scope: typeof scope;
    items: ReturnType<typeof readAgentActivity> | null;
  }>();
  useEffect(() => {
    if (!enabled || !threadId || !conversationId) return;
    const controller = new AbortController();
    const signal =
      combineRequestSignals([controller.signal, recovery.signal]) ??
      controller.signal;
    const observed = new Map<string, string>();
    let snapshot: ThreadActivitySnapshot | null = null;
    let initialized = false;
    const isCurrent = () =>
      !signal.aborted &&
      current.current.threadId === threadId &&
      current.current.conversationId === conversationId &&
      current.current.scopeKey === scopeKey;
    const key = (
      run: ThreadActivitySnapshot['runs'][number] & { messageCount?: number },
    ) =>
      `${run.status}:${run.updatedAt}:${run.messageRevision}:${run.messageCount ?? ''}`;
    const live = (status: string) =>
      status === 'pending' || status === 'running';

    const receive = async () => {
      while (isCurrent() && (await recovery.wait(signal))) {
        try {
          for await (const next of client.threads.watchActivity(threadId, {
            signal,
          })) {
            if (!isCurrent()) return;
            if (!initialized) {
              // Keep older paginated history lazy, but recover answers committed during history loading.
              const visibleRuns = new Set(
                current.current.valuesRef.current.messages
                  .map((message) => message.executionId)
                  .filter(Boolean),
              );
              const firstVisible = next.runs.findIndex((run) =>
                visibleRuns.has(run.id),
              );
              for (const [index, run] of next.runs.entries()) {
                if (index < firstVisible && !live(run.status))
                  observed.set(run.id, key(run));
              }
              initialized = true;
            }
            snapshot = next;
            const items = readAgentActivity(next.agentRuns);
            setDiscovery(
              items
                ? { scope, items: [...items, ...backgroundActivity(next)] }
                : undefined,
            );
            recovery.succeeded('activity');
            for (const run of next.runs)
              if (!live(run.status)) recovery.succeeded(`run:${run.id}`);
          }
          if (isCurrent()) {
            setDiscovery(undefined);
            recovery.failed('activity', new Error('Activity connection ended'));
          }
        } catch (error) {
          if (!isCurrent()) return;
          const revoked =
            error &&
            typeof error === 'object' &&
            'status' in error &&
            (error.status === 401 || error.status === 403);
          setDiscovery(revoked ? { scope, items: null } : undefined);
          recovery.failed('activity', error);
        }
      }
    };
    // A live answer may stream for minutes; card state must not wait for it.
    const projectCards = async () => {
      while (isCurrent() && !recovery.stopped) {
        const value = snapshot;
        if (value) {
          // Card projections only replace existing cards by their bound message/resource identity.
          current.current.setValues((previous) => {
            if (!isCurrent()) return previous;
            let messages = previous.messages;
            for (const item of value.cards) {
              const card = parseResourceCardContent(item);
              if (card) messages = applyResourceCard(messages, card);
            }
            return messages === previous.messages
              ? previous
              : { ...previous, messages };
          });
        }
        await waitForAbortableDelay(signal, 1000);
      }
    };
    const reconcile = async () => {
      while (isCurrent() && !recovery.stopped) {
        const value = snapshot;
        if (value && (await recovery.wait(signal))) {
          for (const run of value.runs) {
            if (!isCurrent()) return;
            if (
              current.current.isLoadingRef.current ||
              current.current.pauseRequestedRef.current
            )
              break;
            if (observed.get(run.id) === key(run)) continue;
            if (
              !live(run.status) &&
              hasLoadedRunMessages(
                run,
                current.current.valuesRef.current.messages,
              )
            ) {
              observed.set(run.id, key(run));
              continue;
            }
            try {
              if (live(run.status)) {
                await current.current.runStream(
                  threadId,
                  null,
                  { joinExistingThread: true },
                  run.id,
                );
              } else {
                // Final DB messages are authoritative. Never replay deltas over a committed snapshot.
                let offset = 0;
                const messages: StateType['messages'] = [];
                while (isCurrent()) {
                  const page = await recovery.read(
                    `messages:${run.id}:${offset}`,
                    (readSignal) =>
                      client.conversations.searchMessages(
                        conversationId,
                        {
                          where: { threadId, role: 'ai', executionId: run.id },
                          order: { createdAt: 'ASC' },
                          limit: 100,
                          offset,
                        },
                        { signal: readSignal },
                      ),
                    signal,
                  );
                  messages.push(
                    ...normalizeConversationMessagesPage(page).messages,
                  );
                  offset += page.items?.length ?? 0;
                  if (!page.items?.length || offset >= page.total) break;
                }
                if (!isCurrent()) return;
                if (current.current.isLoadingRef.current) break;
                current.current.setValues((previous) =>
                  isCurrent()
                    ? {
                        ...previous,
                        messages: upsertMessages(previous.messages, messages),
                      }
                    : previous,
                );
                observed.set(run.id, key(run));
              }
            } catch {
              // Discovery/reconciliation retry reads only; never resend the user's input.
              if (!isCurrent()) return;
            }
          }
        }
        await waitForAbortableDelay(signal, 1000);
      }
    };
    // Input rows have no executionId. Resolve explicit parent identities independently
    // of the output stream so quotes/files also appear while an external run is live.
    const projectInputs = async () => {
      const checked = new Set<string>();
      while (isCurrent() && !recovery.stopped) {
        try {
          await reconcileInputMessages({
            client,
            recovery,
            conversationId,
            threadId,
            signal,
            isCurrent,
            checked,
            getMessages: () => current.current.valuesRef.current.messages,
            setValues: (update) => current.current.setValues(update),
          });
        } catch {
          if (!isCurrent()) return;
        }
        await waitForAbortableDelay(signal, 1000);
      }
    };
    void receive();
    void projectCards();
    void projectInputs();
    void reconcile();
    return () => controller.abort();
  }, [client, threadId, conversationId, enabled, scopeKey, recovery, scope]);
  return discovery?.scope === scope ? discovery.items : undefined;
}
