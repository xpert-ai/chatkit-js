import * as React from 'react';
import { useChatkitTranslation } from '../../i18n/useChatkitTranslation';
import { resolveManifestText } from '../manifest-text';
import { allowsDisplay } from '../remote-view/manifest-eligibility';
import { ViewRecoveryNotice } from '../remote-view/ProjectViewRecovery';
import { RemoteViewFrame } from '../remote-view/RemoteViewFrame';
import { useWorkbenchViews } from '../useWorkbenchViews';
import { WorkbenchPanelHeader } from '../WorkbenchPanelHeader';
import type { ReadOnlyWorkbenchRuntime } from '../WorkbenchRuntime';
import { WorkbenchTabs } from '../WorkbenchTabs';
import type { useWorkbenchSurface } from './layout/useWorkbenchSurface';
import {
  MAIN_CHAT_VIEW_KEY,
  useWorkbenchPanelTabs,
} from './useWorkbenchPanelTabs';

/** Only authorized remote views and the transcript can occupy a read-only panel. */
export function ReadOnlyPanel({
  runtime,
  surface,
  locale,
  visible,
  mainChatHost,
  onClose,
}: {
  runtime: ReadOnlyWorkbenchRuntime;
  surface: ReturnType<typeof useWorkbenchSurface>;
  locale: string;
  visible: boolean;
  mainChatHost?: React.Ref<HTMLDivElement>;
  onClose: () => void;
}) {
  const { t } = useChatkitTranslation();
  const { layout, viewScopeKey, runtimeScope } = surface;
  const { client, assistantId: hostId } = runtime;
  const [revision, retry] = React.useReducer((value: number) => value + 1, 0);
  const [selected, select] = React.useState<string>();
  const [showChat, setShowChat] = React.useState(false);
  const [notice, setNotice] = React.useState('');
  const { views, loading, error, projectAccessDenied } = useWorkbenchViews({
    client: client.viewHosts,
    hostId,
    scopeKey: viewScopeKey,
    runtimeScope,
    enabled: true,
    ready: true,
    locale,
    revision,
  });
  const tabs = views.filter(
    (view) => allowsDisplay(view) || view.workbench?.menu?.enabled !== false,
  );
  const active =
    tabs.find((view) => view.key === selected) ?? tabs.find(allowsDisplay);
  const chat = !!mainChatHost && (showChat || !active);
  const activeViewKey = chat ? MAIN_CHAT_VIEW_KEY : (active?.key ?? null);
  const { chatTab, viewTabs, chatPanel } = useWorkbenchPanelTabs({
    mainChatHost,
    activeViewKey,
    views: tabs,
    locale,
    onSelect: (key) => {
      setNotice('');
      setShowChat(key === MAIN_CHAT_VIEW_KEY);
      if (key !== MAIN_CHAT_VIEW_KEY) select(key);
    },
  });

  // Keep discovery and explicit tab selection while closed, but revoke the iframe.
  if (!visible) return null;
  return (
    <div className="flex h-full min-h-0 flex-col bg-background">
      <WorkbenchPanelHeader
        expanded={layout.expanded}
        onToggleExpanded={() => {
          setShowChat(false);
          layout.setExpanded(!layout.expanded);
        }}
        onClose={() => {
          setShowChat(false);
          onClose();
        }}
      >
        <WorkbenchTabs activeKey={activeViewKey}>
          {chatTab}
          {viewTabs}
        </WorkbenchTabs>
      </WorkbenchPanelHeader>
      {chatPanel}
      <div hidden={chat} className="min-h-0 flex-1">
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
            visible={visible && !chat}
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
            onClientCommand={async () => {
              throw new Error('Read-only project.');
            }}
          />
        ) : (
          <p className="p-[var(--density-padding)] text-sm text-muted-foreground">
            {t('workbench.views')}
          </p>
        )}
      </div>
    </div>
  );
}
