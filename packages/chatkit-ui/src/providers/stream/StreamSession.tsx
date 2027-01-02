import { ProjectActionsContext } from '../ProjectActions';
import { useRuntimeActions } from '../../hooks/useRuntimeActions';
import { useReadRecovery } from './connection/useReadRecovery';
import { useThreadActivitySubscription } from './activity/useThreadActivitySubscription';
import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  type ReactNode,
} from 'react';
import type { AgentRunInfo } from '../../lib/agent-runs';
import { reconcileWidget, widgetPart } from './messages/reconcile-widget';
import { normalizeConversationMessagesPage } from './history/pagination';
import { reconcileAgentRun } from './messages/reconcile-agent-run';
import { createMissingApiConfigurationError } from '../../lib/api-config';
import { createResumedRootExecutionHydrator } from '../../lib/resumed-root-executions';
import {
  logRuntimeActivity,
  useRuntimeActivities,
} from '../runtime-activities';
import { useConversationProject } from '../useConversationProject';
import { StreamContext } from './context';
import { normalizeThreadIdentifier } from './scope/thread-identity';
import type { ProjectSelection, StateType, StreamContextType } from './types';

import { useStreamCredentials } from './auth/useStreamCredentials';
import { useStreamFollowUpState } from './follow-ups/useStreamFollowUpState';
import { useStreamFollowUps } from './follow-ups/useStreamFollowUps';
import { useFollowUpRecovery } from './follow-ups/useFollowUpRecovery';
import { useStreamHistoryMessages } from './history/useStreamHistoryMessages';
import { useStreamThreadLoading } from './history/useStreamThreadLoading';
import {
  useProjectConversation,
  type ProjectConversationRequest,
} from './history/useProjectConversation';
import { useStreamHost } from './host/useStreamHost';
import { useStreamInterrupts } from './interrupts/useStreamInterrupts';
import { useStreamUserInput } from './interrupts/useStreamUserInput';
import { useStreamMessages } from './messages/useStreamMessages';
import { useStreamResume } from './runs/useStreamResume';
import { useStreamRunControl } from './runs/useStreamRunControl';
import { useStreamRunState } from './runs/useStreamRunState';
import { useStreamScope } from './scope/useStreamScope';
import { useStreamLifecycle } from './session/useStreamLifecycle';
import { useStreamSubmission } from './transport/useStreamSubmission';
import { useStreamTransport } from './transport/useStreamTransport';
export const StreamSession = ({
  children,
  agentTranscripts,
  apiKey,
  organizationId,
  apiUrl,
  assistantId,
  projectId,
  projectSelection,
  projectConversationRequest,
  initialThread,
  runtimeKey,
  locale,
  resumeContext,
  additionalContext,
  threadStateMode,
  hostIntegration,
  resetThreadOnMount = false,
  getClientSecret,
}: {
  children: ReactNode;
  agentTranscripts?: boolean;
  apiKey: string;
  organizationId?: string;
  apiUrl: string;
  assistantId: string;
  projectId?: string;
  projectSelection?: ProjectSelection;
  projectConversationRequest?: ProjectConversationRequest | null;
  initialThread?: string | null;
  runtimeKey?: string | number;
  locale?: string | null;
  resumeContext?: Record<string, unknown>;
  additionalContext?: Record<string, unknown>;
  threadStateMode: 'url' | 'memory';
  hostIntegration: boolean;
  resetThreadOnMount?: boolean;
  getClientSecret?: () => Promise<{ secret: string; organizationId?: string }>;
}) => {
  const scope = useStreamScope({
    initialThread,
    threadStateMode,
    resetThreadOnMount,
  });

  const messages = useStreamMessages();
  const { setValues } = messages;
  const reconcileExecution = useCallback(
    (threadId: string, run: AgentRunInfo) => {
      if (scope.activeThreadIdRef.current !== threadId) return;
      setValues((previous) =>
        scope.activeThreadIdRef.current === threadId
          ? reconcileAgentRun(previous, run)
          : previous,
      );
    },
    [scope.activeThreadIdRef, setValues],
  );
  const runState = useStreamRunState();
  const followUpState = useStreamFollowUpState({ ...messages });
  const userInput = useStreamUserInput();
  const host = useStreamHost({ ...scope, hostIntegration });
  const credentials = useStreamCredentials({
    ...host,
    agentTranscripts,
    ...runState,
    ...scope,
    apiKey,
    organizationId,
    getClientSecret,
    apiUrl,
    locale,
  });

  const connection = useReadRecovery(
    JSON.stringify([
      assistantId,
      runtimeKey,
      credentials.runtimeOrganizationId,
      apiUrl,
    ]),
    scope.threadId ?? null,
  );

  const interrupts = useStreamInterrupts({
    ...scope,
    ...messages,
    ...runState,
    ...host,
    ...userInput,
    resumeContext,
    assistantId,
  });

  const apiConfigured =
    createMissingApiConfigurationError({
      apiUrl,
      clientSecret: credentials.runtimeClientSecret,
    }) === null;

  const historyReady =
    host.historyLoad.status !== 'loading' &&
    host.historyLoad.status !== 'error';
  const conversationProject = useConversationProject({
    onResolve: scope.updateLoadedConversation,
    client: credentials.client,
    projectId,
    conversationId: scope.conversationId,
    threadId: scope.threadId ?? null,
    isLoading: runState.isLoading,
    historyReady,
    historyMessageLoadVersion: messages.historyMessageLoadVersion,
  });

  const can = useRuntimeActions(
    credentials.client,
    assistantId,
    conversationProject.resolved
      ? conversationProject.projectId
      : (conversationProject.projectId ?? projectId),
    apiConfigured &&
      (!scope.threadId || (historyReady && conversationProject.resolved)),
  );

  const activities = useRuntimeActivities<StateType>({
    client: credentials.client,
    threadId: scope.threadId ?? null,
    enabled: can('sandbox.service.read'),
    canStop: can('sandbox.service.stop'),
    getOrganizationId: credentials.getRuntimeOrganizationId,
    setError: runState.setError,
  });

  const lifecycle = useStreamLifecycle({
    ...scope,
    ...runState,
    ...userInput,
    ...interrupts,
    ...messages,
    ...host,
    ...followUpState,
    ...activities,
    resetThreadOnMount,
  });

  // Keep Assistant views mounted; reset chat state only for a new binding.
  const bindingKey = JSON.stringify([
    projectId,
    projectSelection?.mode,
    runtimeKey,
  ]);
  const previousBinding = useRef({ key: bindingKey, runtimeKey });
  const navigationChanged = previousBinding.current.runtimeKey !== runtimeKey;
  const adoptingConversationProject = Boolean(
    projectId &&
    scope.conversationId &&
    conversationProject.resolved &&
    conversationProject.projectId === projectId,
  );
  const { reset } = lifecycle;
  const bindingChanged =
    previousBinding.current.key !== bindingKey &&
    (navigationChanged || !adoptingConversationProject);
  useLayoutEffect(() => {
    if (previousBinding.current.key === bindingKey) return;
    previousBinding.current = { key: bindingKey, runtimeKey };
    if (!navigationChanged && adoptingConversationProject) return;
    scope.initialSelectedThreadRef.current = null;
    // Project changes must not reopen the old initial thread. Explicit navigation may reload it.
    if (navigationChanged) scope.consumedInitialThreadRef.current = null;
    reset(navigationChanged ? (initialThread ?? null) : null, [], {
      suppressThreadChange: !navigationChanged,
    });
  }, [
    bindingKey,
    runtimeKey,
    navigationChanged,
    adoptingConversationProject,
    initialThread,
    reset,
    scope.initialSelectedThreadRef,
    scope.consumedInitialThreadRef,
  ]);

  const refreshConversationProject = conversationProject.refresh;
  const hydrateConversationProject = conversationProject.hydrate;
  const hydrateResumedRootExecutions = useMemo(
    () =>
      createResumedRootExecutionHydrator((thread, run) =>
        connection.recovery.read(`status:${run}`, (signal) =>
          credentials.readClient.runs.get(thread, run, { signal }),
        ),
      ),
    [credentials.readClient, connection.recovery],
  );

  useEffect(() => {
    logRuntimeActivity('stream config', {
      threadId: scope.threadId ?? null,
      enabled: apiConfigured,
      hasApiUrl: apiUrl.trim().length > 0,
      hasClientSecret: credentials.runtimeClientSecret.trim().length > 0,
      organizationId: credentials.runtimeOrganizationId ?? null,
    });
  }, [
    apiUrl,
    apiConfigured,
    credentials.runtimeClientSecret,
    credentials.runtimeOrganizationId,
    scope.threadId,
  ]);

  const controls = useStreamRunControl({
    ...runState,
    ...userInput,
    ...interrupts,
    ...scope,
    ...messages,
    ...credentials,
  });

  const history = useStreamHistoryMessages({
    ...connection,
    ...credentials,
    ...controls,
    ...messages,
    ...scope,
    ...activities,
    ...followUpState,
    ...runState,
    ...interrupts,
    ...host,
    hydrateResumedRootExecutions,
  });

  const followUps = useStreamFollowUps({
    ...scope,
    ...credentials,
    ...runState,
    ...messages,
    ...followUpState,
    assistantId,
    projectId,
    additionalContext,
  });

  const effectiveProjectSelection =
    projectSelection?.mode === 'auto-new' && !can('project.create')
      ? ({ mode: 'none' } as const)
      : projectSelection;

  const transport = useStreamTransport({
    ...connection,
    ...runState,
    ...scope,
    ...credentials,
    ...messages,
    ...host,
    ...followUpState,
    ...activities,
    ...interrupts,
    ...history,
    additionalContext,
    conversationProject,
    projectSelection: effectiveProjectSelection,
    assistantId,
    refreshConversationProject,
    projectId,
  });

  const threadLoading = useStreamThreadLoading({
    ...scope,
    ...runState,
    ...host,
    ...messages,
    ...activities,
    ...controls,
    ...credentials,
    ...followUpState,
    ...history,
    ...interrupts,
    ...transport,
    assistantId,
    hydrateConversationProject,
    initialThread,
    apiUrl,
  });

  const readSubscriptionsEnabled =
    apiConfigured && !bindingChanged && historyReady;
  const readScopeKey = JSON.stringify([
    assistantId,
    projectId,
    bindingKey,
    credentials.runtimeOrganizationId,
  ]);

  useFollowUpRecovery({
    ...connection,
    ...credentials,
    ...followUpState,
    threadId: scope.threadId ?? null,
    conversationId: scope.conversationId,
    enabled: readSubscriptionsEnabled,
    scopeKey: readScopeKey,
  });

  const agentActivity = useThreadActivitySubscription({
    ...connection,
    ...messages,
    ...runState,
    ...transport,
    client: credentials.readClient,
    threadId: scope.threadId ?? null,
    conversationId: scope.conversationId,
    enabled: readSubscriptionsEnabled,
    scopeKey: readScopeKey,
  });

  const submission = useStreamSubmission({
    ...connection,
    ...runState,
    ...scope,
    ...credentials,
    ...controls,
    ...followUpState,
    ...followUps,
    ...messages,
    ...activities,
    ...host,
    ...transport,
    assistantId,
    projectId,
    projectSelection: effectiveProjectSelection,
  });

  const resume = useStreamResume({
    ...connection,
    ...runState,
    ...scope,
    ...history,
    ...credentials,
    ...messages,
    ...transport,
  });

  const isReady = Boolean(
    credentials.runtimeClientSecret &&
    credentials.runtimeClientSecret.startsWith('cs-x-'),
  );

  const isResolvingProjectConversation = useProjectConversation({
    request: projectConversationRequest,
    client: credentials.client,
    assistantId,
    isReady,
    reset: lifecycle.reset,
    captureHistoryRequest: host.captureHistoryRequest,
    loadThread: threadLoading.loadThread,
    setError: runState.setError,
  });

  const isThreadInterrupted =
    runState.interruptedThreadId !== null &&
    runState.interruptedThreadId === scope.threadId;
  const hasPendingUserInput = Boolean(
    interrupts.pendingHITLRequest || userInput.pendingRequestUserInput || (interrupts.inlineWait && interrupts.inlineWait.threadId === scope.threadId),
  );
  const initialHistoryThread = normalizeThreadIdentifier(
    initialThread ?? scope.initialSelectedThreadRef.current,
  );

  const readThreadBranches = useCallback(() => {
    const conversationId = scope.conversationId;
    if (!conversationId) return Promise.resolve([]);
    return connection.recovery.read(`branches:${conversationId}`, (signal) =>
      credentials.readClient.conversations.listThreads(conversationId, {
        signal,
      }),
    );
  }, [connection.recovery, credentials.readClient, scope.conversationId]);

  const readThreadControl = useCallback(
    (threadId: string) => {
      const initial = scope.initialControlViewRef.current;
      if (initial?.threadId === threadId) {
        scope.initialControlViewRef.current = null;
        return Promise.resolve(initial);
      }
      return connection.recovery.read(`control:${threadId}`, (signal) =>
        credentials.readClient.threads.getControlView(threadId, { signal }),
      );
    },
    [connection.recovery, credentials.readClient, scope.initialControlViewRef],
  );

  const refreshWidget = useCallback<StreamContextType['refreshWidget']>(
    async (threadId, messageId, widgetId, current) => {
      const conversationId = scope.conversationId;
      if (!conversationId || scope.activeThreadIdRef.current !== threadId) throw new Error('Conversation unavailable');
      const message = await credentials.readClient.conversations.getMessage(conversationId, messageId);
      if (!current() || scope.activeThreadIdRef.current !== threadId) return;
      const [fresh] = normalizeConversationMessagesPage({ items: [message] }).messages;
      const part = fresh && widgetPart(fresh, widgetId);
      if (!part || fresh.id !== messageId || (message.conversationId && message.conversationId !== conversationId))
        throw new Error('Widget unavailable');
      setValues((previous) =>
        scope.activeThreadIdRef.current === threadId && current()
          ? reconcileWidget(previous, messageId, widgetId, part, fresh)
          : previous,
      );
    },
    [scope.conversationId, scope.activeThreadIdRef, credentials.readClient, setValues],
  );

  const value: StreamContextType = {
    refreshWidget,
    readThreadControl,
    readThreadBranches,
    connectionState: connection.connectionState,
    reconnect: connection.reconnect,
    client: credentials.client,
    authenticatedFetch: credentials.fetchWithClientSecretRefresh,
    refreshClientSecret: credentials.refreshClientSecret,
    apiUrl,
    assistantId,
    projectId: conversationProject.projectId,
    projectScopeResolved: conversationProject.resolved,
    viewDiscoveryReady: Boolean(
      !bindingChanged &&
        !isResolvingProjectConversation &&
        host.historyLoad.status === 'loading' &&
        scope.threadId === initialHistoryThread &&
        scope.conversationId &&
        conversationProject.fromHistory &&
        conversationProject.projectId,
    ),
    runtimeScopeReady:
      !bindingChanged &&
      !isResolvingProjectConversation &&
      host.historyLoad.status !== 'loading' &&
      host.historyLoad.status !== 'error' &&
      (!initialHistoryThread ||
        scope.consumedInitialThreadRef.current === initialHistoryThread),
    apiKey: credentials.runtimeClientSecret,
    organizationId: credentials.runtimeOrganizationId,
    threadId: scope.threadId ?? null,
    conversationId: scope.conversationId,
    conversation:
      scope.loadedConversation?.threadId === scope.threadId
        ? scope.loadedConversation.conversation
        : null,
    connectorBindingIds: scope.connectorBindingIds,
    threadGoal: messages.threadGoal,
    contextUsageByAgentKey: messages.contextUsageByAgentKey,
    values: messages.values,
    messages: messages.values.messages ?? [],
    historyMessageLoadVersion: messages.historyMessageLoadVersion,
    historyMessagePagination: messages.historyMessagePagination,
    historyLoad: host.historyLoad,
    todos: messages.todos,
    runtimeActivities: activities.runtimeActivities,
    pendingFollowUps: followUpState.pendingFollowUps,
    completeInlineWidget: interrupts.completeInlineWidget,
    inlineWidgetRetry:
      interrupts.inlineWidgetRetry?.threadId === scope.threadId && interrupts.inlineWidgetRetry
        ? {
            messageId: interrupts.inlineWidgetRetry.messageId,
            widgetId: interrupts.inlineWidgetRetry.widgetId,
            checking: interrupts.inlineWidgetRetry.checking,
            retry: () => interrupts.inlineWidgetRetry?.retry(threadLoading.loadThread),
          }
        : undefined,
    pendingRequestUserInput: userInput.pendingRequestUserInput,
    pendingHITLRequest: interrupts.pendingHITLRequest,
    // Waiting for a decision may retain a local resolver, but is not execution.
    isLoading:
      runState.isLoading && !isThreadInterrupted && !hasPendingUserInput,
    isDisplayPaused: false,
    isThreadInterrupted,
    // Compatibility fields for embedders; messages are always server-backed.
    displayPause: null,
    resumeDisplay: async () => {},
    isReady,
    error: runState.error,
    selectedModelId: messages.selectedModelId,
    setSelectedModelId: messages.setSelectedModelId,
    loadThread: threadLoading.loadThread,
    loadConversationMessages: history.loadConversationMessages,
    loadMoreConversationMessages: history.loadMoreConversationMessages,
    agentActivity,
    reconcileAgentRun: reconcileExecution,
    submit: submission.submit,
    stop: controls.stop,
    activeRunId: runState.activeRunId,
    pauseRun: controls.pauseRun,
    resumeRun: resume.resumeRun,
    reset: lifecycle.reset,
    removePendingFollowUp: followUpState.removePendingFollowUp,
    canSendPendingFollowUpNow: followUps.canSendPendingFollowUpNow,
    sendPendingFollowUpNow: followUps.sendPendingFollowUpNow,
    promotePendingFollowUpToSteer: followUps.promotePendingFollowUpToSteer,
    submitRequestUserInput: userInput.submitRequestUserInput,
    submitHITLDecision: interrupts.submitHITLDecision,
    stopRuntimeActivityItem: activities.stopRuntimeActivityItem,
    setThreadId: scope.setThreadId,
    setConnectorBindingIds: scope.setConnectorBindingIds,
  };

  return (
    <StreamContext.Provider value={value}>
      <ProjectActionsContext.Provider value={can}>
        {children}
      </ProjectActionsContext.Provider>
    </StreamContext.Provider>
  );
};
