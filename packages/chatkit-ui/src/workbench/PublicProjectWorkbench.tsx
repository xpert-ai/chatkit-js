import * as React from 'react';
import type { Client } from '@xpert-ai/xpert-sdk';
import { MessageSquare } from '@xpert-ai/chatkit-primitives/components/ui/icons';
import { PublicProjectChat } from './PublicProjectChat';
import { useWorkbenchPanelHost } from './useWorkbenchPanelHost';
import { useWorkbenchLayout } from './useWorkbenchLayout';
import { useWorkbenchResize } from './useWorkbenchResize';
import { useWorkbenchWidth } from './shell/useWorkbenchWidth';
import {
  WorkbenchFrame,
  WORKBENCH_NARROW_BREAKPOINT,
} from './shell/layout/WorkbenchFrame';
import { WorkbenchTabs } from './WorkbenchTabs';
import { WorkbenchTab } from './WorkbenchTab';
import { WorkbenchPanelHeader } from './WorkbenchPanelHeader';
import { RemoteViewTab } from './remote-view/RemoteViewTab';
import type { AppProps } from '../App';
import { useParentMessenger } from '../hooks/useParentMessenger';
import { getLanguage, setLanguage } from '../i18n';
import { useChatkitTranslation } from '../i18n/useChatkitTranslation';
import { useStreamCredentials } from '../providers/stream/auth/useStreamCredentials';
import { resolveManifestText } from './manifest-text';
import { ViewRecoveryNotice } from './remote-view/ProjectViewRecovery';
import { allowsDisplay } from './remote-view/manifest-eligibility';
import { RemoteViewFrame } from './remote-view/RemoteViewFrame';
import { useWorkbenchViews } from './useWorkbenchViews';

type Props = AppProps & { projectId: string };

async function rejectCommand(): Promise<never> {
  throw new Error('Read-only project.');
}

/** Reuse the ChatKit shell, isolated from the live stream, private layout and host commands. */
export default function PublicProjectWorkbench(props: Props) {
  const {
    options,
    clientSecret,
    isClientSecretInitializing,
    organizationId,
    resolvedXpertId,
    projectId,
  } = props;
  const { t } = useChatkitTranslation();
  const locale = options?.locale ?? getLanguage();
  React.useEffect(() => {
    if (options?.locale) setLanguage(options.locale);
  }, [options?.locale]);

  const apiUrl = options?.api.apiUrl?.trim();
  const hostId = options?.api.xpertId?.trim() || resolvedXpertId;
  if (isClientSecretInitializing)
    return <p role="status">{t('workbench.loadingView')}</p>;
  if (
    options?.workbench?.enabled === false ||
    !apiUrl ||
    !projectId?.trim() ||
    (resolvedXpertId && resolvedXpertId !== hostId)
  ) {
    return <ViewRecoveryNotice message={t('workbench.entryUnavailable')} />;
  }

  if (!clientSecret.trim() || !organizationId?.trim()) {
    const refresh = !clientSecret.trim() && props.getClientSecret;
    return (
      <ViewRecoveryNotice
        message={t('workbench.entryUnavailable')}
        onRetry={
          refresh ? () => void refresh().catch(() => undefined) : undefined
        }
      />
    );
  }

  // Hosted assistants can supply their id with the first successful credential.
  if (!hostId)
    return <ViewRecoveryNotice message={t('workbench.entryUnavailable')} />;

  const scopeKey = JSON.stringify([apiUrl, organizationId, hostId, projectId]);
  return (
    <ProjectViews
      key={scopeKey}
      scopeKey={scopeKey}
      apiUrl={apiUrl}
      hostId={hostId}
      projectId={projectId}
      locale={locale}
      organizationId={organizationId}
      clientSecret={clientSecret}
      getClientSecret={props.getClientSecret}
    />
  );
}

function ProjectViews({
  apiUrl,
  hostId,
  projectId,
  scopeKey,
  locale,
  clientSecret,
  organizationId,
  getClientSecret,
}: Pick<Props, 'clientSecret' | 'getClientSecret' | 'projectId'> & {
  apiUrl: string;
  hostId: string;
  scopeKey: string;
  locale: string;
  organizationId: string;
}) {
  const { isParentAvailable, sendCommand } = useParentMessenger();
  const { client } = useStreamCredentials({
    apiUrl,
    apiKey: clientSecret,
    organizationId,
    locale,
    getClientSecret,
    isParentAvailable,
    sendCommand,
    clientRef: React.useRef(null),
    lastEventIdRef: React.useRef(null),
  });
  const runtimeScope = React.useMemo(
    () => ({ projectId, conversationId: null }),
    [projectId],
  );
  return (
    <ProjectWorkspace
      client={client}
      projectId={projectId}
      hostId={hostId}
      runtimeScope={runtimeScope}
      locale={locale}
      scopeKey={scopeKey}
    />
  );
}

function ProjectWorkspace({
  client,
  hostId,
  projectId,
  scopeKey,
  runtimeScope,
  locale,
}: {
  client: Client;
  projectId: string;
  hostId: string;
  scopeKey: string;
  runtimeScope: { projectId: string; conversationId: null };
  locale: string;
}) {
  const { t } = useChatkitTranslation();
  const [revision, retry] = React.useReducer((value: number) => value + 1, 0);
  const [selected, select] = React.useState<string>();
  const [notice, setNotice] = React.useState('');
  const { views, loading, error, projectAccessDenied } = useWorkbenchViews({
    client: client.viewHosts,
    hostId,
    scopeKey,
    runtimeScope,
    enabled: true,
    ready: true,
    locale,
    revision,
  });
  const rootRef = React.useRef<HTMLDivElement>(null);
  const chatHost = useWorkbenchPanelHost();
  const chatId = React.useId();
  const containerWidth = useWorkbenchWidth(rootRef);
  const isNarrow =
    containerWidth > 0 && containerWidth < WORKBENCH_NARROW_BREAKPOINT;
  // A public link must never inherit or persist a member's panel or tab preferences.
  const layout = useWorkbenchLayout(null, containerWidth, isNarrow);
  const [showPanel, setShowPanel] = React.useState<boolean>();
  const open = showPanel ?? !isNarrow;
  const expanded = layout.expanded;
  const chatInPanel = open && expanded && !isNarrow;
  const [showChat, setShowChat] = React.useState(false);
  const resize = useWorkbenchResize({ rootRef, isNarrow, open, ...layout });
  const tabs = views.filter(
    (view) => allowsDisplay(view) || view.workbench?.menu?.enabled !== false,
  );
  // On-demand entries may be opened only by an explicit selection in this public session.
  const active =
    tabs.find((view) => view.key === selected) ?? tabs.find(allowsDisplay);
  const chatSelected = chatInPanel && (showChat || !active);
  const close = () => {
    setShowPanel(false);
    setShowChat(false);
    layout.setExpanded(false);
  };
  const choose = (key: string) => {
    setNotice('');
    setShowChat(false);
    select(key);
  };
  const panel = (
    <div className="flex h-full min-h-0 min-w-0 flex-col">
      <WorkbenchPanelHeader
        expanded={expanded}
        onToggleExpanded={() => {
          setShowChat(false);
          layout.setExpanded(!expanded);
        }}
        onClose={close}
      >
        <WorkbenchTabs
          activeKey={chatSelected ? chatId : (active?.key ?? null)}
        >
          {chatInPanel && (
            <WorkbenchTab
              key={chatId}
              id={chatId}
              panelId={chatId + '-panel'}
              label={t('workbench.mainChat')}
              icon={<MessageSquare size={16} />}
              selected={chatSelected}
              onSelect={() => setShowChat(true)}
            />
          )}
          {tabs.map((view) => (
            <RemoteViewTab
              key={view.key}
              view={view}
              locale={locale}
              selected={!chatSelected && active?.key === view.key}
              onSelect={() => choose(view.key)}
            />
          ))}
        </WorkbenchTabs>
      </WorkbenchPanelHeader>
      {chatInPanel && (
        <div
          id={chatId + '-panel'}
          role="tabpanel"
          aria-labelledby={chatId}
          ref={chatHost.attach}
          hidden={!chatSelected}
          className="min-h-0 flex-1"
        />
      )}
      <div hidden={chatSelected} className="min-h-0 flex-1">
        {notice && (
          <p role="alert" className="text-sm text-destructive">
            {notice}
          </p>
        )}
        {loading ? (
          <p role="status">{t('workbench.loadingView')}</p>
        ) : error || !tabs.length ? (
          <ViewRecoveryNotice
            status={projectAccessDenied ? 403 : undefined}
            message={t(error ? 'workbench.loadFailed' : 'workbench.empty')}
            onRetry={retry}
          />
        ) : active ? (
          <RemoteViewFrame
            key={active.key}
            publicReadOnly
            visible={open && !chatSelected}
            manifest={active}
            hostId={hostId}
            runtimeScope={runtimeScope}
            locale={locale}
            title={resolveManifestText(active.title, active.key, locale)}
            hostEvent={null}
            viewHosts={client.viewHosts}
            onRetry={retry}
            onNotify={(level, message) =>
              setNotice(level === 'error' ? message : '')
            }
            onClientCommand={rejectCommand}
          />
        ) : (
          <p className="p-[var(--density-padding)] text-sm text-muted-foreground">
            {t('workbench.views')}
          </p>
        )}
      </div>
    </div>
  );

  return (
    <main className="h-dvh min-h-0 w-full min-w-0 bg-background text-foreground">
      <WorkbenchFrame
        {...layout}
        {...resize}
        rootRef={rootRef}
        containerWidth={containerWidth}
        isNarrow={isNarrow}
        open={open}
        mainChatInWorkbench={chatInPanel}
        chatHost={chatHost}
        closeWorkbench={close}
        chat={
          <PublicProjectChat
            projectId={projectId}
            projects={client.projects}
            onOpenWorkbench={!open ? () => setShowPanel(true) : undefined}
          />
        }
        panel={panel}
      />
    </main>
  );
}
