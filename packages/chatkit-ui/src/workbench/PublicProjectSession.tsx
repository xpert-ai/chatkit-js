import * as React from 'react';
import { Chat } from '../components/chat';
import {
  WorkbenchRuntimeContext,
  type ReadOnlyWorkbenchRuntime,
} from './WorkbenchRuntime';
import { WorkbenchShell } from './WorkbenchShell';
import type { AppProps } from '../App';
import { useParentMessenger } from '../hooks/useParentMessenger';
import { getLanguage, setLanguage } from '../i18n';
import { useChatkitTranslation } from '../i18n/useChatkitTranslation';
import { useStreamCredentials } from '../providers/stream/auth/useStreamCredentials';
import { ViewRecoveryNotice } from './remote-view/ProjectViewRecovery';

// Validate the visitor binding before mounting either shared surface.
export default function PublicProjectSession(props: AppProps) {
  const {
    options,
    clientSecret,
    isClientSecretInitializing,
    organizationId,
    resolvedXpertId,
  } = props;
  const { t } = useChatkitTranslation();
  const locale = options?.locale ?? getLanguage();
  React.useEffect(() => {
    if (options?.locale) setLanguage(options.locale);
  }, [options?.locale]);

  const api = options?.api;
  const projectId = api && 'projectId' in api ? api.projectId : undefined;
  const apiUrl = api?.apiUrl?.trim();
  const hostId = api?.xpertId?.trim() || resolvedXpertId;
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

  const scope = { apiUrl, organizationId, assistantId: hostId, projectId };
  return (
    <ProjectRuntime
      key={JSON.stringify(scope)}
      scope={scope}
      locale={locale}
      clientSecret={clientSecret}
      getClientSecret={props.getClientSecret}
    />
  );
}

function ProjectRuntime({
  scope,
  locale,
  clientSecret,
  getClientSecret,
}: Pick<AppProps, 'clientSecret' | 'getClientSecret'> & {
  scope: Pick<
    ReadOnlyWorkbenchRuntime,
    'apiUrl' | 'organizationId' | 'assistantId' | 'projectId'
  >;
  locale: string;
}) {
  const { isParentAvailable, sendCommand } = useParentMessenger();
  const { client } = useStreamCredentials({
    apiUrl: scope.apiUrl,
    apiKey: clientSecret,
    organizationId: scope.organizationId,
    locale,
    getClientSecret,
    isParentAvailable,
    sendCommand,
    clientRef: React.useRef(null),
    lastEventIdRef: React.useRef(null),
  });
  return (
    <WorkbenchRuntimeContext.Provider
      value={{ ...scope, readOnly: true, runtimeScopeReady: true, client }}
    >
      <main className="h-dvh min-h-0 w-full min-w-0 bg-background text-foreground">
        <WorkbenchShell
          locale={locale}
          onRequestContextChange={() => undefined}
        >
          <Chat />
        </WorkbenchShell>
      </main>
    </WorkbenchRuntimeContext.Provider>
  );
}
