import { FloatingShortcuts } from '../../workbench/floating-chat/FloatingShortcuts';
import { FloatingFiles } from '../../workbench/floating-chat/FloatingFiles';
import { ConnectionStatus } from '../thread/ConnectionStatus';
import { getAssistantModelSelectionError } from '../../lib/assistant-model-error';
import { UnconfirmedRunError } from '../../providers/stream/transport/errors';
import { friendlyChatError } from './chat-error';
import { useResourceCommands } from './useResourceCommands';
import {
  insertResourceCommand,
  getResourceSkills,
  resourceSkillIsSelected,
} from '../../lib/resource-commands';
import {
  mergeCompletedCalls,
  useRealtimeVoice,
} from './voice/useRealtimeVoice';
import { AssistantComputers } from './header/AssistantComputers';
import { ArrowDown } from '@xpert-ai/chatkit-primitives/components/ui/icons';
import * as React from 'react';
import type { RuntimeResourceCommand } from '@xpert-ai/xpert-sdk';
import { getComposerThreadReferences } from '../../lib/composer-parts';
import { sortVisiblePendingFollowUps } from '../../lib/follow-ups';
import { cn } from '../../lib/utils';
import { useRuntimeCapabilitiesState } from './runtime-capabilities';
import { type ChatProps } from './types';
import { useConversationSummaryEvent } from './useConversationSummaryEvent';
import { usePetAutoState } from './usePetAutoState';
import { useRuntimeResources } from './useRuntimeResources';
import { ComposerCommandShortcuts } from './composer/ComposerCommandShortcuts';
import { SlashPalette } from '../composer/SlashPalette';
import { StarterPromptSuggestions } from '../composer/StarterPromptSuggestions';
import { ThreadMentionPalette } from '../composer/ThreadMentionPalette';
import { PetBridge } from '../pet/PetBridge';
import { SettingsSheet } from '../settings/SettingsSheet';
import { TaskSummaryPanel } from '../task-summary/TaskSummary';
import { MessageNavigator } from '../thread/MessageNavigator';
import { Button } from '../ui/button';

import { getAssistantComposerProps } from './composer/getAssistantComposerProps';
import { ChatPendingActions } from './composer/ChatPendingActions';
import { useChatCapabilities } from './composer/useChatCapabilities';
import { useChatCommands } from './composer/useChatCommands';
import { useChatDraft } from './composer/useChatDraft';
import { useChatInput } from './composer/useChatInput';
import { useChatSubmission } from './composer/useChatSubmission';
import { ChatComposerAttachments } from './files/ChatComposerAttachments';
import { useChatFiles } from './files/useChatFiles';
import { ChatGoalStatus } from './goal/ChatGoalStatus';
import { useChatGoal } from './goal/useChatGoal';
import { getAssistantHeaderProps } from './header/getAssistantHeaderProps';
import { useChatHistory } from './history/useChatHistory';
import { useConversationTitle } from './history/useConversationTitle';
import { useChatHost } from './host/useChatHost';
import { ChatQuoteActions } from './messages/ChatQuoteActions';
import { getAssistantTranscriptProps } from './messages/getAssistantTranscriptProps';
import { useChatQuotes } from './messages/useChatQuotes';
import { useChatStreamingFeedback } from './messages/useChatStreamingFeedback';
import { useChatViewport } from './messages/useChatViewport';
import { useChatModels } from './models/useChatModels';
import { useChatModelState } from './models/useChatModelState';
import { useChatPetSettings } from './pet/useChatPetSettings';
import { useChatAssistant } from './session/useChatAssistant';
import { useChatBranchState } from './session/useChatBranchState';
import { useChatConversationActions } from './session/useChatConversationActions';
import { useChatEnvironment } from './session/useChatEnvironment';
import { useChatRunControl } from './session/useChatRunControl';
import { useChatTaskSummary } from './summary/useChatTaskSummary';
import { resolveMessagePresentation } from '../../lib/message-presentation';
import { CHATKIT_ASSISTANT_CUSTOMIZE_EFFECT } from '@xpert-ai/chatkit-types';
import {
  AssistantPresence,
  AssistantSummaryDialog,
  type AssistantPresenceProps,
} from './header/AssistantPresence';
import type { ChatViewModel } from './ChatViewModel';
import { useWorkbench } from '../../workbench/context';
import { useWorkbenchChat } from '../../workbench/floating-chat/context';
import { useCompletedTurn } from '../../workbench/floating-chat/useCompletedTurn';
import {
  getRunStartedAt,
  useRunningPlaceholder,
} from './session/useRunningPlaceholder';
export function useAssistantConversation({
  className,
  options,
  title,
  placeholder,
  clientSecret = '',
  isClientSecretInitializing = false,
  surface = 'main',
  inheritedMessagesEndId,
  referenceRequest,
  activeProjectId: configuredProjectId,
  projectSelection,
  projectsEnabled = false,
  connectorsEnabled = false,
  onProjectChange,
  onProjectCreate,
  onProjectTypeCreate,
  onConnectorsChange,
}: ChatProps): ChatViewModel {
  const workbench = useWorkbench();
  const session = useChatEnvironment({
    options,
    configuredProjectId,
    clientSecret,
    isClientSecretInitializing,
  });

  const branch = useChatBranchState({ ...session });
  const runControl = useChatRunControl({ ...branch, ...session });
  const assistant = useChatAssistant({ ...session, title, placeholder });
  const messagePresentation = resolveMessagePresentation(
    options?.messagePresentation,
    assistant.assistantMessagePresentation,
  );
  const characterPresentation =
    surface === 'main' &&
    (messagePresentation.mode === 'bubbles' || !!options?.realtimeVoice) &&
    options?.header?.enabled !== false &&
    options?.header?.character?.enabled !== false;
  const voice = useRealtimeVoice({
    options: surface === 'main' ? options?.realtimeVoice : undefined,
    assistantId: session.stream.assistantId,
    threadId: session.stream.threadId,
    avatar: assistant.assistantAvatar,
  });
  const feedback = useChatStreamingFeedback({ ...session, surface });
  const runtime = useRuntimeCapabilitiesState({
    client: session.stream.client,
    assistantId: session.stream.assistantId,
    projectId: session.activeProjectId,
    threadId: session.stream.threadId,
    scopeReady:
      !session.stream.threadId ||
      (!session.isHistoryUnavailable &&
        session.stream.projectScopeResolved !== false),
    disabled:
      session.missingConfig ||
      !session.stream.client ||
      !session.stream.assistantId,
  });

  const historyState = useChatHistory({ ...session, surface });
  const conversationTitle = useConversationTitle(
    session.stream,
    historyState.currentThread?.title,
    surface,
  );
  const draft = useChatDraft({
    ...runtime,
    draftContext: {
      apiUrl: session.stream.apiUrl,
      assistantId: session.stream.assistantId,
      organizationId: session.stream.organizationId,
      threadId: session.stream.threadId,
    },
  });
  React.useImperativeHandle(
    surface === 'main' ? workbench.bindComposerDraft : null,
    () => draft.bindDraftThread,
    [draft.bindDraftThread],
  );
  const goal = useChatGoal({
    ...session,
    ...feedback,
    ...runtime,
    ...historyState,
    ...draft,
    surface,
    options,
  });

  const modelState = useChatModelState({ ...session });
  const [planModeEnabled, setPlanModeEnabled] = React.useState(false);
  const pet = useChatPetSettings({ options });
  const headerMoreButtonRef = React.useRef<HTMLButtonElement>(null);
  const restoreHeaderFocus = React.useCallback((event: Event) => {
    if (headerMoreButtonRef.current) {
      event.preventDefault();
      headerMoreButtonRef.current.focus();
    }
  }, []);

  const [hasSelectableProjects, setHasSelectableProjects] =
    React.useState(false);

  const files = useChatFiles({ ...draft, ...session, referenceRequest });
  const viewportRef = React.useRef<HTMLDivElement>(null);
  const allMessages = React.useMemo(
    () =>
      mergeCompletedCalls(
        session.stream.messages ?? [],
        options?.realtimeVoice?.completed,
        session.stream.threadId,
      ),
    [
      session.stream.messages,
      options?.realtimeVoice?.completed,
      session.stream.threadId,
    ],
  );

  // History loads the newest lineage pages first. Once the fork boundary
  // is loaded, hide its prefix and stop paging into the inherited main conversation.
  const inheritedMessageCount =
    surface === 'side' && inheritedMessagesEndId
      ? allMessages.findIndex(
          (message) => message.id === inheritedMessagesEndId,
        ) + 1
      : 0;
  const messages = React.useMemo(
    () =>
      inheritedMessageCount
        ? allMessages.slice(inheritedMessageCount)
        : allMessages,
    [allMessages, inheritedMessageCount],
  );

  const quotes = useChatQuotes({
    ...session,
    ...files,
    ...draft,
    surface,
    viewportRef,
    messages,
  });

  const viewport = useChatViewport({
    historyBoundaryReached: inheritedMessageCount > 0,
    messagePresentation,
    ...session,
    ...assistant,
    ...quotes,
    messages,
    viewportRef,
  });

  const chatColumnRef = React.useRef<HTMLDivElement>(null);
  const capabilities = useChatCapabilities({
    ...runtime,
    ...draft,
    ...session,
  });

  const host = useChatHost({
    canRespond: runControl.canRespond,
    ...draft,
    ...files,
    ...session,
    ...modelState,
    ...capabilities,
    ...runtime,
    ...pet,
    surface,
    options,
  });

  const hasPendingRequestUserInput = Boolean(
    session.stream.pendingRequestUserInput,
  );

  const hasPendingHITLRequest = Boolean(session.stream.pendingHITLRequest);
  const hasPendingInteractiveRequest =
    hasPendingRequestUserInput || hasPendingHITLRequest;

  const isPromptEditDisabled =
    hasPendingInteractiveRequest ||
    session.missingConfig ||
    session.isHistoryLoading;

  function selectStarterPrompt(prompt: string) {
    if (isPromptEditDisabled) return;
    runtime.setRuntimeCapabilityPalette(null);
    draft.setThreadMention(null);
    capabilities.promptWorkflow.selectStarter(prompt);
  }

  const conversation = useChatConversationActions({
    ...draft,
    ...files,
    ...runtime,
    ...session,
    ...branch,
    ...historyState,
    onConnectorsChange,
    onProjectChange,
    configuredProjectId,
    options,
  });

  const resourcesEnabled =
    options?.composer?.resources?.enabled === true &&
    Boolean(session.xpertPlatformClient && session.stream.assistantId);

  const runtimeResources = useRuntimeResources({
    client: session.xpertPlatformClient,
    enabled: resourcesEnabled,
    isReady:
      session.stream.isReady && session.stream.runtimeScopeReady !== false,
    conversation: session.stream.conversation,
    assistantId: session.stream.assistantId,
    projectId: session.activeProjectId,
    conversationId: session.stream.conversationId,
    threadId: session.stream.threadId,
  });

  const resourceCommands = useResourceCommands({
    client: session.xpertPlatformClient,
    assistantId: session.stream.assistantId,
    projectId: session.activeProjectId,
    selection: runtimeResources.selection,
    enabled:
      resourcesEnabled && runtimeResources.ready && !runtimeResources.busy,
  });

  // Removing a selected plugin removes its skill chip, preserving the user's editable text.
  React.useEffect(() => {
    if (!runtimeResources.ready || runtimeResources.busy) return;
    const parts = draft.composerPartsRef.current;
    const next = parts.filter(
      (part) =>
        part.type !== 'capability' ||
        part.capability.type !== 'skill' ||
        !part.capability.capability.resource ||
        resourceSkillIsSelected(
          part.capability.capability.resource,
          runtimeResources.selection,
        ),
    );
    if (next.length !== parts.length)
      draft.commitComposerParts(next, { resetDom: true });
  }, [
    runtimeResources.ready,
    runtimeResources.busy,
    runtimeResources.selection,
    draft.composerPartsRef,
    draft.commitComposerParts,
  ]);

  const models = useChatModels({ ...modelState, ...session, ...host });
  const hasUploadingFiles = files.attachmentState.hasUploadingFiles;
  const connectionUnavailable = Boolean(
    session.stream.connectionState &&
    session.stream.connectionState !== 'connected',
  );
  const isSubmissionBlocked =
    !runControl.canSubmit ||
    connectionUnavailable ||
    models.requiresModelSelection ||
    Boolean(conversation.conversationBranch.pendingMessageId) ||
    (resourcesEnabled && (runtimeResources.busy || !runtimeResources.ready)) ||
    branch.isChangingBranch ||
    runControl.isResumingRun ||
    runControl.isRunPausing ||
    hasPendingInteractiveRequest ||
    session.missingConfig ||
    session.stream.runtimeScopeReady === false ||
    session.isHistoryUnavailable ||
    hasUploadingFiles ||
    files.isUploadingReferenceImages;

  const submission = useChatSubmission({
    mainComposer: surface === 'main',
    ...draft,
    ...files,
    ...session,
    ...runControl,
    ...runtime,
    ...capabilities,
    ...viewport,
    isSubmissionBlocked,
    planModeEnabled,
    resourcesEnabled,
    runtimeResources,
    options,
    messages: allMessages,
  });

  const pendingFollowUps = React.useMemo(
    () => sortVisiblePendingFollowUps(session.stream.pendingFollowUps ?? []),
    [session.stream.pendingFollowUps],
  );

  const selectResourceCommand = (
    item: RuntimeResourceCommand,
    subcommand?: string,
    range?: { start: number; end: number },
  ) => {
    const parts = insertResourceCommand(
      draft.composerPartsRef.current,
      item,
      subcommand,
      range,
    );
    draft.commitComposerParts(parts, { resetDom: true });
    runtime.setRuntimeCapabilityPalette(null);
    capabilities.promptWorkflow.clear();
    draft.focusComposerAt();
  };

  const commands = useChatCommands({
    ...session,
    ...runtime,
    ...draft,
    ...host,
    ...goal,
    ...pet,
    ...capabilities,
    ...submission,
    ...files,
    setPlanModeEnabled,
    pendingFollowUps,
    resourceCommands: resourceCommands.commands,
    onSelectResourceCommand: selectResourceCommand,
  });

  const floatingChat = useWorkbenchChat();
  const floating = surface === 'main' && floatingChat?.floating;
  const composerRunId = session.stream.isLoading
    ? session.stream.activeRunId
    : (runControl.controlView?.runId ??
      runControl.currentRunControl?.executionId ??
      session.stream.activeRunId);
  const inputPlaceholder = useRunningPlaceholder({
    scope: session.stream.threadId,
    runId: composerRunId,
    startedAt: getRunStartedAt(session.stream.messages, composerRunId),
    running:
      runControl.isRunActive &&
      !runControl.isRunPaused &&
      !session.stream.isThreadInterrupted &&
      !hasPendingInteractiveRequest,
    enabled: surface === 'main' && Boolean(floatingChat?.floating),
    placeholder:
      draft.selectedTool?.placeholderOverride ??
      session.composer?.placeholder ??
      assistant.resolvedPlaceholder,
  });

  const isInitialComposer =
    !session.stream.threadId &&
    messages.length === 0 &&
    !viewport.canLoadMoreMessages &&
    !session.stream.isLoading;
  const characterPresentationVisible =
    characterPresentation && !isInitialComposer;

  const hasPendingFollowUps = pendingFollowUps.length > 0;
  const hasConversationId = Boolean(
    session.stream.threadId || session.stream.conversationId,
  );
  const isProjectSelectionLocked = hasConversationId
    ? !onProjectChange
    : messages.length > 0 || viewport.canLoadMoreMessages;

  const isProjectScopeLocked =
    Boolean(session.activeProjectId) &&
    (isProjectSelectionLocked || options?.composer?.projects?.locked === true);

  const isFileSelectorVisible = Boolean(
    session.xpertPlatformClient &&
    (session.activeProjectId || session.stream.assistantId),
  );

  const isProjectSelectorVisible =
    projectsEnabled &&
    (isProjectScopeLocked ||
      (!isProjectSelectionLocked && hasSelectableProjects));

  const hasPendingTodos = Boolean(session.stream.todos?.items.length);
  const layoutMaxWidth = options?.layout?.maxWidth;
  const summary = useChatTaskSummary({
    surface,
    characterPresentation: characterPresentationVisible,
    ...session,
    ...runtime,
    ...goal,
    ...viewport,
    ...quotes,
    ...host,
    ...draft,
    options,
    pendingFollowUps,
    messages,
    viewportRef,
    chatColumnRef,
    layoutMaxWidth,
  });

  const hasComposerInput = Boolean(
    draft.trimmedDraft ||
    getResourceSkills(draft.composerParts).length > 0 ||
    files.hasReferences ||
    files.attachmentState.uploadedFiles.length,
  );

  const hasDraft =
    hasComposerInput ||
    draft.composerParts.length > 0 ||
    files.attachmentState.hasUploadingFiles ||
    files.attachmentState.hasParsingFiles ||
    capabilities.composerCapabilities.inline.length > 0 ||
    capabilities.composerCapabilities.subAgents.length > 0 ||
    !!draft.selectedTool;
  const shortcuts = {
    workflow: capabilities.promptWorkflow,
    resources: resourceCommands.commands,
    onResource: selectResourceCommand,
    onWorkflow: () => runtime.setRuntimeCapabilityPalette(null),
    disabled: isSubmissionBlocked,
  };
  const isSendDisabled = !hasComposerInput || isSubmissionBlocked;
  const canUploadAttachments =
    session.composer?.attachments?.enabled === true && !isPromptEditDisabled;

  const input = useChatInput({
    ...draft,
    ...runtime,
    ...capabilities,
    ...commands,
    ...session,
    ...goal,
    ...submission,
    ...files,
    isSendDisabled,
    canUploadAttachments,
  });

  const streamErrorMessage = connectionUnavailable
    ? undefined
    : getAssistantModelSelectionError(session.stream.error) ||
        models.requiresModelSelection
      ? session.t('chat.modelPicker.selectionRejected')
      : session.stream.error instanceof UnconfirmedRunError
        ? session.t('chat.submissionUnconfirmed')
        : friendlyChatError(session.stream.error);

  const recoveredTurn =
    !streamErrorMessage &&
    historyState.currentThread?.status === 'error' &&
    runControl.controlView?.threadId === session.stream.threadId &&
    runControl.controlView?.state === 'stopped' &&
    runControl.controlView.actions.canSend &&
    !session.stream.isLoading;
  const threadErrorMessage = React.useMemo(() => {
    if (recoveredTurn) return undefined;
    if (streamErrorMessage?.trim()) return streamErrorMessage.trim();
    if (historyState.currentThread?.status !== 'error') return undefined;
    const message = historyState.currentThread.error?.trim();
    return message || session.t('thread.errorToast');
  }, [
    historyState.currentThread,
    recoveredTurn,
    streamErrorMessage,
    session.t,
  ]);

  const errorMessage = threadErrorMessage ? undefined : streamErrorMessage;
  const currentThreadIsRunning =
    session.stream.isLoading ||
    historyState.currentThread?.status === 'busy' ||
    String(historyState.currentThread?.status ?? '').toLowerCase() ===
      'running';

  const petAutoState = usePetAutoState({
    currentThreadStatus: historyState.currentThread?.status,
    currentThreadIsRunning,
    isClientSecretInitializing,
    isHistoryLoading: session.isHistoryLoading,
    isStreamLoading: session.stream.isLoading,
    isStreamReady: session.stream.isReady,
    lastStreamOutputAt: feedback.lastStreamOutputAtRef.current,
    messages,
    now: feedback.streamingNow,
    threadErrorMessage,
  });

  useConversationSummaryEvent({
    parentMessenger: host.parentMessenger,
    threadId: session.stream.threadId,
    currentThread: historyState.currentThread,
    currentThreadIsRunning: session.stream.isLoading,
    threadErrorMessage,
    messages,
    historyMessageLoadVersion: session.stream.historyMessageLoadVersion ?? 0,
    fallbackTitle: session.t('history.threadFallback'),
  });

  const chatColumnStyle = React.useMemo<React.CSSProperties | undefined>(() => {
    if (
      layoutMaxWidth === undefined ||
      layoutMaxWidth === null ||
      layoutMaxWidth === ''
    ) {
      return undefined;
    }

    return { maxWidth: layoutMaxWidth };
  }, [layoutMaxWidth]);
  const waitingForInput = !!(
    session.stream.pendingHITLRequest || session.stream.pendingRequestUserInput
  );
  const presenceMotionId = React.useId();
  const presence: AssistantPresenceProps = {
    motionId: presenceMotionId,
    avatar: assistant.assistantAvatar,
    name: assistant.assistantTitle,
    state: waitingForInput ? 'waiting' : petAutoState,
    waitingForInput,
    activity: summary.taskSummaryProps.summary.running[0]?.title,
    reducedMotion: options?.header?.character?.reducedMotion,
    open: summary.taskSummaryOpen,
    onOpenChange: summary.handleTaskSummaryOpenChange,
    onCustomize:
      options?.header?.character?.customizable && session.stream.assistantId
        ? () => {
            host.parentMessenger.sendEvent('public_event', [
              'effect',
              {
                name: CHATKIT_ASSISTANT_CUSTOMIZE_EFFECT,
                data: { assistantId: session.stream.assistantId },
              },
            ]);
          }
        : undefined,
  };
  const compactComposer = !viewport.isAtBottom && messages.length > 0;
  const completion = useCompletedTurn({
    threadId: session.stream.threadId,
    runId: composerRunId,
    running: runControl.isRunActive,
    blocked:
      Boolean(threadErrorMessage) ||
      connectionUnavailable ||
      session.isHistoryLoading ||
      hasPendingInteractiveRequest ||
      !!session.stream.isThreadInterrupted ||
      runControl.isPauseActive ||
      runControl.isStoppingRun,
    controlState:
      runControl.controlView?.runId === composerRunId
        ? runControl.controlView?.state
        : undefined,
    messages: session.stream.messages,
  });
  return {
    workbench:
      surface === 'main'
        ? {
            title: conversationTitle,
            running: runControl.isRunActive,
            completion,
            error: Boolean(threadErrorMessage),
            attentionKey:
              [
                session.stream.pendingHITLRequest?.id,
                session.stream.pendingRequestUserInput?.id,
              ]
                .filter(Boolean)
                .join(':') || undefined,
          }
        : undefined,
    layout: {
      viewportRef: viewportRef,
      taskSummaryDocked: summary.taskSummaryDocked,
      enabled: canUploadAttachments,
      dropTitle: session.t('chat.dropFilesTitle'),
      dropHint: session.t('chat.dropFilesHint'),
      activeClassName: 'ring-2 ring-primary/40 ring-inset',
      onFiles: files.queueAttachmentFiles,
      className: className,
      overlay: (
        <>
          {characterPresentationVisible && (
            <AssistantSummaryDialog
              presence={presence}
              voice={voice}
              summary={summary.taskSummaryProps}
              computers={
                <AssistantComputers
                  computers={options?.header?.character?.computers}
                  onNavigate={() => summary.handleTaskSummaryOpenChange(false)}
                  onOpenLocal={() =>
                    host.parentMessenger.sendEvent('public_event', [
                      'effect',
                      {
                        name: 'assistant.computer.open',
                        data: {
                          kind: 'local',
                          assistantId: session.stream.assistantId,
                        },
                      },
                    ])
                  }
                />
              }
            />
          )}
          {!characterPresentationVisible &&
            summary.taskSummaryAvailable &&
            summary.dockedHeaderHeight !== null &&
            summary.taskSummaryOpen && (
              <div
                data-chat-auxiliary=""
                className="pointer-events-none absolute right-5 bottom-3 z-20 mt-3 w-80"
                style={{ top: summary.dockedHeaderHeight }}
              >
                <TaskSummaryPanel
                  {...summary.taskSummaryProps}
                  className="pointer-events-auto max-h-full"
                />
              </div>
            )}
        </>
      ),
    },
    header: getAssistantHeaderProps({
      openSideChat:
        surface === 'main' && workbench.sideChatEnabled
          ? () => workbench.askInSideChat()
          : undefined,
      characterPresentation: characterPresentationVisible,
      ...assistant,
      ...session,
      ...historyState,
      ...branch,
      ...pet,
      ...conversation,
      ...summary,
      ...host,
      ...runControl,
      surface: surface,
      options: options,
      chatColumnRef: chatColumnRef,
      chatColumnStyle: chatColumnStyle,
      headerMoreButtonRef: headerMoreButtonRef,
      restoreHeaderFocus: restoreHeaderFocus,
    }),
    headerPresence: characterPresentationVisible ? (
      <AssistantPresence {...presence} />
    ) : undefined,
    navigation: (
      <>
        {viewport.showMessageNavigation && (
          <MessageNavigator
            items={viewport.messageNavigationItems}
            viewportRef={viewportRef}
            getAnchor={viewport.getMessageNavigationAnchor}
            onNavigate={viewport.handleMessageNavigationNavigate}
            label={session.t('message.navigation.label')}
            tagsOverflowLabel={(count) =>
              session.t('message.navigation.moreTags', { count })
            }
          />
        )}
      </>
    ),
    transcript: getAssistantTranscriptProps({
      surface,
      ...session,
      ...conversation,
      ...viewport,
      ...input,
      ...host,
      ...assistant,
      ...runControl,
      ...feedback,
      ...pet,
      ...runtime,
      ...branch,
      ...submission,
      handleRetry: (index) =>
        submission.handleRetry(index + inheritedMessageCount),
      isInitialComposer: isInitialComposer,
      chatColumnStyle: chatColumnStyle,
      errorMessage: errorMessage,
      messages: messages,
      selectStarterPrompt,
      floatingStart: floating ? { hasDraft } : undefined,
      isPromptEditDisabled: isPromptEditDisabled,
      options: options,
      currentThreadIsRunning: currentThreadIsRunning,
      messagePresentation: messagePresentation,
      characterPresentation: characterPresentationVisible,
      avatarMotionId: options?.header?.character?.reducedMotion
        ? undefined
        : presenceMotionId,
    }),
    afterTranscript: <ChatQuoteActions {...quotes} {...session} />,
    composer: {
      ...getAssistantComposerProps({
        ...commands,
        ...session,
        ...draft,
        ...capabilities,
        ...input,
        ...files,
        ...goal,
        ...runtime,
        ...modelState,
        ...models,
        ...runControl,
        ...branch,
        ...conversation,
        isProjectSelectorVisible: isProjectSelectorVisible,
        isFileSelectorVisible: isFileSelectorVisible,
        isPromptEditDisabled: isPromptEditDisabled,
        hasPendingInteractiveRequest: hasPendingInteractiveRequest,
        inputPlaceholder: inputPlaceholder,
        planModeEnabled: planModeEnabled,
        setPlanModeEnabled: setPlanModeEnabled,
        onConnectorsChange: onConnectorsChange,
        connectorsEnabled: connectorsEnabled,
        resourcesEnabled: resourcesEnabled,
        isSendDisabled: isSendDisabled,
        hasComposerInput: hasComposerInput,
        projectsEnabled: projectsEnabled,
        isProjectScopeLocked: isProjectScopeLocked,
        isProjectSelectionLocked: isProjectSelectionLocked,
        projectSelection: projectSelection,
        options: options,
        setHasSelectableProjects: setHasSelectableProjects,
        onProjectCreate: onProjectCreate,
        onProjectTypeCreate: onProjectTypeCreate,
        runtimeResources: runtimeResources,
        compact: compactComposer,
        // Headerless embeds and side chats still need an execution control entry.
        showTerminateAction:
          surface === 'side' || options?.header?.enabled === false,
      }),
      floating: floating
        ? {
            expanded: floatingChat.mode === 'expanded',
            files: (files.referencedWorkspaceFiles.length > 0 ||
              !!files.attachmentState.readyUploads?.length) && (
              <FloatingFiles
                files={files.referencedWorkspaceFiles}
                uploads={files.attachmentState.readyUploads}
                onRemove={(file) =>
                  files.setReferencedWorkspaceFiles((current) =>
                    current.filter((item) => item !== file),
                  )
                }
              />
            ),
            shortcuts: (
              <FloatingShortcuts
                {...shortcuts}
                starters={
                  isInitialComposer ? session.startScreen?.prompts : undefined
                }
                onStarter={selectStarterPrompt}
                hasDraft={hasDraft}
                startersDisabled={isPromptEditDisabled}
              />
            ),
          }
        : undefined,
      overlay: compactComposer && (
        <div
          data-slot="scroll-to-bottom"
          className="pointer-events-none absolute left-1/2 top-0 z-20 flex -translate-x-1/2 -translate-y-full justify-center"
        >
          <Button
            type="button"
            size="icon-sm"
            variant={viewport.hasUpdatesBelow ? 'default' : 'outline'}
            className={cn(
              'pointer-events-auto rounded-full shadow-md dark:border-white/20 dark:ring-1 dark:ring-white/15 dark:shadow-[0_0_0_1px_rgba(255,255,255,0.06),0_10px_30px_rgba(0,0,0,0.45)]',
              viewport.hasUpdatesBelow && 'animate-bounce',
            )}
            onClick={() => viewport.scrollToBottom(true, true)}
            aria-label={session.t('chat.scrollToBottom')}
            title={session.t('chat.scrollToBottom')}
          >
            <ArrowDown size={16} />
          </Button>
        </div>
      ),
    },
    composerBefore: (
      <>
        <ConnectionStatus
          state={session.stream.connectionState}
          onReconnect={session.stream.reconnect}
        />
        {runControl.runControlError?.threadId === session.stream.threadId && (
          <p role="alert" className="text-xs text-destructive">
            {runControl.runControlError.message}
          </p>
        )}
        {recoveredTurn && (
          <p role="status" className="mb-2 px-2 text-xs text-muted-foreground">
            {session.t('threadControl.recovered')}
          </p>
        )}
        {threadErrorMessage && (
          <div className="mb-3 rounded-chat-panel border border-destructive/30 bg-destructive/10 px-3 py-2 text-sm text-destructive overflow-auto">
            {threadErrorMessage}
          </div>
        )}
        <div className="contents" data-chat-auxiliary="">
          <ChatGoalStatus {...goal} {...session} {...draft} />
        </div>
        <ChatPendingActions
          canRespond={runControl.canRespond}
          {...session}
          {...commands}
          {...host}
          hasPendingTodos={hasPendingTodos}
          hasPendingFollowUps={hasPendingFollowUps}
          pendingFollowUps={pendingFollowUps}
        />
        <ComposerCommandShortcuts
          {...shortcuts}
          visible={!floating && isInitialComposer}
          error={resourceCommands.error}
        />
        {submission.selectionPreview}
        <ChatComposerAttachments {...files} {...session} floating={floating} />
        {draft.threadMention && (
          <ThreadMentionPalette
            ref={draft.threadMentionPaletteRef}
            client={session.xpertPlatformClient}
            assistantId={session.stream.assistantId ?? null}
            projectId={session.activeProjectId ?? null}
            query={draft.threadMention.query}
            threadId={session.stream.threadId}
            selectedThreadIds={
              new Set(
                [
                  ...files.references,
                  ...getComposerThreadReferences(draft.composerParts),
                ].flatMap((reference) =>
                  reference.type === 'thread' ? [reference.threadId] : [],
                ),
              )
            }
            onSelect={draft.selectThreadMention}
          />
        )}
        {runtime.runtimeCapabilityPalette && !draft.threadMention && (
          <SlashPalette
            palette={runtime.runtimeCapabilityPalette}
            options={commands.slashPaletteOptions}
            paletteRef={commands.slashPaletteRef}
            optionRefs={commands.slashPaletteOptionRefs}
            onActiveChange={(activeIndex) =>
              runtime.setRuntimeCapabilityPalette((previous) =>
                previous && previous.activeIndex !== activeIndex
                  ? { ...previous, activeIndex }
                  : previous,
              )
            }
            emptyLabel={commands.slashPaletteEmptyLabel}
            capabilityEmptyLabels={commands.slashPaletteCapabilityEmptyLabels}
            onSelect={commands.selectSlashPaletteOption}
          />
        )}
      </>
    ),
    composerAfter: (
      <>
        {!floating &&
          isInitialComposer &&
          session.startScreen?.promptsLayout === 'list' && (
            <StarterPromptSuggestions
              prompts={session.startScreen.prompts ?? []}
              onSelect={selectStarterPrompt}
              disabled={isPromptEditDisabled}
            />
          )}
        {/* Disclaimer */}
        {session.disclaimer?.text && (
          <p
            className={cn(
              'mt-2 text-center text-xs',
              session.disclaimer.highContrast
                ? 'text-foreground'
                : 'text-muted-foreground',
            )}
          >
            {session.disclaimer.text}
          </p>
        )}
      </>
    ),
    footer: (
      <>
        <SettingsSheet
          open={!pet.petDisabled && pet.petSettingsOpen}
          settings={pet.displayedPetSettings}
          petRequired={pet.petRequired}
          onOpenChange={pet.setPetSettingsOpen}
          onCloseAutoFocus={restoreHeaderFocus}
          onSave={pet.savePetLocalSettings}
        />
        <PetBridge pet={pet.effectivePet} state={petAutoState} />
      </>
    ),
  };
}
