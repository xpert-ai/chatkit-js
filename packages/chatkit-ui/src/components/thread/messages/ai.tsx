import { ExternalAssistantRunRow } from './external-assistant-run-row';
import { isComponentContent } from './assistant-blocks';
import * as React from 'react';
import type { ChatKitOptions, ChatkitMessage } from '@xpert-ai/chatkit-types';
import { Loader2 } from '@xpert-ai/chatkit-primitives/components/ui/icons';
import { useChatkitTranslation } from '../../../i18n/useChatkitTranslation';
import {
  type AssistantStreamingStatus,
  getAssistantStreamingStatus,
  hasRenderableFileActivity,
  hasRenderableMessageContent,
  hasRenderableReasoning,
} from '../../../lib/message';
import {
  buildAssistantRenderTree,
  type AssistantMessageWithAgentRuns,
} from '../../../lib/agent-run-render-tree';
import {
  getBubbleCompletionStatus,
  getBubbleContentKind,
  type MessagePresentationMode,
} from '../../../lib/message-presentation';
import { cn } from '../../../lib/utils';
import { InlinePetStatus } from '../../pet/InlinePetStatus';
import { useWorkbench } from '../../../workbench/context';
import { MessageFileActivity } from '../../task-summary/FileActivity';
import { MessageResourceCards, messageResourceCards } from './resource-cards';
import { AssistantContent } from './assistant-content';
import { MessageBubble } from './message-bubble';
import { hasBubbleToolResult } from './bubble-tool-results';
import { getRequestUserInputResultCardData } from './request-user-input-result-card';
import { SubAgentReplySource } from './external-assistant-run-row';
import { ExternalAssistantRunGroup } from './external-assistant-run-group';
import { hideExternalAssistantContent } from '../../../workbench/external-assistant/external-assistant-runs';

export type AssistantMessageProps = {
  mode?: MessagePresentationMode;
  collapseProcess?: boolean;
  processPrefix?: React.ReactNode;
  message: ChatkitMessage & { type: 'assistant' };
  messages?: ChatkitMessage[];
  className?: string;
  isStreaming?: boolean;
  streamingStatus?: AssistantStreamingStatus | null;
  /** A parent transcript can render one shared activity row for the assistant. */
  showStreamingIndicator?: boolean;
  isThreadRunning?: boolean;
  isThreadPaused?: boolean;
  organizationId?: string;
  apiUrl?: string;
  pet?: ChatKitOptions['pet'] | null;
  mcpApps?: ChatKitOptions['mcpApps'];
};

export function AssistantStreamingIndicator({
  status,
  className,
}: {
  status: AssistantStreamingStatus;
  className?: string;
}) {
  const { t } = useChatkitTranslation();
  const labelMap: Record<AssistantStreamingStatus, string> = {
    loading: t('message.thinking'),
    thinking: t('message.thinking'),
    answering: t('message.answering'),
  };

  return (
    <div
      className={cn(
        'flex items-center gap-2 text-xs text-muted-foreground',
        className,
      )}
    >
      {status === 'loading' && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
      {status === 'thinking' && (
        <div className="flex items-end gap-1" aria-hidden="true">
          <span className="h-1.5 w-1.5 rounded-full bg-current animate-bounce [animation-delay:-0.3s]" />
          <span className="h-1.5 w-1.5 rounded-full bg-current animate-bounce [animation-delay:-0.15s]" />
          <span className="h-1.5 w-1.5 rounded-full bg-current animate-bounce" />
        </div>
      )}
      {status === 'answering' && (
        <div className="flex items-end gap-1" aria-hidden="true">
          <span className="h-2 w-0.5 rounded-full bg-current animate-pulse [animation-delay:-0.25s]" />
          <span className="h-3 w-0.5 rounded-full bg-current animate-pulse [animation-delay:-0.1s]" />
          <span className="h-2.5 w-0.5 rounded-full bg-current animate-pulse" />
        </div>
      )}
      <span>{labelMap[status]}</span>
    </div>
  );
}

export function AssistantMessage({
  mode = 'transcript',
  collapseProcess,
  processPrefix,
  message,
  messages,
  className,
  isStreaming = false,
  streamingStatus,
  showStreamingIndicator = true,
  isThreadRunning,
  isThreadPaused,
  organizationId,
  apiUrl,
  pet,
  mcpApps,
}: AssistantMessageProps) {
  const workbench = useWorkbench();
  const tasks =
    !message.historical && message.id
      ? workbench.backgroundTasks?.byMessage.get(message.id)
      : undefined;
  const indexedRunIds =
    (message.id
      ? workbench.externalAssistantMessageRunIds?.get(message.id)
      : undefined) ?? [];
  const anchorRunIds =
    (message.id
      ? workbench.externalAssistantAnchorRunIds?.get(message.id)
      : undefined) ?? [];
  const anchorExternalRunIds = anchorRunIds.filter((id) => {
    const run = workbench.externalAssistantRuns?.find((item) => item.id === id);
    return (
      run?.info.invocationKind === 'external_assistant' &&
      run.info.transcriptVersion === undefined
    );
  });
  const shouldSeparateRuns =
    indexedRunIds.length > 0 &&
    Boolean(
      workbench.externalAssistantsEnabled && workbench.openExternalAssistant,
    );
  const renderMessage = shouldSeparateRuns
    ? hideExternalAssistantContent(
        message as AssistantMessageWithAgentRuns,
        workbench.externalAssistantRuns ?? [],
        indexedRunIds,
      )
    : (message as AssistantMessageWithAgentRuns);
  const renderTree = buildAssistantRenderTree(renderMessage);
  const rootReasoning = renderTree.hasAgentRuns
    ? renderTree.rootReasoning
    : renderMessage.reasoning;
  const canOpenRuns =
    workbench.externalAssistantsEnabled &&
    !message.historical &&
    workbench.openExternalAssistant;
  const childIds = new Set(
    renderMessage.agentRuns
      ?.filter((run) => run.invocationKind === 'sub_agent' && !run.isRoot)
      .map((run) => run.id),
  );
  const deliveries =
    canOpenRuns && childIds.size && Array.isArray(renderMessage.content)
      ? {
          ...renderMessage,
          content: renderMessage.content.filter(
            (part) => !part.executionId || !childIds.has(part.executionId),
          ),
        }
      : renderMessage;
  const hasContent =
    hasRenderableMessageContent(renderMessage.content) ||
    renderTree.hasAgentRuns ||
    hasRenderableFileActivity(renderMessage) ||
    messageResourceCards(renderMessage).length > 0;
  const hasReasoning = hasRenderableReasoning(rootReasoning);
  const resolvedStreamingStatus =
    streamingStatus ?? getAssistantStreamingStatus(renderMessage, isStreaming);
  // An idle answer can report "thinking" without starting another reasoning phase.
  const isReasoning =
    isStreaming &&
    renderMessage.status !== 'answering' &&
    resolvedStreamingStatus === 'thinking';
  const lookupMessages = messages?.length ? messages : [message];
  const inlinePetState = resolvedStreamingStatus
    ? resolvedStreamingStatus === 'loading'
      ? ('running' as const)
      : ('review' as const)
    : null;
  const inlinePet = inlinePetState ? (
    <InlinePetStatus pet={pet} state={inlinePetState} />
  ) : null;

  const source =
    message.id && !message.historical
      ? workbench.continuationSources?.get(message.id)
      : undefined;
  const contentOptions = {
    replySource:
      source && canOpenRuns ? (
        <SubAgentReplySource info={source.info} onOpen={canOpenRuns} />
      ) : undefined,
    mode,
    collapseProcess,
    processPrefix: tasks?.length ? (
      <>
        {processPrefix}
        {tasks.map((task) => (
          <ExternalAssistantRunRow
            key={task.id}
            info={task.info}
            onOpen={(id) => workbench.backgroundTasks?.show(id)}
          />
        ))}
      </>
    ) : (
      processPrefix
    ),
    isStreaming,
    onOpenExternalAssistant: canOpenRuns || undefined,
    isReasoning,
    isThreadRunning,
    isThreadPaused,
    organizationId,
    apiUrl,
    mcpApps,
  };
  const answerNode = (
    <AssistantContent
      message={renderMessage}
      lookupMessages={lookupMessages}
      options={contentOptions}
    />
  );

  const { t } = useChatkitTranslation();
  const bubbles = mode === 'bubbles';
  const hasBubbleContent =
    renderTree.units.some((unit) => {
      if (unit.type === 'agent') return true;
      const item = unit.entry.item;
      const kind = getBubbleContentKind(item);
      return (
        ['text', 'rich', 'media'].includes(kind) ||
        (typeof item !== 'string' &&
          isComponentContent(item) &&
          (hasBubbleToolResult(item) ||
            Boolean(getRequestUserInputResultCardData(item, lookupMessages))))
      );
    }) ||
    hasRenderableFileActivity(renderMessage) ||
    messageResourceCards(renderMessage).length > 0;
  const completion = getBubbleCompletionStatus(renderMessage.status);
  const showCompletion =
    bubbles &&
    !resolvedStreamingStatus &&
    (completion === 'failed' ||
      completion === 'paused' ||
      completion === 'interrupted' ||
      (!hasBubbleContent && completion));
  const hasRunGroup =
    anchorExternalRunIds.length > 0 && Boolean(workbench.openExternalAssistant);

  if (
    !hasContent &&
    !hasReasoning &&
    !hasRunGroup &&
    !resolvedStreamingStatus &&
    !showCompletion
  )
    return null;

  // Streaming class for smooth animation effect
  const streamingClass = isStreaming ? 'streaming-active' : '';

  return (
    <div className={cn('space-y-3', streamingClass, className)}>
      {answerNode}
      {anchorExternalRunIds.length > 0 &&
      workbench.externalAssistantsEnabled &&
      workbench.openExternalAssistant ? (
        <ExternalAssistantRunGroup
          runs={(workbench.externalAssistantRuns ?? []).filter((run) =>
            anchorExternalRunIds.includes(run.id),
          )}
          onOpen={workbench.openExternalAssistant}
        />
      ) : null}
      {!isStreaming && hasRenderableFileActivity(deliveries) && (
        <MessageFileActivity message={deliveries} />
      )}
      <MessageResourceCards
        message={deliveries}
        mode={mode}
        isStreaming={isStreaming}
      />
      {showCompletion && (
        <MessageBubble mode={mode} kind="status" role="status">
          {t(`message.bubbles.${completion}`)}
        </MessageBubble>
      )}
      {showStreamingIndicator && resolvedStreamingStatus ? (
        <MessageBubble
          mode={mode}
          kind="status"
          className="flex items-center gap-2"
        >
          {inlinePet}
          <AssistantStreamingIndicator status={resolvedStreamingStatus} />
        </MessageBubble>
      ) : null}
    </div>
  );
}
