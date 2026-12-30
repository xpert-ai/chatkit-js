import * as React from 'react';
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

/** No conversation runtime, native tools, resource cards, persisted layout or chat event bus. */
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
  const { t } = useChatkitTranslation();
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
  if (loading) return <p role="status">{t('workbench.loadingView')}</p>;
  const visible = views.filter(allowsDisplay);
  const active = visible.find((view) => view.key === selected) ?? visible[0];
  if (error || !active) {
    return (
      <ViewRecoveryNotice
        status={projectAccessDenied ? 403 : undefined}
        message={t(error ? 'workbench.loadFailed' : 'workbench.empty')}
        onRetry={retry}
      />
    );
  }
  return (
    <main className="flex h-dvh min-h-0 w-full min-w-0 flex-col bg-background text-foreground">
      {visible.length > 1 && (
        <nav className="flex shrink-0 gap-[var(--density-gap)] overflow-x-auto border-b p-[var(--density-gap)]">
          {visible.map((view) => (
            <button
              type="button"
              key={view.key}
              aria-pressed={active.key === view.key}
              className="rounded-chat-item px-[var(--density-padding)] py-[var(--density-gap)] text-sm whitespace-nowrap hover:bg-accent hover:text-accent-foreground aria-pressed:bg-accent aria-pressed:text-accent-foreground"
              onClick={() => {
                setNotice('');
                select(view.key);
              }}
            >
              {resolveManifestText(view.title, view.key, locale)}
            </button>
          ))}
        </nav>
      )}
      {notice && (
        <p role="alert" className="text-sm text-destructive">
          {notice}
        </p>
      )}
      <div className="min-h-0 flex-1">
        <RemoteViewFrame
          key={active.key}
          publicReadOnly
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
      </div>
    </main>
  );
}
