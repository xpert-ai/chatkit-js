import * as React from 'react';
import type { ChatGroupRuntimeView } from '@xpert-ai/xpert-sdk';
import { mapChatMessageToUiMessage } from '../../providers/stream/messages/metadata';
import {
  ChatkitAvatar,
  normalizeChatkitAvatar,
} from '../../components/ui/chatkit-avatar';
import { ExternalAssistantCancelButton } from '../../components/thread/messages/external-assistant-cancel-button';
import { executionPath, ExecutionPath } from './ExecutionPath';
import { useCancelExternalAssistant } from './useCancelExternalAssistant';
import { useAgentTranscript } from '../agent-runs/useAgentTranscript';
import { useExternalAssistantRunSync } from '../agent-runs/legacy/useExternalAssistantRunSync';
import type { AgentRunInfo } from '../../lib/agent-runs';
import type { Client } from '@xpert-ai/xpert-sdk';
import { useAssistantInfo } from '../../hooks/useAssistantInfo';
import { readAssistantMessagePresentation } from '../../lib/assistant-message-presentation';
import { resolveMessagePresentation } from '../../lib/message-presentation';
import {
  ArrowLeft,
  Bot,
} from '@xpert-ai/chatkit-primitives/components/ui/icons';
import { resolveExternalAssistantAvatar } from '../../components/thread/messages/external-assistant-avatar';
import type { ChatKitOptions, ChatkitMessage } from '@xpert-ai/chatkit-types';
import { MessageList } from '../../components/thread/MessageList';
import {
  AgentRunStatus,
  ExternalAssistantAvatar,
} from '../../components/thread/messages/external-assistant-run-row';
import {
  getAgentRunTitle,
  isRunningRunStatus,
} from '../../lib/agent-run-render-tree';
import { useExecutionScroll } from './useExecutionScroll';
import { cn } from '../../lib/utils';
import { useChatkitTranslation } from '../../i18n/useChatkitTranslation';
import { ExternalAssistantRunList } from './ExternalAssistantRunList';
import {
  toExternalAssistantMessages,
  type ExternalAssistantRun,
} from './external-assistant-runs';

export function ExternalAssistantView({
  background = false,
  runs: sourceRuns,
  selectedId,
  onSelect,
  onShowMessage,
  messages,
  organizationId,
  apiUrl,
  mcpApps,
  messagePresentation,
  client,
  threadId,
  onRunUpdate,
  hasMore,
  loadingMore,
  onLoadMore,
  active = true,
  conversation,
}: {
  active?: boolean;
  background?: boolean;
  conversation?: ChatGroupRuntimeView;
  runs: ExternalAssistantRun[];
  selectedId: string | null;
  onSelect: (id: string | null) => void;
  onShowMessage?: (messageId: string, runId: string) => void;
  messages: ChatkitMessage[];
  organizationId?: string;
  apiUrl?: string;
  mcpApps?: ChatKitOptions['mcpApps'];
  messagePresentation?: ChatKitOptions['messagePresentation'];
  client?: Client | null;
  threadId?: string | null;
  onRunUpdate?: (threadId: string, run: AgentRunInfo) => void;
  hasMore?: boolean;
  loadingMore?: boolean;
  onLoadMore: () => void;
}) {
  const { t } = useChatkitTranslation();
  const { runs, refresh } = useExternalAssistantRunSync({
    client,
    threadId,
    runs: sourceRuns,
    active,
    onRunUpdate,
  });
  const cancellation = useCancelExternalAssistant(client, threadId, refresh);
  const run = runs.find((item) => item.id === selectedId);
  const isExternal = run?.info.invocationKind === 'external_assistant';
  const isChild = !conversation && run?.info.invocationKind === 'sub_agent';
  const worker = isChild ? run.info.worker : undefined;
  const viewTitle = t(
    background
      ? 'workbench.externalAssistants.backgroundTasks'
      : !conversation &&
          (run
            ? isChild
            : runs.some((item) => item.info.invocationKind === 'sub_agent'))
        ? 'workbench.externalAssistants.runsTitle'
        : 'workbench.externalAssistants.title',
  );
  const assistant = useAssistantInfo(
    client,
    // Reading a delegated transcript does not grant access to the expert profile.
    isExternal && run.info.transcriptVersion === undefined
      ? run.info.xpertId
      : undefined,
  );
  const presentation = resolveMessagePresentation(
    messagePresentation,
    readAssistantMessagePresentation(assistant?.config),
  );
  const path = run && executionPath(run, runs);
  const parent = path?.ancestors.at(-1);
  const { scrollRef, contentRef, followRef, onScroll } = useExecutionScroll(
    threadId,
    conversation?.conversationId ?? selectedId,
    active,
  );
  const title =
    conversation?.title ??
    (run
      ? getAgentRunTitle(run.info, t('message.agentRun.defaultTitle'))
      : viewTitle);
  const detail = useAgentTranscript({
    client,
    threadId,
    run,
    runs,
    active: active && !conversation,
  });
  const transcript = React.useMemo(
    () =>
      detail.enabled
        ? detail.messages
        : run
          ? toExternalAssistantMessages(run)
          : [],
    [detail.enabled, detail.messages, run],
  );
  const conversationMessages = React.useMemo(
    () =>
      conversation?.messages.map((message) =>
        mapChatMessageToUiMessage({ ...message }),
      ) ?? [],
    [conversation],
  );
  React.useLayoutEffect(() => {
    if (!conversation?.messageId) return;
    scrollRef.current
      ?.querySelector<HTMLElement>(
        `[data-message-id="${CSS.escape(conversation.messageId)}"]`,
      )
      ?.scrollIntoView({ block: 'center' });
    followRef.current = false;
  }, [
    conversation?.executionId,
    conversation?.messageId,
    scrollRef,
    followRef,
  ]);
  return (
    <section className="flex h-full min-h-0 flex-col" aria-label={viewTitle}>
      <header
        className={cn(
          'shrink-0 border-b',
          isChild &&
            'px-[calc(0.75rem*var(--chat-density-scale,1))] py-[calc(0.375rem*var(--chat-density-scale,1))]',
        )}
      >
        <div
          className={cn(
            'flex items-center justify-between',
            isChild ? 'gap-[var(--density-gap)]' : 'min-h-10 gap-3 px-4 py-2',
          )}
        >
          <div className="flex min-w-0 items-center gap-[var(--density-gap)]">
            {selectedId && !conversation && (
              <button
                type="button"
                onClick={() => onSelect(parent?.id ?? null)}
                aria-label={t(
                  parent
                    ? 'workbench.externalAssistants.backParent'
                    : 'workbench.externalAssistants.back',
                )}
                className="shrink-0 rounded-chat-item p-[calc(0.375rem*var(--chat-density-scale,1))] text-muted-foreground hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring"
              >
                <ArrowLeft className="h-4 w-4" />
              </button>
            )}
            {conversation ? (
              <ChatkitAvatar
                label={title ?? ''}
                avatar={normalizeChatkitAvatar(conversation.avatar)}
                className="size-6"
              />
            ) : run ? (
              <ExternalAssistantAvatar info={run.info} />
            ) : (
              <Bot
                className="size-4 shrink-0 text-muted-foreground"
                aria-hidden="true"
              />
            )}
            <h2
              className="truncate text-sm font-medium"
              title={title ?? undefined}
            >
              {title}
            </h2>
          </div>
          {run?.info.model && (
            <span
              className="max-w-[40%] truncate text-xs text-muted-foreground"
              title={run.info.model}
            >
              {run.info.model}
            </span>
          )}
        </div>
        {run && path && !conversation && (
          <div
            className={
              isChild
                ? 'flex flex-wrap items-center gap-x-[var(--density-gap)] gap-y-[calc(0.25rem*var(--chat-density-scale,1))] text-xs text-muted-foreground'
                : 'border-t px-2 py-1 empty:hidden'
            }
          >
            <ExecutionPath
              run={run}
              path={path}
              onSelect={onSelect}
              onShowMessage={onShowMessage}
            />
            {worker && (
              <div
                className="flex flex-wrap items-center gap-x-[var(--density-gap)] gap-y-[calc(0.25rem*var(--chat-density-scale,1))]"
                role="status"
              >
                <span>
                  {t(`workbench.externalAssistants.worker.${worker.context}`)}
                </span>
                <span>
                  {t(
                    `workbench.externalAssistants.worker.${worker.returnMode}`,
                  )}
                </span>
                {worker.notification && (
                  <span className="font-medium text-foreground">
                    {t(
                      `workbench.externalAssistants.worker.${worker.notification}`,
                    )}
                  </span>
                )}
                {worker.incomplete && (
                  <span>
                    {t('workbench.externalAssistants.worker.incomplete')}
                  </span>
                )}
              </div>
            )}
            {isChild && (
              <div className="ml-auto flex">
                <AgentRunStatus info={run.info} />
              </div>
            )}
          </div>
        )}
      </header>
      <div
        ref={scrollRef}
        onScroll={onScroll}
        className={cn(
          'min-h-0 flex-1 overflow-y-auto overscroll-contain p-4',
          isChild && 'pt-[calc(0.75rem*var(--chat-density-scale,1))]',
        )}
      >
        {conversation ? (
          <div
            ref={contentRef}
            className="mx-auto max-w-3xl space-y-4"
            data-group-runtime-conversation={conversation.conversationId}
          >
            <p className="text-xs text-muted-foreground">
              {t('group.executionRecord')}
            </p>
            <MessageList
              messages={conversationMessages}
              assistantTitle={title ?? undefined}
              messagePresentation={presentation}
              isLoading={['running', 'pending'].includes(conversation.status)}
              isThreadRunning={['running', 'pending'].includes(
                conversation.status,
              )}
              organizationId={organizationId}
              apiUrl={apiUrl}
              mcpApps={mcpApps}
              enableQuotes={false}
              showActions={false}
            />
            {conversation.error && (
              <p
                role="alert"
                className="whitespace-pre-wrap break-words text-sm text-destructive"
              >
                {conversation.error}
              </p>
            )}
          </div>
        ) : run ? (
          <div
            ref={contentRef}
            className="mx-auto max-w-3xl space-y-4"
            data-external-assistant-execution={run.id}
            data-agent-kind={
              background ? 'background_task' : run.info.invocationKind
            }
          >
            {!isChild && (
              <div className="flex items-center justify-between gap-2">
                <AgentRunStatus info={run.info} />
                {run.info.backgroundTask?.verdict && (
                  <span className="text-xs text-muted-foreground">
                    {t(
                      'workbench.externalAssistants.verdict.' +
                        run.info.backgroundTask.verdict,
                    )}
                  </span>
                )}
                {isExternal &&
                  cancellation.available &&
                  isRunningRunStatus(run.info.status) && (
                    <ExternalAssistantCancelButton
                      name={title ?? ''}
                      onCancel={() => {
                        void cancellation.cancel(run.info);
                      }}
                      pending={cancellation.request(run.id)?.pending}
                      requested={Boolean(
                        cancellation.request(run.id) &&
                        !cancellation.request(run.id)?.error,
                      )}
                    />
                  )}
              </div>
            )}
            {cancellation.request(run.id)?.error && (
              <p role="alert" className="text-sm text-destructive">
                {cancellation.request(run.id)?.error}
              </p>
            )}
            {run.info.error != null && (
              <pre
                role="alert"
                className="whitespace-pre-wrap break-words text-sm text-destructive"
              >
                {typeof run.info.error === 'string'
                  ? run.info.error
                  : JSON.stringify(run.info.error)}
              </pre>
            )}
            {detail.loading && (
              <p role="status" className="text-sm text-muted-foreground">
                {t('history.loading')}
              </p>
            )}
            {detail.failed && (
              <p role="alert" className="text-sm text-destructive">
                {t('history.loadFailed')}
              </p>
            )}
            {detail.incomplete && !worker?.incomplete && (
              <p className="text-sm text-muted-foreground">
                {t('workbench.externalAssistants.worker.incomplete')}
              </p>
            )}
            {!detail.loading &&
              !detail.failed &&
              (isChild || !isRunningRunStatus(run.info.status)) &&
              !transcript.some(
                (message) =>
                  message.type === 'assistant' &&
                  (message.content?.length ||
                    message.reasoning?.length ||
                    message.agentRuns?.length),
              ) && (
                <p className="text-sm text-muted-foreground">
                  {t(
                    isChild
                      ? isRunningRunStatus(run.info.status)
                        ? 'workbench.externalAssistants.waitingSteps'
                        : 'workbench.externalAssistants.noSteps'
                      : 'workbench.externalAssistants.noMessages',
                  )}
                </p>
              )}
            <MessageList
              messages={transcript}
              lookupMessages={messages}
              assistantTitle={title ?? undefined}
              messagePresentation={presentation}
              assistantActor={{
                id: run.info.xpertId
                  ? `assistant:${run.info.xpertId}`
                  : 'unknown:external-assistant',
                kind: run.info.xpertId ? 'assistant' : 'unknown',
                name: title ?? undefined,
                avatar: resolveExternalAssistantAvatar(run.info),
              }}
              isLoading={isRunningRunStatus(run.info.status)}
              isThreadRunning={isRunningRunStatus(run.info.status)}
              organizationId={organizationId}
              apiUrl={apiUrl}
              mcpApps={mcpApps}
              enableQuotes={false}
            />
          </div>
        ) : selectedId ? (
          <p role="status" className="text-sm text-muted-foreground">
            {t('workbench.externalAssistants.unavailable')}
          </p>
        ) : (
          <div ref={contentRef} className="p-2">
            <ExternalAssistantRunList
              scrollRef={scrollRef}
              runs={runs}
              onOpen={onSelect}
              onCancel={
                cancellation.available
                  ? (item) => {
                      void cancellation.cancel(item.info);
                    }
                  : undefined
              }
              cancelRequest={(id) => cancellation.request(id)}
            />
            {hasMore && (
              <button
                type="button"
                disabled={loadingMore}
                onClick={onLoadMore}
                className="rounded-chat-item border px-3 py-2 text-sm hover:bg-muted disabled:opacity-50"
              >
                {t(
                  loadingMore
                    ? 'chat.loadingMoreMessages'
                    : 'chat.loadMoreMessages',
                )}
              </button>
            )}
          </div>
        )}
      </div>
    </section>
  );
}
