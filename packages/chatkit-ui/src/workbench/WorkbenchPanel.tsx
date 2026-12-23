import { OfficePreviewContext } from './office-preview/OfficePreview';
import { BACKGROUND_TASKS_VIEW_KEY } from './agent-runs/background-task';
import type { TakeInitialManifest } from './remote-view/useInitialViewManifest';
import {
  WorkbenchTabMenuProvider,
  type WorkbenchMenuTab,
} from './WorkbenchTabMenu';
import { SideChatRenameDialog } from './side-chat/SideChatRenameDialog';
import { useSideChatLifecycleActions } from './side-chat/useSideChatLifecycleActions';
import { Pencil } from '@xpert-ai/chatkit-primitives/components/ui/icons';
import { hasViewTarget, recoverViewTarget } from './remote-view/recovery';
import {
  ProjectViewRecovery,
  ViewRecoveryNotice,
} from './remote-view/ProjectViewRecovery';
import { contentViewKey } from './content/tab-identity';
import { workspaceFileScope } from './native/files/workspace-file-access';
import type { useGroupExecutionRecord } from './group/useGroupExecutionRecord';
import {
  NativeWorkbenchContent,
  NativeWorkbenchTabs,
} from './native/NativeWorkbenchViews';
import type {
  NativeTool,
  useNativeWorkbench,
} from './native/useNativeWorkbench';
import type {
  WorkspaceFileScope,
  XpertWorkspaceFile,
} from '@xpert-ai/xpert-sdk';
import { WorkbenchStartPage } from './start-page/WorkbenchStartPage';
import type { RecentWorkbenchPreview } from './useWorkbenchPages';
import { useTheme } from '../providers/Theme';
import { getSurfaceThemeStyle } from '../lib/theme-surfaces';
import * as React from 'react';
import type { WorkbenchPreview } from './preview/types';
import {
  PreviewTabs,
  WorkbenchPreviewContent,
} from './preview/WorkbenchPreview';
import type { WorkbenchBrowserHistory } from './useWorkbenchPages';
import type {
  Client,
  XpertViewQuery,
  XpertExtensionViewManifest,
  XpertRemoteViewHostEventMessage,
  XpertViewRuntimeScopeInput,
} from '@xpert-ai/xpert-sdk';
import type { ChatKitOptions } from '@xpert-ai/chatkit-types';
import type { WorkbenchRuntime } from './WorkbenchRuntime';
import type { useMessageFocus } from './useMessageFocus';
import { useChatkitTranslation } from '../i18n/useChatkitTranslation';
import { ExternalAssistantView } from './external-assistant/ExternalAssistantView';
import {
  EXTERNAL_ASSISTANTS_VIEW_KEY,
  type ExternalAssistantRun,
  type toWorkbenchMessages,
} from './external-assistant/external-assistant-runs';
import {
  Loader2,
  MessagesSquare,
  MessageSquare,
  Bot,
  Globe,
} from '@xpert-ai/chatkit-primitives/components/ui/icons';
import {
  RemoteViewFrame,
  type RemoteViewHostsClient,
} from './remote-view/RemoteViewFrame';
import { WorkbenchTabs } from './WorkbenchTabs';
import { WorkbenchPanelHeader } from './WorkbenchPanelHeader';
import { WorkbenchTab } from './WorkbenchTab';
import { RemoteViewTab } from './remote-view/RemoteViewTab';
import { resolveManifestText } from './manifest-text';
import { WorkbenchBrowserPreview } from './browser-preview/WorkbenchBrowserPreview';
import { SideChatView } from './side-chat/SideChatView';
import { sideChatViewKey, isSideChatView } from './side-chat/types';
import type { useWorkbenchSideChat } from './shell/side-chat/useWorkbenchSideChat';
import type { ViewToolAccess } from './client-commands';
import type { TerminalRestriction } from './native/terminal/terminal-restriction';

export { SIDE_CHAT_VIEW_KEY, type SideChatSession } from './side-chat/types';
export const MAIN_CHAT_VIEW_KEY = 'chatkit.native.main-chat';
import { FloatingChat } from './floating-chat/FloatingChat';
import { useWorkbenchChat } from './floating-chat/context';

type WorkbenchViewHostsClient = Pick<Client['viewHosts'], 'listSlotViews'> &
  RemoteViewHostsClient;

type WorkbenchPanelProps = {
  tabOrder?: string[];
  mainChatHost?: React.Ref<HTMLDivElement>;
  browserHistory?: Record<string, WorkbenchBrowserHistory>;
  onNavigateBrowser?: (key: string, preview: WorkbenchPreview | null) => void;
  onMoveBrowser?: (key: string, delta: number) => void;
  native?: ReturnType<typeof useNativeWorkbench>;
  onOpenNative?: (tool: NativeTool, fromTab?: string) => void;
  onOpenNativeFile?: (file: XpertWorkspaceFile, fromTab?: string) => void;
  onCloseNative?: (key: string) => boolean;
  sideChatEnabled?: boolean;
  previews: WorkbenchPreview[];
  newTabs: string[];
  recent: RecentWorkbenchPreview[];
  onNewTab: () => void;
  onCloseNewTab: (key: string) => void;
  onNavigateNewTab: (tabKey: string, viewKey: string) => void;
  onPreviewFromNewTab: (tabKey: string, preview: WorkbenchPreview) => void;
  viewQueries: Record<string, XpertViewQuery>;
  viewResetKeys?: Record<string, number>;
  onClosePreview: (key: string) => void;
  visible: boolean;
  views: XpertExtensionViewManifest[];
  availableViews?: XpertExtensionViewManifest[];
  officeViews?: XpertExtensionViewManifest[];
  onCloseView?: (key: string) => Promise<boolean>;
  activeView: XpertExtensionViewManifest | null;
  activeViewKey: string | null;
  sideChats: ReturnType<typeof useWorkbenchSideChat>;
  background?: ReturnType<
    typeof import('./agent-runs/useBackgroundTasks').useBackgroundTasks
  >;
  onCloseBackground?: () => void;
  externalViewOpen: boolean;
  externalRuns: ExternalAssistantRun[];
  groupRecord?: ReturnType<typeof useGroupExecutionRecord>;
  workbenchMessages: ReturnType<typeof toWorkbenchMessages>;
  selectedExternalId: string | null;
  onSelectExternal: (id: string | null) => void;
  onFocusMessage?: ReturnType<typeof useMessageFocus>;
  onCloseExternal: () => void;
  options?: ChatKitOptions | null;
  stream: WorkbenchRuntime;
  hostId: string;
  runtimeScope: XpertViewRuntimeScopeInput;
  contextReady?: boolean;
  takeInitialManifest?: TakeInitialManifest;
  reloadVersion?: number;
  locale: string;
  hostEvent: XpertRemoteViewHostEventMessage | null;
  viewHosts: WorkbenchViewHostsClient;
  error: string | null;
  projectAccessDenied?: boolean;
  loading: boolean;
  startPageLoading?: boolean;
  expanded: boolean;
  onClose: () => void;
  onRequestCloseSideChat: (id: string) => void;
  onToggleExpanded: () => void;
  onReload: () => void;
  onSelect: (viewKey: string) => void;
  onNotify: (level: 'success' | 'error', message: string) => void;
  onOpenProject?: (projectId: string, viewKey?: string) => Promise<unknown>;
  onClientCommand: (
    commandKey: string,
    payload: unknown,
    manifest: XpertExtensionViewManifest,
    tools?: ViewToolAccess,
  ) => Promise<unknown>;
};

export function WorkbenchPanel({
  onOpenProject,
  projectAccessDenied,
  tabOrder,
  mainChatHost,
  browserHistory = {},
  onNavigateBrowser,
  onMoveBrowser,
  native,
  onOpenNative,
  onOpenNativeFile,
  onCloseNative,
  sideChatEnabled,
  visible,
  previews,
  newTabs,
  recent,
  onNewTab,
  onCloseNewTab,
  onNavigateNewTab,
  onPreviewFromNewTab,
  viewQueries,
  viewResetKeys = {},
  onClosePreview,
  views,
  availableViews = views,
  officeViews = [],
  onCloseView,
  activeView,
  activeViewKey,
  sideChats,
  background,
  onCloseBackground,
  externalViewOpen,
  externalRuns,
  groupRecord,
  workbenchMessages,
  selectedExternalId,
  onSelectExternal,
  onFocusMessage,
  onCloseExternal,
  options,
  stream,
  hostId,
  runtimeScope,
  contextReady = true,
  takeInitialManifest,
  reloadVersion = 0,
  locale,
  hostEvent,
  viewHosts,
  error,
  loading,
  startPageLoading = loading,
  expanded,
  onClose,
  onRequestCloseSideChat,
  onToggleExpanded,
  onReload,
  onSelect,
  onNotify,
  onClientCommand,
}: WorkbenchPanelProps) {
  const { t } = useChatkitTranslation();
  const navigation = options?.workbench?.navigation;
  const targeted =
    hasViewTarget(activeViewKey ? viewQueries[activeViewKey] : undefined) ||
    (navigation?.projectId === runtimeScope.projectId &&
      hasViewTarget(navigation?.view));
  const { conversationId, threadId } = stream;
  const hasSubAgents =
    !groupRecord &&
    (selectedExternalId
      ? externalRuns.find((run) => run.id === selectedExternalId)?.info
          .invocationKind === 'sub_agent'
      : externalRuns.some((run) => run.info.invocationKind === 'sub_agent'));
  const mainChat = useWorkbenchChat();
  const terminalScope = JSON.stringify([
    stream.apiUrl,
    stream.organizationId,
    stream.conversationId,
    stream.projectId,
    reloadVersion,
  ]);
  const [terminalRestriction, setTerminalRestriction] = React.useState<{
    scope: string;
    reason: TerminalRestriction;
  } | null>(null);
  const terminalUnavailable =
    terminalRestriction?.scope === terminalScope
      ? terminalRestriction.reason
      : null;
  const onTerminalUnavailable = React.useCallback(
    (reason: TerminalRestriction) => {
      setTerminalRestriction({ scope: terminalScope, reason });
    },
    [terminalScope],
  );
  function toolsFor(view: XpertExtensionViewManifest): ViewToolAccess {
    return {
      openTool(tool) {
        const allowed = view.clientCommands?.some(
          (command) =>
            command.key === 'workbench.navigation.open' &&
            command.permissions?.includes('workbench.tool.' + tool),
        );
        if (!allowed) return { success: false, code: 'forbidden' };
        if (
          !visible ||
          view.key !== activeViewKey ||
          !contextReady ||
          !stream.threadId ||
          !stream.conversationId ||
          !native ||
          !onOpenNative
        )
          return { success: false, code: 'tool_unavailable' };
        if (tool === 'terminal' && terminalUnavailable)
          return { success: false, code: terminalUnavailable };
        onOpenNative(tool);
        return { success: true };
      },
    };
  }

  const fileScope = React.useMemo<WorkspaceFileScope | null>(
    () =>
      workspaceFileScope({
        projectId: stream.projectId,
        conversationId: stream.conversationId,
        assistantId: stream.assistantId,
      }),
    [stream.projectId, stream.conversationId, stream.assistantId],
  );
  const { theme } = useTheme();
  const backgroundId = React.useId();
  const externalTabId = React.useId();
  const mainChatTabId = React.useId();
  const frameScope = JSON.stringify([
    stream.apiUrl,
    stream.organizationId,
    hostId,
    reloadVersion,
  ]);
  const [visited, setVisited] = React.useState<{
    scope: string;
    keys: string[];
  }>({
    scope: frameScope,
    keys: [],
  });
  React.useEffect(() => {
    setVisited((current) => {
      const keys = current.scope === frameScope ? current.keys : [];
      if (
        activeViewKey &&
        views.some((view) => view.key === activeViewKey) &&
        !keys.includes(activeViewKey)
      ) {
        return { scope: frameScope, keys: [...keys, activeViewKey] };
      }
      return current.scope === frameScope
        ? current
        : { scope: frameScope, keys };
    });
  }, [activeViewKey, frameScope, views]);
  const activePreview = previews.find((item) => item.key === activeViewKey);
  const browserNavigation = (key: string) => {
    const history = browserHistory[key];
    return {
      canBack: !!history && history.index > 0,
      canForward: !!history && history.index < history.entries.length - 1,
      onBack: () => onMoveBrowser?.(key, -1),
      onForward: () => onMoveBrowser?.(key, 1),
      onHome: () => onNavigateBrowser?.(key, null),
    };
  };
  const [renamingId, setRenamingId] = React.useState<string | null>(null);
  const lifecycle = useSideChatLifecycleActions(sideChats, (message) =>
    onNotify('error', message),
  );
  const renaming = sideChats.sessions.find(
    (session) => session.threadId === renamingId,
  );
  const menuTabs: WorkbenchMenuTab[] = [
    ...(mainChatHost ? [{ key: MAIN_CHAT_VIEW_KEY }] : []),
    ...(native?.tabs.map((tab) => ({
      key: tab.key,
      close: onCloseNative ? () => onCloseNative(tab.key) : undefined,
    })) ?? []),
    ...(background?.opened
      ? [{ key: BACKGROUND_TASKS_VIEW_KEY, close: onCloseBackground }]
      : []),
    ...(externalViewOpen
      ? [{ key: EXTERNAL_ASSISTANTS_VIEW_KEY, close: onCloseExternal }]
      : []),
    ...sideChats.sessions
      .filter((session) => session.opened)
      .map((session) => ({
        key: sideChatViewKey(session.threadId),
        close: () => onRequestCloseSideChat(session.threadId),
        actions: [
          {
            id: 'rename',
            label: t('workbench.tabMenu.rename'),
            icon: <Pencil size={16} />,
            run: () => setRenamingId(session.threadId),
          },
          ...lifecycle.actions(session),
        ],
      })),
    ...previews.map((preview) => ({
      key: preview.key,
      close: () => onClosePreview(preview.key),
    })),
    ...views.map((view) => ({
      key: view.key,
      close: onCloseView ? () => onCloseView(view.key) : undefined,
    })),
    ...newTabs.map((key) => ({ key, close: () => onCloseNewTab(key) })),
  ];
  const selectHeaderView = React.useCallback(
    (viewKey: string) => {
      if (activeViewKey && newTabs.includes(activeViewKey)) {
        onNavigateNewTab(activeViewKey, viewKey);
      } else {
        onSelect(viewKey);
      }
    },
    [activeViewKey, newTabs, onNavigateNewTab, onSelect],
  );
  const panel = (
    <div
      className="flex h-full min-h-0 flex-col bg-background"
      style={getSurfaceThemeStyle(theme)}
    >
      <WorkbenchPanelHeader
        expanded={expanded}
        onToggleExpanded={onToggleExpanded}
        onClose={onClose}
        onNewTab={onNewTab}
        viewMenu={
          availableViews.length > 0
            ? {
                views: availableViews,
                locale,
                onSelect: selectHeaderView,
                openedViewKeys: views.map((view) => view.key),
              }
            : undefined
        }
      >
        {mainChatHost ||
        (native?.tabs.length ?? 0) > 0 ||
        views.length > 0 ||
        previews.length > 0 ||
        newTabs.length > 0 ||
        sideChats.sessions.some((session) => session.opened) ||
        background?.opened ||
        externalViewOpen ? (
          <WorkbenchTabs activeKey={activeViewKey} order={tabOrder}>
            {mainChatHost && (
              <WorkbenchTab
                key={MAIN_CHAT_VIEW_KEY}
                label={
                  mainChat?.metadata?.title?.trim() || t('workbench.mainChat')
                }
                icon={<MessageSquare size={16} />}
                selected={activeViewKey === MAIN_CHAT_VIEW_KEY}
                id={mainChatTabId}
                panelId={`${mainChatTabId}-panel`}
                onSelect={() => onSelect(MAIN_CHAT_VIEW_KEY)}
              />
            )}
            {native &&
              onCloseNative &&
              native.tabs.map((tab) => (
                <NativeWorkbenchTabs
                  key={tab.key}
                  tabs={[tab]}
                  dirty={native.dirty}
                  activeKey={activeViewKey}
                  onSelect={onSelect}
                  onClose={onCloseNative}
                />
              ))}
            {background?.opened && (
              <WorkbenchTab
                key={BACKGROUND_TASKS_VIEW_KEY}
                id={backgroundId}
                panelId={backgroundId + '-panel'}
                label={t('workbench.externalAssistants.backgroundTasks')}
                icon={<Bot size={16} />}
                selected={activeViewKey === BACKGROUND_TASKS_VIEW_KEY}
                onSelect={() => onSelect(BACKGROUND_TASKS_VIEW_KEY)}
                close={{
                  label: t('workbench.externalAssistants.closeTasks'),
                  onClick: () => onCloseBackground?.(),
                }}
              />
            )}
            {externalViewOpen && (
              <WorkbenchTab
                key={EXTERNAL_ASSISTANTS_VIEW_KEY}
                label={t(
                  hasSubAgents
                    ? 'workbench.externalAssistants.runsTitle'
                    : 'workbench.externalAssistants.title',
                )}
                icon={<Bot size={16} />}
                selected={activeViewKey === EXTERNAL_ASSISTANTS_VIEW_KEY}
                id={externalTabId}
                panelId={`${externalTabId}-panel`}
                onSelect={() => onSelect(EXTERNAL_ASSISTANTS_VIEW_KEY)}
                close={{
                  label: t(
                    hasSubAgents
                      ? 'workbench.externalAssistants.closeRuns'
                      : 'workbench.externalAssistants.close',
                  ),
                  onClick: onCloseExternal,
                }}
              />
            )}
            {sideChats.sessions
              .filter((session) => session.opened)
              .map((session) => (
                <WorkbenchTab
                  key={sideChatViewKey(session.threadId)}
                  id={sideChatViewKey(session.threadId)}
                  panelId={`${sideChatViewKey(session.threadId)}-panel`}
                  label={session.title}
                  icon={
                    session.status === 'busy' ? (
                      <Loader2 size={16} className="animate-spin" />
                    ) : (
                      <MessagesSquare size={16} />
                    )
                  }
                  selected={activeViewKey === sideChatViewKey(session.threadId)}
                  onSelect={() => onSelect(sideChatViewKey(session.threadId))}
                  close={{
                    label: `${t('workbench.close')}: ${session.title}`,
                    onClick: () => onRequestCloseSideChat(session.threadId),
                  }}
                />
              ))}
            {previews.map((preview) => (
              <PreviewTabs
                key={preview.key}
                previews={[preview]}
                activeKey={activeViewKey}
                onSelect={onSelect}
                onClose={onClosePreview}
              />
            ))}
            {views.map((view) => {
              const selected = view.key === activeViewKey;
              return (
                <RemoteViewTab
                  key={view.key}
                  view={view}
                  resourceId={viewQueries[view.key]?.selectionId}
                  resourceTitle={
                    typeof viewQueries[view.key]?.parameters?.contentTitle ===
                    'string'
                      ? String(viewQueries[view.key]?.parameters?.contentTitle)
                      : undefined
                  }
                  locale={locale}
                  selected={selected}
                  onSelect={() => onSelect(view.key)}
                  onClose={
                    onCloseView
                      ? () => {
                          void onCloseView(view.key);
                        }
                      : selected
                        ? onClose
                        : undefined
                  }
                />
              );
            })}
            {newTabs.map((key) => (
              <WorkbenchTab
                key={key}
                label={t('workbench.newTab')}
                icon={<Globe size={16} />}
                selected={activeViewKey === key}
                id={key}
                panelId={`${key}-panel`}
                onSelect={() => onSelect(key)}
                close={{
                  label: t('workbench.closeNewTab'),
                  onClick: () => onCloseNewTab(key),
                }}
              />
            ))}
          </WorkbenchTabs>
        ) : (
          <div className="min-w-0 flex-1" />
        )}
      </WorkbenchPanelHeader>

      {error &&
        activeView &&
        activeViewKey !== MAIN_CHAT_VIEW_KEY &&
        !newTabs.includes(activeViewKey ?? '') && (
          <div
            role="alert"
            className="flex items-center gap-[var(--density-gap)] border-b px-[var(--density-padding)] py-[var(--density-gap)] text-sm text-destructive"
          >
            <span className="flex-1">{t('workbench.loadFailed')}</span>
            <button
              type="button"
              onClick={onReload}
              className="rounded-chat-item p-[var(--density-gap)] hover:bg-accent hover:text-accent-foreground focus-visible:ring-2 focus-visible:ring-ring"
            >
              {t('workbench.retry')}
            </button>
          </div>
        )}

      <div className="relative min-h-0 flex-1">
        {mainChatHost && (
          <div
            id={`${mainChatTabId}-panel`}
            role="tabpanel"
            aria-labelledby={mainChatTabId}
            hidden={activeViewKey !== MAIN_CHAT_VIEW_KEY}
            className="h-full min-h-0"
          >
            <div
              ref={
                activeViewKey === MAIN_CHAT_VIEW_KEY ? mainChatHost : undefined
              }
              className="contents"
            />
          </div>
        )}
        {mainChatHost && (
          <FloatingChat
            host={mainChatHost}
            active={
              visible &&
              activeViewKey !== MAIN_CHAT_VIEW_KEY &&
              !isSideChatView(activeViewKey)
            }
            onOpenChat={() => onSelect(MAIN_CHAT_VIEW_KEY)}
            onNewSideChat={
              sideChatEnabled && stream.threadId && onOpenNative
                ? () => onOpenNative('side-chat')
                : undefined
            }
          />
        )}
        {native && (
          <NativeWorkbenchContent
            tabs={native.tabs}
            activeKey={activeViewKey}
            visible={visible}
            client={stream.client}
            scope={fileScope}
            conversationId={stream.conversationId}
            projectId={stream.projectId}
            register={native.register}
            terminalUnavailable={terminalUnavailable}
            onTerminalUnavailable={onTerminalUnavailable}
          />
        )}
        {newTabs.map((key) => (
          <div
            key={key}
            id={`${key}-panel`}
            role="tabpanel"
            aria-labelledby={key}
            hidden={activeViewKey !== key}
            className="h-full min-h-0"
          >
            <WorkbenchStartPage
              openTabs={previews.map((preview) => ({
                key: preview.key,
                title: preview.title,
                detail: 'url' in preview ? preview.url : '',
                kind: preview.kind === 'browser' ? 'website' : 'file',
                opened: true,
                onSelect: () => onSelect(preview.key),
              }))}
              navigation={{ ...browserNavigation(key), onHome: undefined }}
              views={availableViews}
              openedViewKeys={views.map((view) => view.key)}
              recentFiles={native?.recent}
              onOpenTool={(tool) => onOpenNative?.(tool, key)}
              onOpenFile={(file) => onOpenNativeFile?.(file, key)}
              conversationReady={Boolean(
                stream.threadId && stream.conversationId,
              )}
              sideChatEnabled={sideChatEnabled}
              terminalUnavailable={terminalUnavailable}
              recent={recent}
              locale={locale}
              apiUrl={stream.apiUrl}
              loading={startPageLoading}
              error={error}
              onReload={onReload}
              onSelectView={(viewKey) => onNavigateNewTab(key, viewKey)}
              onOpenPreview={(preview) => onPreviewFromNewTab(key, preview)}
            />
          </div>
        ))}
        {sideChats.sessions
          .filter((session) => session.visited)
          .map((session) => (
            <div
              key={session.threadId}
              id={`${sideChatViewKey(session.threadId)}-panel`}
              role="tabpanel"
              aria-labelledby={sideChatViewKey(session.threadId)}
              hidden={
                !session.opened ||
                activeViewKey !== sideChatViewKey(session.threadId)
              }
              className="h-full min-h-0"
            >
              <SideChatView
                session={session}
                options={options}
                stream={stream}
                onStatus={sideChats.updateStatus}
              />
            </div>
          ))}
        {background?.opened && (
          <div
            role="tabpanel"
            className="h-full min-h-0"
            id={backgroundId + '-panel'}
            aria-labelledby={backgroundId}
            hidden={activeViewKey !== BACKGROUND_TASKS_VIEW_KEY}
          >
            <ExternalAssistantView
              background
              client={stream.client}
              threadId={stream.threadId}
              runs={background.runs}
              selectedId={background.selectedId}
              onSelect={background.show}
              onShowMessage={
                onFocusMessage && conversationId && threadId
                  ? (messageId, runId) =>
                      void onFocusMessage({
                        runId,
                        messageId,
                        conversationId,
                        threadId,
                      })
                  : undefined
              }
              active={visible && activeViewKey === BACKGROUND_TASKS_VIEW_KEY}
              messages={workbenchMessages}
              organizationId={stream.organizationId}
              apiUrl={stream.apiUrl}
              messagePresentation={options?.messagePresentation}
              onLoadMore={() => {}}
            />
          </div>
        )}
        {externalViewOpen && (
          <div
            role="tabpanel"
            id={`${externalTabId}-panel`}
            aria-labelledby={externalTabId}
            hidden={activeViewKey !== EXTERNAL_ASSISTANTS_VIEW_KEY}
            className="h-full min-h-0"
          >
            {groupRecord && !groupRecord.record ? (
              <p
                role={groupRecord.error ? 'alert' : 'status'}
                className="p-4 text-sm text-muted-foreground"
              >
                {groupRecord.error ??
                  t(groupRecord.target ? 'group.loading' : 'group.runtimeHint')}
              </p>
            ) : (
              <ExternalAssistantView
                conversation={groupRecord?.record}
                client={groupRecord ? undefined : stream.client}
                threadId={stream.threadId}
                onRunUpdate={stream.reconcileAgentRun}
                runs={externalRuns}
                selectedId={selectedExternalId}
                onSelect={onSelectExternal}
                onShowMessage={
                  !groupRecord && onFocusMessage && conversationId && threadId
                    ? (messageId, runId) => {
                        void onFocusMessage({
                          runId,
                          messageId,
                          conversationId,
                          threadId,
                        });
                      }
                    : undefined
                }
                active={
                  visible && activeViewKey === EXTERNAL_ASSISTANTS_VIEW_KEY
                }
                messages={workbenchMessages}
                organizationId={stream.organizationId}
                apiUrl={stream.apiUrl}
                mcpApps={options?.mcpApps}
                messagePresentation={options?.messagePresentation}
                hasMore={stream.historyMessagePagination?.hasMore}
                loadingMore={stream.historyMessagePagination?.isLoadingMore}
                onLoadMore={() => {
                  void stream.loadMoreConversationMessages();
                }}
              />
            )}
          </div>
        )}
        {previews.map((preview) => (
          <div
            key={preview.key}
            hidden={preview.kind !== 'html' && activeViewKey !== preview.key}
            aria-hidden={activeViewKey !== preview.key || undefined}
            inert={activeViewKey !== preview.key}
            className={
              preview.kind === 'html' && activeViewKey !== preview.key
                ? 'invisible absolute inset-0 h-full min-h-0 pointer-events-none'
                : 'h-full min-h-0'
            }
          >
            {preview.kind === 'browser' ? (
              <WorkbenchBrowserPreview
                preview={preview}
                recent={recent}
                apiUrl={stream.apiUrl}
                navigation={browserNavigation(preview.key)}
                onNavigate={(next) => onNavigateBrowser?.(preview.key, next)}
              />
            ) : (
              <OfficePreviewContext.Provider
                value={
                  contextReady &&
                  preview.kind === 'resource-file' &&
                  preview.savedVersion
                    ? {
                        views: officeViews,
                        client: viewHosts,
                        hostId,
                        runtimeScope,
                        locale,
                        visible: visible && activeViewKey === preview.key,
                      }
                    : null
                }
              >
                <WorkbenchPreviewContent
                  preview={preview}
                  visible={activeViewKey === preview.key}
                />
              </OfficePreviewContext.Provider>
            )}
          </div>
        ))}
        {views
          .filter(
            (view) =>
              (visited.scope === frameScope &&
                visited.keys.includes(view.key)) ||
              view.key === activeViewKey,
          )
          .map((view) => (
            <div
              key={JSON.stringify([
                frameScope,
                view.key,
                viewResetKeys[view.key],
                view.source,
                view.view,
              ])}
              hidden={view.key !== activeViewKey}
              className="h-full min-h-0"
            >
              <RemoteViewFrame
                onRetry={onReload}
                preferenceScope={
                  options?.workbench?.preferencesKey
                    ? JSON.stringify([
                        stream.apiUrl,
                        stream.organizationId,
                        options.workbench.preferencesKey,
                      ])
                    : undefined
                }
                renderProjectRecovery={
                  view.clientCommands?.some(
                    (command) => command.key === 'workbench.navigation.open',
                  )
                    ? (denied) => (
                        <ProjectViewRecovery
                          key={JSON.stringify([
                            hostId,
                            runtimeScope.projectId,
                            view.key,
                          ])}
                          client={stream.client}
                          hostId={hostId}
                          manifest={view}
                          denied={denied}
                          createEnabled={
                            options?.composer?.projects?.createEnabled !== false
                          }
                          onRetry={onReload}
                          onSelect={async (projectId) => {
                            const target = recoverViewTarget(
                              runtimeScope.projectId,
                              projectId,
                              contentViewKey(view.key),
                              viewQueries[view.key],
                            );
                            return target
                              ? onClientCommand(
                                  'workbench.navigation.open',
                                  target,
                                  view,
                                )
                              : { success: false, code: 'different_project' };
                          }}
                        />
                      )
                    : undefined
                }
                visible={view.key === activeViewKey && visible}
                instanceKey={view.key}
                manifest={
                  contentViewKey(view.key) === view.key
                    ? view
                    : { ...view, key: contentViewKey(view.key) }
                }
                hostId={hostId}
                runtimeScope={runtimeScope}
                contextReady={contextReady}
                locale={locale}
                title={resolveManifestText(view.title, view.key, locale)}
                hostEvent={hostEvent}
                viewHosts={viewHosts}
                takeInitialManifest={takeInitialManifest}
                onNotify={onNotify}
                onClientCommand={(command, payload, manifest) =>
                  onClientCommand(
                    command,
                    payload,
                    { ...manifest, key: view.key },
                    toolsFor(view),
                  )
                }
                initialQuery={viewQueries[view.key]}
              />
            </div>
          ))}
        {(mainChatHost && activeViewKey === MAIN_CHAT_VIEW_KEY) ||
        native?.tabs.some((tab) => tab.key === activeViewKey) ||
        newTabs.includes(activeViewKey ?? '') ||
        activePreview ||
        activeViewKey === BACKGROUND_TASKS_VIEW_KEY ? null : activeViewKey ===
          EXTERNAL_ASSISTANTS_VIEW_KEY ? null : isSideChatView(
            activeViewKey,
          ) ? null : activeView ? null : loading && !error ? (
          <div className="flex h-full items-center justify-center gap-2 text-sm text-muted-foreground">
            <Loader2 size={16} className="animate-spin" />
            {t('workbench.loading')}
          </div>
        ) : error &&
          projectAccessDenied &&
          runtimeScope.projectId &&
          onOpenProject &&
          !targeted ? (
          <ProjectViewRecovery
            key={JSON.stringify([hostId, runtimeScope.projectId])}
            client={stream.client}
            hostId={hostId}
            denied
            onRetry={onReload}
            createEnabled={options?.composer?.projects?.createEnabled !== false}
            onSelect={(projectId) => onOpenProject(projectId)}
          />
        ) : error ? (
          <ViewRecoveryNotice
            message={
              projectAccessDenied
                ? targeted
                  ? t('workbench.projectRecovery.resourceUnavailable')
                  : t('workbench.projectRecovery.unavailable')
                : t('workbench.loadFailed')
            }
            onRetry={onReload}
          />
        ) : (
          <div className="flex h-full items-center justify-center p-6 text-center text-sm text-muted-foreground">
            {t('workbench.empty')}
          </div>
        )}
      </div>
    </div>
  );
  return (
    <WorkbenchTabMenuProvider
      scope={terminalScope}
      tabs={menuTabs}
      order={tabOrder}
      onError={(message) => onNotify('error', message)}
    >
      {renaming && (
        <SideChatRenameDialog
          key={renaming.threadId}
          title={renaming.title}
          onSave={(title) => sideChats.renameSideChat(renaming.threadId, title)}
          onClose={() => setRenamingId(null)}
        />
      )}
      {panel}
      {lifecycle.dialog}
    </WorkbenchTabMenuProvider>
  );
}
