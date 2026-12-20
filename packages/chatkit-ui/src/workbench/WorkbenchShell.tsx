import { openNativeTool } from './shell/open-native-tool';
import { workbenchStorageScope } from './shell/workbench-storage-scope';
import { useSideChatShortcut } from './side-chat/useSideChatShortcut';
import { useFileEditorNavigation } from './content/useFileEditorNavigation';
import { isNativeView } from './shell/native-view';
import {
  workbenchAvailable,
  workbenchDisabledReason,
} from './shell/availability';
import { EditorLifecycleContext, useEditorLifecycle } from './editors/context';
import { useEditorTabClose } from './editors/useEditorTabClose';
import { useWorkbenchFeedback } from './shell/useWorkbenchFeedback';
import { useWorkbenchRuntime, type WorkbenchRuntime } from './WorkbenchRuntime';
import { useGroupExecutionRecord } from './group/useGroupExecutionRecord';
import { useWorkbenchEntryNavigation } from './shell/useWorkbenchEntryNavigation';
import { useWorkbenchScopeReset } from './shell/useWorkbenchScopeReset';
import { ResourceCardContext } from '../resource-cards/context';
import {
  useResourceCardNavigation,
  useWorkbenchResourceCardActions,
} from './resource-cards/useResourceCardActions';
import { useMessageFocus } from './useMessageFocus';
import { workbenchPreviewActions } from './shell/preview-actions';
import type {
  XpertRemoteViewHostEventMessage,
  XpertViewQuery,
  XpertViewRuntimeScopeInput,
} from '@xpert-ai/xpert-sdk';
import * as React from 'react';
import { useParentMessenger } from '../hooks/useParentMessenger';
import { useChatkitTranslation } from '../i18n/useChatkitTranslation';
import { useStreamContext } from '../providers/Stream';
import type { WorkbenchContextValue } from './context';
import { useOutputResourceActions } from './artifact-preview/useOutputResourceActions';
import {
  agentRunScope,
  collectExternalAssistantRuns,
  EXTERNAL_ASSISTANTS_VIEW_KEY,
  toWorkbenchMessages,
} from './external-assistant/external-assistant-runs';
import { useExternalAssistantRunSync } from './external-assistant/useExternalAssistantRunSync';
import {
  CHATKIT_INTERNAL_PARENT_EVENT,
  normalizeChatKitHostEvent,
} from './host-events';
import { workbenchLayoutKey } from './layout-storage';
import { useNativeWorkbench } from './native/useNativeWorkbench';
import { getErrorMessage } from './shell/commands/request-context';
import type {
  WorkbenchAssistantContext,
  WorkbenchShellProps,
} from './shell/types';
import { useExecutionFocus } from './useExecutionFocus';
import { useInitialLoading } from './useInitialLoading';
import { useLocalExecutionNavigation } from './useLocalExecutionNavigation';
import { useWorkbenchViewNavigation } from './useHostedWorkbenchNavigation';
import { useWorkbenchLayout } from './useWorkbenchLayout';
import { isWorkbenchNewTab, useWorkbenchPages } from './useWorkbenchPages';
import { useWorkbenchPanelHost } from './useWorkbenchPanelHost';
import { useWorkbenchResize } from './useWorkbenchResize';
import { useWorkbenchViews } from './useWorkbenchViews';
import { useWorkbenchViewTabs } from './useWorkbenchViewTabs';
import { MAIN_CHAT_VIEW_KEY, WorkbenchPanel } from './WorkbenchPanel';
import { WorkbenchChatProvider } from './floating-chat/context';
import { useAgentRunIndex } from './external-assistant/useAgentTranscript';
import { useWorkbenchClientCommands } from './shell/commands/useWorkbenchClientCommands';
import { WorkbenchShellLayout } from './shell/layout/WorkbenchShellLayout';
import { WORKBENCH_NARROW_BREAKPOINT as NARROW_BREAKPOINT } from './shell/layout/WorkbenchFrame';
import { useWorkbenchSideChat } from './shell/side-chat/useWorkbenchSideChat';
import { useWorkbenchShellTabs } from './shell/tabs/useWorkbenchShellTabs';
export { useWorkbench, WorkbenchToggleButton } from './context';
export { buildWorkbenchRequestContext } from './shell/commands/request-context';
export { type WorkbenchAssistantContext } from './shell/types';
export function WorkbenchShell(props: WorkbenchShellProps) {
  const runtime = useWorkbenchRuntime();
  return runtime ? (
    <WorkbenchContent {...props} stream={runtime} />
  ) : (
    <PrivateWorkbenchShell {...props} />
  );
}
function PrivateWorkbenchShell(props: WorkbenchShellProps) {
  return <WorkbenchContent {...props} stream={useStreamContext()} />;
}
function WorkbenchContent({
  options,
  locale,
  children,
  onRequestContextChange,
  onNavigate,
  initialNavigation,
  projectCreation,
  initializing = false,
  stream,
}: WorkbenchShellProps & { stream: WorkbenchRuntime }) {
  const { t } = useChatkitTranslation();
  const editors = useEditorLifecycle();
  useParentMessenger({ onPrepareLeave: () => editors.prepare() });
  const groupRecord = useGroupExecutionRecord(stream.client, stream.group?.id);
  const parentMessenger = useParentMessenger();
  const remoteViewsEnabled = options?.workbench?.enabled === true;
  const sideChatEnabled =
    !stream.group &&
    (options?.workbench?.sideChat?.enabled ?? remoteViewsEnabled);

  const externalAssistantsEnabled =
    options?.workbench?.externalAssistants?.enabled !== false;

  const workbenchMessages = React.useMemo(
    () => toWorkbenchMessages(stream.messages ?? []),
    [stream.messages],
  );
  const sourceRuns = React.useMemo(
    () => collectExternalAssistantRuns(workbenchMessages),
    [workbenchMessages],
  );
  const externalRuns = useAgentRunIndex({
    client: stream.client,
    threadId: stream.threadId,
    source: sourceRuns,
    primaryRunning: stream.isLoading,
    active: externalAssistantsEnabled && !stream.group,
    onUpdate: stream.reconcileAgentRun,
  });
  const externalAssistantMessageRunIds = React.useMemo(() => {
    const index = new Map<string, string[]>();
    for (const run of externalRuns) {
      for (const segment of run.segments) {
        const ids = index.get(segment.message.id) ?? [];
        if (!ids.includes(run.id)) ids.push(run.id);
        index.set(segment.message.id, ids);
      }
    }
    return index;
  }, [externalRuns]);
  const externalAssistantAnchorRunIds = React.useMemo(() => {
    const index = new Map<string, string[]>();
    for (const run of externalRuns) {
      const messageId = run.anchorMessageId ?? run.segments[0]?.message.id;
      if (!messageId) continue;
      const ids = index.get(messageId) ?? [];
      if (!ids.includes(run.id)) ids.push(run.id);
      index.set(messageId, ids);
    }
    return index;
  }, [externalRuns]);
  const hasExternalRuns =
    externalAssistantsEnabled &&
    (externalRuns.length > 0 || !!groupRecord.target);

  useExternalAssistantRunSync({
    client: stream.client,
    threadId: stream.threadId,
    runs: externalRuns,
    active: externalAssistantsEnabled && externalRuns.length > 0,
    statusOnly: true,
    onRunUpdate: stream.reconcileAgentRun,
  });
  const enabled =
    remoteViewsEnabled || sideChatEnabled || hasExternalRuns || !!stream.group;
  const externalScope = agentRunScope(stream);
  const [externalSession, setExternalSession] = React.useState<{
    scope: string;
    selectedId: string | null;
  } | null>(null);

  const externalViewOpen =
    externalAssistantsEnabled && externalSession?.scope === externalScope;

  const authenticated = stream.authenticated ?? Boolean(stream.apiKey?.trim());
  const viewHosts = stream.client.viewHosts;
  const runtimeScope = React.useMemo<XpertViewRuntimeScopeInput>(
    () => ({
      projectId: stream.projectId ?? null,
      conversationId: stream.conversationId ?? null,
    }),
    [stream.projectId, stream.conversationId],
  );

  const rootRef = React.useRef<HTMLDivElement>(null);
  const [containerWidth, setContainerWidth] = React.useState(0);
  const [activeViewKey, setActiveViewKey] = React.useState<string | null>(null);
  const [viewQueries, setViewQueries] = React.useState<
    Record<string, XpertViewQuery>
  >({});

  const [viewResetKeys, setViewResetKeys] = React.useState<
    Record<string, number>
  >({});
  const [reloadVersion, setReloadVersion] = React.useState(0);
  const { notification, setNotification, reload, notify } =
    useWorkbenchFeedback(editors, setReloadVersion, t('contentReview.Unsaved'));

  const [hostEvent, setHostEvent] =
    React.useState<XpertRemoteViewHostEventMessage | null>(null);

  const contextsRef = React.useRef(
    new Map<string, WorkbenchAssistantContext>(),
  );

  const isNarrow = containerWidth > 0 && containerWidth < NARROW_BREAKPOINT;
  const layoutKey = workbenchLayoutKey(
    stream.apiUrl,
    stream.organizationId,
    stream.assistantId,
  );

  const viewScopeKey = JSON.stringify([
    layoutKey,
    runtimeScope.projectId,
    runtimeScope.conversationId,
    stream.group?.id,
  ]);

  const startPageScope = JSON.stringify([
    layoutKey,
    runtimeScope.projectId,
    authenticated,
    enabled,
  ]);
  const requestScope = JSON.stringify([viewScopeKey, authenticated, enabled]);
  const requestScopeRef = React.useRef(requestScope);

  requestScopeRef.current = requestScope;

  const native = useNativeWorkbench(
    JSON.stringify([
      startPageScope,
      runtimeScope.projectId ? runtimeScope.conversationId : null,
    ]),
    editors,
  );
  const {
    previews,
    newTabs,
    recent,
    browserHistory,
    navigateBrowser,
    moveBrowser,
    clearPreviews,
    addNewTab,
    closeNewTab,
    openPreview: storePreview,
    closePreview: removePreview,
    visitPreview,
  } = useWorkbenchPages(startPageScope, requestScope);

  const discovery = useWorkbenchViews({
    client: viewHosts,
    hostId: stream.assistantId,
    scopeKey: viewScopeKey,
    retentionKey: layoutKey ?? '',
    runtimeScope,
    enabled:
      remoteViewsEnabled && authenticated && Boolean(stream.assistantId.trim()),
    ready: stream.runtimeScopeReady !== false,
    locale,
    revision: reloadVersion,
  });

  const { views, menuViews, viewsScope, loading, showLoading, error } =
    discovery;
  const initialLoading = useInitialLoading(
    layoutKey,
    initializing ||
      (authenticated &&
        Boolean(stream.assistantId.trim()) &&
        stream.historyLoad?.status !== 'error' &&
        (stream.runtimeScopeReady === false ||
          (remoteViewsEnabled &&
            !hasExternalRuns &&
            viewsScope !== viewScopeKey &&
            !error))),
  );

  const {
    requestedOpen,
    expanded,
    restoring,
    completeRestoration,
    resolvedPanelWidth,
    workbenchSide,
    swapSides,
    setOpen,
    setExpanded,
    setPanelWidth,
    dismiss,
  } = useWorkbenchLayout(layoutKey, containerWidth, isNarrow);

  const sideChats = useWorkbenchSideChat({
    sideChatEnabled: sideChatEnabled && authenticated,
    stream,
    identity: options?.workbench?.preferencesKey ?? options?.sessionKey,
    t,
    activeViewKey,
    setActiveViewKey,
    setOpen,
  });
  const { askInSideChat } = sideChats;
  useSideChatShortcut(rootRef, sideChatEnabled, askInSideChat, (message) =>
    setNotification({ level: 'error', message }),
  );

  const { scopedViews, selectView, closeView } = useWorkbenchViewTabs({
    views,
    queries: viewQueries,
    contentApi: stream.client.content,
    contentScope: stream.projectId
      ? { assistantId: stream.assistantId, projectId: stream.projectId }
      : undefined,
    scope: layoutKey ?? '',
    enabled: remoteViewsEnabled && authenticated,
    projectId: stream.projectId,
    conversationId: stream.conversationId,
    ready: !loading && viewsScope === viewScopeKey,
    onSelect: setActiveViewKey,
    onOpen: setOpen,
    setQueries: setViewQueries,
  });

  const open =
    requestedOpen &&
    enabled &&
    authenticated &&
    (!restoring ||
      (containerWidth >= NARROW_BREAKPOINT &&
        (externalViewOpen ||
          sideChats.sessions.some((session) => session.opened) ||
          (viewsScope === viewScopeKey && (views.length > 0 || !expanded)))));

  const mainChatInWorkbench = open && expanded;
  React.useEffect(() => {
    if (open && restoring) completeRestoration();
  }, [open, restoring, completeRestoration]);
  const selectTab = (key: string) => {
    if (views.some((view) => view.key === key)) selectView(key);
    else setActiveViewKey(key);
    visitPreview(key);
  };

  const {
    tabKeys,
    adjacentTab,
    replaceNewTab,
    createNewTab,
    openPreview,
    closeSideChatTab,
    sideChatActions,
  } = useWorkbenchShellTabs({
    native,
    externalViewOpen,
    sideChats,
    previews,
    storePreview,
    scopedViews,
    newTabs,
    startPageScope,
    mainChatInWorkbench,
    activeViewKey,
    setActiveViewKey,
    loading,
    views,
    closeNewTab,
    addNewTab,
    setOpen,
    fallbackReady:
      open &&
      !initialLoading &&
      !loading &&
      !error &&
      (!sideChatEnabled || !stream.conversationId || sideChats.ready),
  });

  React.useEffect(() => {
    const element = rootRef.current;
    if (!element || typeof ResizeObserver === 'undefined') return;
    const observer = new ResizeObserver(([entry]) => {
      const nextWidth = Math.round(entry?.contentRect.width ?? 0);
      setContainerWidth(nextWidth);
    });
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  useWorkbenchScopeReset({
    workspaceScope: startPageScope,
    runtimeScope: requestScope,
    views,
    contexts: contextsRef,
    onRequestContextChange,
    setViewQueries,
    setNotification,
    setHostEvent,
    tabKeys,
    setActiveViewKey,
  });

  React.useEffect(() => {
    if (views.length === 0) {
      // Revoke content immediately, but keep the tab and its query together
      // until discovery succeeds. Scope changes clear navigation separately.
      if (error) clearPreviews();
      if (!error && !loading) setViewQueries({});
      setActiveViewKey((current) => {
        if (current?.startsWith('chatkit.preview.'))
          return error ? null : current;
        if (loading || error) return current;
        return isNativeView(current) || isWorkbenchNewTab(current)
          ? current
          : null;
      });
      contextsRef.current.clear();
      onRequestContextChange({});
      return;
    }
    if (viewsScope !== viewScopeKey) return;
    setActiveViewKey((current) =>
      isNativeView(current) ||
      isWorkbenchNewTab(current) ||
      current?.startsWith('chatkit.preview.') ||
      (current && scopedViews.some((view) => view.key === current))
        ? current
        : (scopedViews[0]?.key ?? null),
    );
  }, [
    views,
    scopedViews,
    loading,
    viewsScope,
    viewScopeKey,
    onRequestContextChange,
    clearPreviews,
    error,
  ]);

  React.useEffect(() => {
    if (!enabled) return;
    const handleHostEvent = (event: Event) => {
      const normalized = normalizeChatKitHostEvent(event, stream.threadId);
      if (normalized) setHostEvent(normalized);
    };
    window.addEventListener(CHATKIT_INTERNAL_PARENT_EVENT, handleHostEvent);
    return () =>
      window.removeEventListener(
        CHATKIT_INTERNAL_PARENT_EVENT,
        handleHostEvent,
      );
  }, [enabled, stream.threadId]);

  React.useEffect(() => {
    if (
      externalSession &&
      (!externalAssistantsEnabled || externalSession.scope !== externalScope)
    ) {
      setExternalSession(null);
      if (activeViewKey === EXTERNAL_ASSISTANTS_VIEW_KEY) {
        const next =
          tabKeys.find((key) => key !== EXTERNAL_ASSISTANTS_VIEW_KEY) ?? null;
        setActiveViewKey(next);
        if (!next) dismiss();
      }
    }
  }, [
    externalAssistantsEnabled,
    externalScope,
    externalSession,
    activeViewKey,
    tabKeys,
    dismiss,
  ]);

  const openExternalAssistant = React.useCallback(
    (executionId: string) => {
      if (
        !externalAssistantsEnabled ||
        !externalRuns.some((run) => run.id === executionId)
      )
        return;
      setExternalSession({ scope: externalScope, selectedId: executionId });
      setActiveViewKey(EXTERNAL_ASSISTANTS_VIEW_KEY);
      setOpen(true);
    },
    [externalAssistantsEnabled, externalRuns, externalScope, setOpen],
  );

  const activeView =
    scopedViews.find((view) => view.key === activeViewKey) ??
    scopedViews[0] ??
    null;

  const executionFocusOptions = {
    threadId: stream.threadId,
    scope: externalScope,
    externalRuns: externalAssistantsEnabled ? externalRuns : [],
    messages: workbenchMessages,
    history: stream.historyMessagePagination,
    historyReady:
      stream.historyLoad?.threadId === stream.threadId &&
      stream.historyLoad?.status === 'loaded',
    loadMore: stream.loadMoreConversationMessages,
    openExternal: openExternalAssistant,
    rootRef,
    unavailableMessage: t('workbench.executionUnavailable'),
    revealMessage: () => {
      setExpanded(false);
      if (isNarrow) setOpen(false);
    },
  };

  useExecutionFocus({
    ...executionFocusOptions,
    executionId: options?.request?.context?.env?.executionId,
    requestId: options?.request?.context?.env?.executionFocusRequestId,
    requestedThread: options?.request?.context?.env?.threadId,
    onError: (message) => setNotification({ level: 'error', message }),
  });

  const openExecution = useLocalExecutionNavigation({
    ...executionFocusOptions,
    conversationId: stream.conversationId,
    projectId: stream.projectId,
    navigationKey: JSON.stringify([
      options?.request?.context?.env?.executionId,
      options?.request?.context?.env?.executionFocusRequestId,
      options?.request?.context?.env?.threadId,
    ]),
    historyError:
      stream.historyLoad?.status === 'error'
        ? getErrorMessage(
            stream.historyLoad.error,
            t('workbench.executionUnavailable'),
          )
        : undefined,
  });

  const openMessage = useMessageFocus({
    ...executionFocusOptions,
    conversationId: stream.group?.id ?? stream.conversationId,
    scope: JSON.stringify([
      stream.apiUrl,
      stream.organizationId,
      stream.group?.id,
    ]),
    unavailableMessage: t('workbench.messageUnavailable'),
    historyError:
      stream.historyLoad?.status === 'error'
        ? getErrorMessage(
            stream.historyLoad.error,
            t('workbench.messageUnavailable'),
          )
        : undefined,
  });

  useParentMessenger({ onFocusMessage: openMessage });

  const { remember: rememberResourceCard, forget: forgetViewNavigation } =
    useWorkbenchViewNavigation({
      editors,
      unsavedMessage: t('contentReview.Unsaved'),
      enabled: remoteViewsEnabled && authenticated,
      options: options?.workbench,
      historyScope: JSON.stringify([layoutKey, runtimeScope.projectId]),
      projectId: runtimeScope.projectId ?? null,
      conversationId: runtimeScope.conversationId,
      scopeKey: viewScopeKey,
      ready:
        !loading &&
        viewsScope === viewScopeKey &&
        stream.runtimeScopeReady !== false,
      open,
      expanded,
      activeViewKey,
      views,
      queries: viewQueries,
      setQueries: setViewQueries,
      selectView,
      setOpen,
      setExpanded,
      onError: (error) =>
        setNotification({
          level: 'error',
          message: getErrorMessage(error, t('workbench.executionUnavailable')),
        }),
    });

  const closeWorkbench = React.useCallback(() => {
    forgetViewNavigation();
    setOpen(false);
    setExpanded(false);
  }, [setOpen, setExpanded, forgetViewNavigation]);
  const closeEditorView = useEditorTabClose({
    editors,
    closeView,
    forget: forgetViewNavigation,
    adjacent: adjacentTab,
    activeKey: activeViewKey,
    select: setActiveViewKey,
    closeWorkbench,
    onError: () =>
      setNotification({ level: 'error', message: t('contentReview.Unsaved') }),
  });

  const { executeClientCommand, reviewPanel, bindComposerDraft } =
    useWorkbenchClientCommands({
      editors,
      viewQueries,
      closeView: closeEditorView,
      rememberViewNavigation: rememberResourceCard,
      onRequestContextChange,
      contextsRef,
      t,
      options,
      stream,
      setNotification,
      views,
      setViewQueries,
      selectView,
      setOpen,
      openPreview,
      setExpanded,
      isNarrow,
      parentMessenger,
      onNavigate,
      openExecution,
      openMessage,
    });

  const openScheduleForm = useWorkbenchEntryNavigation({
    scheduleEnabled:
      authenticated && remoteViewsEnabled && viewsScope === viewScopeKey,
    threadId: stream.threadId,
    editors,
    contentApi: stream.client.content,
    contentScope: stream.projectId
      ? { assistantId: stream.assistantId, projectId: stream.projectId }
      : undefined,
    initialNavigation,
    projectCreation,
    ready: !loading && viewsScope === viewScopeKey,
    runtimeScopeReady: stream.runtimeScopeReady !== false,
    runtimeScope,
    views,
    setViewQueries,
    setViewResetKeys,
    selectView,
    setExpanded,
    setOpen,
    setNotification,
  });

  const available = workbenchAvailable({
    groupReady: Boolean(stream.group && stream.runtimeScopeReady),
    authenticated,
    external: hasExternalRuns,
    enabled,
    assistantId: stream.assistantId,
    sideChat: sideChats.sessions.some((session) => session.opened),
    remoteViewsEnabled,
    scopeReady: viewsScope === viewScopeKey,
    loading,
    count: views.length,
  });

  const disabledReason = workbenchDisabledReason({
    external: hasExternalRuns,
    assistantId: stream.assistantId,
    authenticated,
    loading,
    count: views.length,
    error,
    sideChatEnabled,
    t,
  });

  const navigateResourceCard = useResourceCardNavigation(executeClientCommand);
  const resourceCardActions = useWorkbenchResourceCardActions({
    client: viewHosts,
    assistantId: stream.assistantId,
    runtimeScope,
    available: authenticated && stream.runtimeScopeReady !== false,
    canOpen: enabled,
    openPreview,
    navigate: navigateResourceCard,
    remember: rememberResourceCard,
  });

  const openWorkspaceFile = useFileEditorNavigation({
    api: stream.client.content,
    assistantId: stream.assistantId,
    projectId: runtimeScope.projectId,
    ready: stream.runtimeScopeReady !== false,
    native: (file, fromTab) => {
      const key = native.openFile(file);
      replaceNewTab(fromTab, key);
      setActiveViewKey(key);
      setOpen(true);
    },
    navigate: (navigation) =>
      executeClientCommand('workbench.navigation.open', navigation, {
        key: 'chatkit.file',
      }),
    failed: () =>
      setNotification({
        level: 'error',
        message: t('workbench.files.pluginRequired'),
      }),
  });
  const artifactActions = useOutputResourceActions({
    stream,
    enabled,
    authenticated,
    openPreview,
    openWorkspaceFile,
    unavailableMessage: t('workbench.files.failed'),
    onError: () =>
      setNotification({ level: 'error', message: t('workbench.files.failed') }),
    onAnnotate: async (reference) => {
      await parentMessenger.updateComposer({
        appendReferences: true,
        references: [reference],
      });
      setExpanded(false);
      if (isNarrow) setOpen(false);
      await parentMessenger.focusComposer();
    },
  });

  const contextValue = React.useMemo<WorkbenchContextValue>(
    () => ({
      bindComposerDraft,
      storageScope: workbenchStorageScope(stream, options),
      searchUrlTemplate: options?.workbench?.searchUrlTemplate,
      enabled,
      open,
      loading,
      available,
      disabledReason,
      openScheduleForm,
      viewMenu: {
        views: menuViews,
        locale,
        onSelect: (key) => {
          if (!available || !menuViews.some((view) => view.key === key)) return;
          selectView(key);
          setExpanded(false);
          setOpen(true);
        },
      },
      sideChatEnabled,
      askInSideChat,
      sideChats: sideChatActions,
      externalAssistantsEnabled: externalAssistantsEnabled && !stream.group,
      openExternalAssistant,
      externalAssistantRuns: externalRuns,
      externalAssistantMessageRunIds,
      externalAssistantAnchorRunIds,
      openGroupAssistant: stream.group
        ? (target) => {
            groupRecord.select(target);
            setExternalSession({ scope: externalScope, selectedId: null });
            setActiveViewKey(EXTERNAL_ASSISTANTS_VIEW_KEY);
            setExpanded(false);
            setOpen(true);
          }
        : undefined,
      ...artifactActions,
      openResource: (resource, options) =>
        executeClientCommand(
          'workbench.resource.open',
          resource,
          { key: 'chatkit.resource' },
          undefined,
          options?.signal,
        ),
      ...workbenchPreviewActions({
        enabled,
        authenticated,
        stream,
        openPreview,
        removePreview,
        activeViewKey,
        setActiveViewKey,
        reviewTitle: t('fileActivity.review'),
      }),
      openProject: (projectId, viewKey) =>
        executeClientCommand(
          'workbench.navigation.open',
          { target: 'assistant.project', projectId, viewKey },
          { key: viewKey ?? 'chatkit.project-recovery' },
        ),
      toggle: () => {
        if (!available) return;
        if (open) {
          closeWorkbench();
        } else {
          if (hasExternalRuns && !activeViewKey) {
            setExternalSession({ scope: externalScope, selectedId: null });
            setActiveViewKey(EXTERNAL_ASSISTANTS_VIEW_KEY);
          } else if (!activeViewKey && menuViews[0]) {
            selectView(menuViews[0].key);
          }
          setOpen(true);
        }
      },
    }),
    [
      bindComposerDraft,
      options?.workbench?.preferencesKey,
      options?.workbench?.searchUrlTemplate,
      options?.sessionKey,
      openScheduleForm,
      artifactActions,
      removePreview,
      stream.group,
      groupRecord.select,
      executeClientCommand,
      openPreview,
      parentMessenger.updateComposer,
      parentMessenger.focusComposer,
      isNarrow,
      authenticated,
      stream.client,
      stream.conversationId,
      t,
      askInSideChat,
      sideChats,
      closeSideChatTab,
      externalAssistantsEnabled,
      openExternalAssistant,
      externalRuns,
      externalAssistantMessageRunIds,
      externalAssistantAnchorRunIds,
      hasExternalRuns,
      activeViewKey,
      menuViews,
      selectView,
      locale,
      setExpanded,
      externalScope,
      available,
      closeWorkbench,
      disabledReason,
      enabled,
      loading,
      open,
      sideChatEnabled,
      setOpen,
    ],
  );

  const { resizing, startResize } = useWorkbenchResize({
    rootRef,
    isNarrow,
    resolvedPanelWidth,
    open,
    expanded,
    workbenchSide,
    setPanelWidth,
    setExpanded,
  });

  const chatHost = useWorkbenchPanelHost();
  const chat = (
    <div
      data-chatkit-chat-panel=""
      inert={initialLoading}
      aria-hidden={initialLoading || undefined}
      className="flex h-full min-h-0 min-w-0 flex-1"
    >
      {children}
    </div>
  );

  const panel = (
    <WorkbenchPanel
      onOpenProject={contextValue.openProject}
      tabOrder={tabKeys}
      mainChatHost={mainChatInWorkbench ? chatHost.attach : undefined}
      native={native}
      sideChatEnabled={sideChatEnabled}
      onOpenNative={openNativeTool({
        native,
        askInSideChat,
        replaceNewTab,
        setActiveViewKey,
        setOpen,
        onError: (error) => {
          if (requestScopeRef.current === requestScope)
            setNotification({
              level: 'error',
              message: getErrorMessage(error, t('workbench.files.failed')),
            });
        },
      })}
      onOpenNativeFile={openWorkspaceFile}
      onCloseNative={(key) => {
        const closed = native.requestClose(key);
        if (closed && activeViewKey === key) {
          const next = adjacentTab(key);
          setActiveViewKey(next);
          if (!next) closeWorkbench();
        }
        return closed;
      }}
      visible={open}
      previews={previews}
      viewQueries={viewQueries}
      viewResetKeys={viewResetKeys}
      newTabs={newTabs}
      recent={recent}
      browserHistory={browserHistory}
      onNavigateBrowser={navigateBrowser}
      onMoveBrowser={moveBrowser}
      onNewTab={createNewTab}
      onCloseNewTab={(key) => {
        closeNewTab(key);
        if (activeViewKey === key) {
          const next = adjacentTab(key);
          setActiveViewKey(next);
          if (!next) closeWorkbench();
        }
      }}
      onNavigateNewTab={(tabKey, viewKey) => {
        if (!menuViews.some((view) => view.key === viewKey)) return;
        replaceNewTab(tabKey, viewKey);
        selectView(viewKey);
      }}
      onPreviewFromNewTab={(tabKey, preview) => {
        if (preview.kind === 'browser') {
          navigateBrowser(tabKey, preview);
          setActiveViewKey(tabKey);
          setOpen(true);
          return;
        }
        replaceNewTab(tabKey, preview.key);
        openPreview(preview);
      }}
      onClosePreview={(key) => {
        removePreview(key);
        if (activeViewKey === key) {
          const next = adjacentTab(key);
          setActiveViewKey(next);
          if (!next) closeWorkbench();
        }
      }}
      views={scopedViews}
      availableViews={menuViews}
      onCloseView={closeEditorView}
      activeView={activeView}
      activeViewKey={activeViewKey}
      sideChats={sideChatActions}
      externalViewOpen={externalViewOpen}
      externalRuns={externalRuns}
      onFocusMessage={openMessage}
      groupRecord={stream.group ? groupRecord : undefined}
      workbenchMessages={workbenchMessages}
      selectedExternalId={
        externalViewOpen ? (externalSession?.selectedId ?? null) : null
      }
      onSelectExternal={(selectedId) =>
        setExternalSession({ scope: externalScope, selectedId })
      }
      onCloseExternal={() => {
        groupRecord.select(null);
        setExternalSession(null);
        if (activeViewKey === EXTERNAL_ASSISTANTS_VIEW_KEY) {
          const next = adjacentTab(EXTERNAL_ASSISTANTS_VIEW_KEY);
          setActiveViewKey(next);
          if (!next) closeWorkbench();
        }
      }}
      options={options}
      stream={stream}
      hostId={stream.assistantId}
      runtimeScope={runtimeScope}
      contextReady={
        stream.runtimeScopeReady !== false && viewsScope === viewScopeKey
      }
      reloadVersion={reloadVersion}
      locale={locale}
      hostEvent={hostEvent}
      viewHosts={viewHosts}
      error={error}
      projectAccessDenied={discovery.projectAccessDenied}
      loading={loading}
      startPageLoading={showLoading}
      expanded={expanded}
      onClose={closeWorkbench}
      onRequestCloseSideChat={closeSideChatTab}
      onToggleExpanded={() => setExpanded((current) => !current)}
      onReload={reload}
      onSelect={selectTab}
      onNotify={notify}
      onClientCommand={executeClientCommand}
    />
  );

  return (
    <EditorLifecycleContext.Provider value={editors}>
      <ResourceCardContext.Provider value={resourceCardActions}>
        {reviewPanel}
        <WorkbenchChatProvider
          scope={viewScopeKey}
          floating={mainChatInWorkbench && activeViewKey !== MAIN_CHAT_VIEW_KEY}
        >
          <WorkbenchShellLayout
            contextValue={contextValue}
            rootRef={rootRef}
            isNarrow={isNarrow}
            workbenchSide={workbenchSide}
            initialLoading={initialLoading}
            t={t}
            notification={notification}
            open={open}
            setNotification={setNotification}
            resizing={resizing}
            mainChatInWorkbench={mainChatInWorkbench}
            chatHost={chatHost}
            chat={chat}
            keepSideChatsMounted={sideChats.sessions.some(
              (session) => session.visited,
            )}
            externalViewOpen={externalViewOpen}
            expanded={expanded}
            containerWidth={containerWidth}
            resolvedPanelWidth={resolvedPanelWidth}
            startResize={startResize}
            setPanelWidth={setPanelWidth}
            setExpanded={setExpanded}
            swapSides={swapSides}
            closeWorkbench={closeWorkbench}
            panel={panel}
            native={native}
            activeViewKey={activeViewKey}
            adjacentTab={adjacentTab}
            setActiveViewKey={setActiveViewKey}
          />
        </WorkbenchChatProvider>
      </ResourceCardContext.Provider>
    </EditorLifecycleContext.Provider>
  );
}
