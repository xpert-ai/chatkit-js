import type { ChatKitOptions } from '@xpert-ai/chatkit-types';
import type * as React from 'react';
import type { useStreamContext } from '../../../providers/Stream';
import { ThreadHistoryStatus } from '../../history/ThreadHistoryStatus';
import { StartScreen } from '../../thread/StartScreen';
import type { useChatSubmission } from '../composer/useChatSubmission';
import type { useChatHost } from '../host/useChatHost';
import type { useChatPetSettings } from '../pet/useChatPetSettings';
import type { useRuntimeCapabilitiesState } from '../runtime-capabilities';
import type { useChatAssistant } from '../session/useChatAssistant';
import type { useChatBranchState } from '../session/useChatBranchState';
import type { useChatConversationActions } from '../session/useChatConversationActions';
import type { useChatEnvironment } from '../session/useChatEnvironment';
import type { useChatRunControl } from '../session/useChatRunControl';
import type { useChatStreamingFeedback } from './useChatStreamingFeedback';
import type { useChatViewport } from './useChatViewport';

type AssistantTranscriptProps = Pick<
  ReturnType<typeof useChatEnvironment>,
  | 'historyError'
  | 't'
  | 'showMissingConfig'
  | 'missingConfigDetailMessage'
  | 'stream'
  | 'startScreen'
> &
  Pick<
    ReturnType<typeof useChatConversationActions>,
    | 'canRetry'
    | 'conversationBranch'
    | 'loadThreadHistory'
    | 'saveEditedMessage'
  > &
  Pick<
    ReturnType<typeof useChatViewport>,
    | 'canLoadMoreMessages'
    | 'isLoadingMoreMessages'
    | 'handleLoadMoreMessages'
    | 'disableAutoFollow'
    | 'setMessageNavigationAnchor'
  > &
  Pick<ReturnType<typeof useChatHost>, 'inlineApproval'> &
  Pick<
    ReturnType<typeof useChatAssistant>,
    | 'assistantTitle'
    | 'assistantDisplayTitle'
    | 'assistantDescription'
    | 'assistantAvatar'
  > &
  Pick<ReturnType<typeof useChatRunControl>, 'isRunActive' | 'isPauseActive'> &
  Pick<
    ReturnType<typeof useChatStreamingFeedback>,
    'lastStreamOutputAtRef' | 'streamingNow' | 'showLoadingDots'
  > &
  Pick<ReturnType<typeof useChatPetSettings>, 'effectivePet'> &
  Pick<
    ReturnType<typeof useRuntimeCapabilitiesState>,
    'runtimeCapabilityOptions'
  > &
  Pick<
    ReturnType<typeof useChatBranchState>,
    | 'isChangingBranch'
    | 'branchState'
    | 'editingMessageId'
    | 'editRequestRef'
    | 'setEditingMessageId'
  > &
  Pick<ReturnType<typeof useChatSubmission>, 'handleRetry'> & {
    isInitialComposer: boolean;
    chatColumnStyle: React.CSSProperties | undefined;
    errorMessage: string | undefined;
    messages: ReturnType<typeof useStreamContext>['messages'];
    floatingStart?: { hasDraft: boolean };
    selectStarterPrompt: (prompt: string) => void;
    isPromptEditDisabled: boolean;
    options: ChatKitOptions | null | undefined;
    messagePresentation?: ChatKitOptions['messagePresentation'];
    currentThreadIsRunning: boolean;
    surface?: 'main' | 'side';
    characterPresentation?: boolean;
    avatarMotionId?: string;
  };

import type { ChatTranscriptProps } from './ChatTranscript';
export function getAssistantTranscriptProps({
  isInitialComposer,
  chatColumnStyle,
  errorMessage,
  historyError,
  canRetry,
  conversationBranch,
  t,
  showMissingConfig,
  missingConfigDetailMessage,
  stream,
  messages,
  loadThreadHistory,
  canLoadMoreMessages,
  startScreen,
  floatingStart,
  selectStarterPrompt,
  isPromptEditDisabled,
  inlineApproval,
  options,
  messagePresentation,
  assistantTitle,
  assistantDisplayTitle,
  assistantDescription,
  assistantAvatar,
  characterPresentation = false,
  avatarMotionId,
  isRunActive,
  currentThreadIsRunning,
  isPauseActive,
  lastStreamOutputAtRef,
  streamingNow,
  showLoadingDots,
  effectivePet,
  runtimeCapabilityOptions,
  isLoadingMoreMessages,
  handleLoadMoreMessages,
  isChangingBranch,
  disableAutoFollow,
  branchState,
  handleRetry,
  editingMessageId,
  editRequestRef,
  setEditingMessageId,
  saveEditedMessage,
  setMessageNavigationAnchor,
  surface = 'main',
}: AssistantTranscriptProps): ChatTranscriptProps {
  const needsUserInput = Boolean(
    stream.pendingHITLRequest || stream.pendingRequestUserInput,
  );

  return {
    isInitialComposer,
    chatColumnStyle,
    before: (
      <>
        {errorMessage && (
          <div
            role="alert"
            className="mb-4 rounded-chat-panel border border-destructive/30 bg-destructive/10 px-3 py-2 text-sm text-destructive"
          >
            {errorMessage}
          </div>
        )}
        {historyError && (
          <div className="mb-4 rounded-chat-panel border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-900">
            {historyError}
          </div>
        )}
        {conversationBranch.error && (
          <div
            role="alert"
            className="mb-4 rounded-chat-panel border border-destructive/30 bg-destructive/10 px-3 py-2 text-sm text-destructive"
          >
            {t('messageActions.branchFailed')}
            <p className="mt-1 text-xs">
              {/^(?:failed to fetch|network\s*(?:request\s*)?(?:failed|error)|load failed)$/i.test(
                conversationBranch.error,
              )
                ? t('messageActions.branchNetworkError')
                : conversationBranch.error}
            </p>
          </div>
        )}
        {showMissingConfig && (
          <div className="mb-4 rounded-chat-panel border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-900">
            {missingConfigDetailMessage}
          </div>
        )}
        <ThreadHistoryStatus
          state={stream.historyLoad}
          isEmpty={
            surface !== 'side' &&
            Boolean(stream.threadId) &&
            messages.length === 0 &&
            !stream.isLoading
          }
          onRetry={() => {
            if (stream.threadId) void loadThreadHistory(stream.threadId);
          }}
        />
      </>
    ),
    empty: isInitialComposer ? (
      <StartScreen
        floating={floatingStart}
        startScreen={startScreen}
        assistantTitle={assistantDisplayTitle}
        assistantDescription={assistantDescription}
        assistantAvatar={assistantAvatar}
        avatarMotionId={avatarMotionId}
        showAvatar={
          surface === 'main' &&
          !characterPresentation &&
          options?.header?.enabled !== false &&
          options?.header?.character?.enabled !== false
        }
        onSelect={selectStarterPrompt}
        disabled={isPromptEditDisabled}
        className="px-4 py-5"
      />
    ) : undefined,
    messageList: {
      approval: inlineApproval.card,
      approvalToolCallId: stream.pendingHITLRequest?.request.toolCallId,
      messagePresentation: messagePresentation ?? options?.messagePresentation,
      assistantActor: {
        id: `assistant:${stream.assistantId ?? 'current'}`,
        kind: 'assistant',
        name: assistantTitle,
        avatar: assistantAvatar,
      },
      messages: messages,
      assistantTitle: assistantTitle,
      isLoading: isRunActive && !isPauseActive && !stream.isThreadInterrupted,
      isThreadRunning:
        stream.connectionState &&
        stream.connectionState !== 'connected' &&
        !stream.isThreadInterrupted
          ? currentThreadIsRunning || undefined
          : currentThreadIsRunning && !stream.isThreadInterrupted,
      isThreadPaused: isPauseActive || needsUserInput,
      lastStreamOutputAt: lastStreamOutputAtRef.current,
      streamingNow: streamingNow,
      showLoadingDots:
        showLoadingDots &&
        (!stream.connectionState || stream.connectionState === 'connected') &&
        !stream.isDisplayPaused &&
        !stream.isThreadInterrupted &&
        !needsUserInput,
      organizationId: stream.organizationId,
      apiUrl: stream.apiUrl,
      pet: effectivePet,
      mcpApps: options?.mcpApps,
      runtimeCapabilityOptions: runtimeCapabilityOptions,
      canLoadMoreMessages: canLoadMoreMessages,
      isLoadingMoreMessages: isLoadingMoreMessages,
      onLoadMore: handleLoadMoreMessages,
      onBranch:
        options?.threadItemActions?.branch !== false &&
        stream.conversationId &&
        typeof stream.client?.conversations?.branch === 'function' &&
        !isChangingBranch &&
        (!stream.connectionState || stream.connectionState === 'connected')
          ? (messageId) => {
              void conversationBranch.branch(messageId);
            }
          : undefined,
      onMessageActionTooltipOpen: disableAutoFollow,
      branchingMessageId: conversationBranch.pendingMessageId,
      retryDisabled: !canRetry,
      onRetry:
        branchState.current?.status !== 'paused' &&
        branchState.current?.status !== 'pausing' &&
        !stream.isLoading
          ? handleRetry
          : undefined,
      editing: {
        messageId: editingMessageId,
        enabled:
          Boolean(branchState.current) &&
          !isChangingBranch &&
          (!stream.connectionState || stream.connectionState === 'connected'),
        onStart: (messageId) => {
          editRequestRef.current = null;
          setEditingMessageId(messageId);
        },
        onCancel: () => setEditingMessageId(null),
        onSave: saveEditedMessage,
      },
      onMessageAnchor: setMessageNavigationAnchor,
    },
    after: (
      <>
        {needsUserInput && !stream.isDisplayPaused && (
          <p role="status" className="mt-3 text-sm text-muted-foreground">
            {t('thread.waitingForInput')}
          </p>
        )}
      </>
    ),
  };
}
