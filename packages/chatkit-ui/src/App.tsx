import * as React from 'react';
import { failStartupImport } from './StartupBoundary';
import type { ChatKitOptions, ProjectSelection } from '@xpert-ai/chatkit-types';
import type { ProjectCreationEntry } from './components/chat/ProjectCreationChat';
import type { ProjectCreationNavigation } from './workbench/useProjectCreationEntry';
import { StreamProvider } from './providers/Stream';
import { ThemeProvider } from './providers/Theme';
import { getLanguage, setLanguage } from './i18n';
import { useParentMessenger } from './hooks/useParentMessenger';
import { useWorkbenchNavigation } from './workbench/useWorkbenchNavigation';
import { useWindowDragRegions } from './hooks/useWindowDragRegions';
import type { ChatProps } from './components/chat/types';
import type { ResolvedClientSecret } from './lib/client-secret';
import type { ProjectConversationRequest } from './providers/stream/history/useProjectConversation';

const AppSurface = React.lazy(() =>
  import('./AppSurface').catch(failStartupImport),
);

export type AppProps = {
  options?: ChatKitOptions | null;
  clientSecret: string;
  organizationId?: string;
  resolvedXpertId?: string;
  isClientSecretInitializing?: boolean;
  getClientSecret?: () => Promise<ResolvedClientSecret>;
};

const PublicProjectWorkbench = React.lazy(() =>
  import('./workbench/PublicProjectWorkbench').catch(failStartupImport),
);

export function App(props: AppProps) {
  const projectId = props.options?.workbench?.publicProjectId;
  if (projectId !== undefined) {
    return (
      <ThemeProvider theme={props.options?.theme}>
        <React.Suspense fallback={null}>
          <PublicProjectWorkbench {...props} projectId={projectId} />
        </React.Suspense>
      </ThemeProvider>
    );
  }
  return <ConversationApp {...props} />;
}

function ConversationApp({
  clientSecret,
  organizationId,
  resolvedXpertId,
  options,
  isClientSecretInitializing = false,
  getClientSecret,
}: AppProps) {
  const { isParentAvailable, sendEvent } = useParentMessenger();
  useWindowDragRegions(options?.header?.windowDrag === true);
  const navigation = useWorkbenchNavigation(options, organizationId);
  const apiKey =
    navigation.session?.secret ||
    (clientSecret.trim() ? clientSecret : undefined);
  const activeOptions =
    navigation.session && options
      ? {
          ...options,
          initialThread: navigation.session.threadId,
          api: {
            ...options.api,
            xpertId: navigation.session.assistantId,
            projectId: navigation.session.projectId ?? undefined,
          },
          header: {
            ...options?.header,
            title: { ...options?.header?.title, text: undefined },
          },
          composer: {
            ...options?.composer,
            projects: { ...options?.composer?.projects, locked: true },
          },
        }
      : options;
  const xpertId = import.meta.env.VITE_XPERTAI_XPERT_ID as string | undefined;
  const apiUrl = import.meta.env.VITE_XPERTAI_API_URL as string | undefined;

  // Extract options
  const theme = options?.theme;
  const locale = options?.locale;
  const requestLocale = locale ?? getLanguage();
  const workbenchEnabled =
    options?.workbench?.externalAssistants?.enabled !== false ||
    options?.workbench?.enabled === true ||
    options?.workbench?.sideChat?.enabled === true;
  const hostedApi =
    options?.api && 'getClientSecret' in options.api ? options.api : null;
  const configuredProjectId = hostedApi?.projectId ?? null;
  const configuredSelection = React.useMemo<ProjectSelection | undefined>(
    () =>
      options?.composer?.projects?.selection ??
      (configuredProjectId
        ? { mode: 'existing', projectId: configuredProjectId }
        : options?.composer?.projects?.autoNewEnabled
          ? { mode: 'auto-new' }
          : undefined),
    [
      configuredProjectId,
      options?.composer?.projects?.selection,
      options?.composer?.projects?.autoNewEnabled,
    ],
  );
  const configuredSelectionKey = JSON.stringify(configuredSelection);
  const projectsEnabled =
    Boolean(hostedApi) && options?.composer?.projects?.enabled === true;
  const projectCreationEnabled =
    projectsEnabled && options?.composer?.projects?.createEnabled !== false;
  const connectorsEnabled =
    Boolean(hostedApi) && options?.composer?.connectors?.enabled === true;
  const [projectSelection, setProjectSelection] =
    React.useState(configuredSelection);
  const projectBinding = JSON.stringify([
    options?.api.apiUrl || apiUrl,
    options?.api.xpertId || resolvedXpertId || xpertId,
    organizationId,
  ]);
  const [projectConversationRequest, setProjectConversationRequest] =
    React.useState<{
      binding: string;
      request: ProjectConversationRequest;
    } | null>(null);
  const activeProjectId =
    projectSelection?.mode === 'existing' ? projectSelection.projectId : null;
  const [scopedInitialThread, setScopedInitialThread] = React.useState<
    string | null
  >(options?.initialThread ?? null);
  const lastConfiguredSelectionRef = React.useRef(configuredSelectionKey);
  const lastConfiguredInitialThreadRef = React.useRef<string | null>(
    options?.initialThread ?? null,
  );
  const [creationNavigation, setCreationNavigation] =
    React.useState<ProjectCreationNavigation>();
  const [creationRevision, setCreationRevision] = React.useState(0);
  const creationSequence = React.useRef(0);
  const runtimeKey =
    navigation.revision ??
    (creationRevision ? `project-create:${creationRevision}` : 'host');
  React.useEffect(() => {
    setCreationNavigation(undefined);
  }, [projectBinding]);
  React.useEffect(() => {
    if (options?.initialThread) setCreationNavigation(undefined);
  }, [options?.initialThread]);
  React.useEffect(() => {
    if (configuredSelection?.mode === 'existing')
      setCreationNavigation(undefined);
  }, [configuredSelectionKey, configuredSelection?.mode]);
  const [workbenchRequestContext, setWorkbenchRequestContext] = React.useState<
    Record<string, unknown>
  >({});
  const handleWorkbenchRequestContextChange = React.useCallback(
    (context: Record<string, unknown>) => {
      setWorkbenchRequestContext(context);
    },
    [],
  );

  React.useEffect(() => {
    if (!locale) return;
    setLanguage(locale);
  }, [locale]);

  React.useEffect(() => {
    if (configuredSelectionKey === lastConfiguredSelectionRef.current) return;
    lastConfiguredSelectionRef.current = configuredSelectionKey;
    setProjectSelection(configuredSelection);
    const nextProjectId =
      configuredSelection?.mode === 'existing'
        ? configuredSelection.projectId
        : null;
    setProjectConversationRequest((current) =>
      current?.request.projectId === nextProjectId ? current : null,
    );
    setScopedInitialThread(
      options?.initialThread !== lastConfiguredInitialThreadRef.current
        ? (options?.initialThread ?? null)
        : null,
    );
    setWorkbenchRequestContext({});
  }, [configuredSelectionKey, configuredSelection, options?.initialThread]);

  React.useEffect(() => {
    const nextInitialThread = options?.initialThread ?? null;
    if (nextInitialThread === lastConfiguredInitialThreadRef.current) return;
    lastConfiguredInitialThreadRef.current = nextInitialThread;
    setScopedInitialThread(nextInitialThread);
    if (nextInitialThread) setProjectConversationRequest(null);
  }, [options?.initialThread]);

  const handleProjectChange = React.useCallback<
    NonNullable<ChatProps['onProjectChange']>
  >(
    (projectId, selection, navigation) => {
      const nextProjectId = projectId?.trim() || null;
      const nextSelection =
        selection ??
        (nextProjectId
          ? { mode: 'existing' as const, projectId: nextProjectId }
          : { mode: 'none' as const });
      setCreationNavigation(undefined);
      setProjectSelection(nextSelection);
      setProjectConversationRequest(
        navigation?.resumeLatestConversation
          ? { binding: projectBinding, request: { projectId: nextProjectId } }
          : null,
      );
      setScopedInitialThread(null);
      setWorkbenchRequestContext({});
      sendEvent('public_event', [
        'project.change',
        { projectId: nextProjectId, selection: nextSelection },
      ]);
    },
    [sendEvent, projectBinding],
  );
  const handleProjectEntry = React.useCallback(
    (entry: ProjectCreationEntry, selection: ProjectSelection) => {
      const id = ++creationSequence.current;
      setProjectSelection(selection);
      setProjectConversationRequest(null);
      setScopedInitialThread(null);
      setWorkbenchRequestContext({});
      setCreationRevision(id);
      setCreationNavigation({ id, entry });
    },
    [],
  );
  const handleConnectorsChange = React.useCallback(
    (connectorBindingIds: string[]) => {
      sendEvent('public_event', ['connectors.change', { connectorBindingIds }]);
    },
    [sendEvent],
  );

  // Start the surface download on the first render. The provider outside
  // Suspense can restore this thread while the renderers are still loading.
  const surface = (
    <React.Suspense fallback={null}>
      <AppSurface
        chatKey={JSON.stringify([
          runtimeKey,
          activeProjectId,
          projectSelection?.mode,
        ])}
        chatProps={{
          className: 'flex-1',
          clientSecret: apiKey,
          refreshClientSecret: getClientSecret,
          options: activeOptions,
          isClientSecretInitializing,
          projectSelection: navigation.session ? undefined : projectSelection,
          activeProjectId: navigation.session
            ? (navigation.session.projectId ?? undefined)
            : (activeProjectId ?? undefined),
          projectsEnabled:
            projectsEnabled &&
            (!navigation.session || Boolean(navigation.session.projectId)),
          connectorsEnabled,
          onProjectChange: handleProjectChange,
          creationEnabled: projectCreationEnabled && !navigation.session,
          onProjectEntry: handleProjectEntry,
          onConnectorsChange: handleConnectorsChange,
        }}
        shellProps={{
          options: activeOptions,
          locale: requestLocale,
          onRequestContextChange: handleWorkbenchRequestContextChange,
          onNavigate: navigation.navigate,
          initialNavigation: activeOptions?.group
            ? undefined
            : navigation.request,
          projectCreation:
            activeOptions?.group || navigation.session
              ? undefined
              : creationNavigation,
          initializing: isClientSecretInitializing,
        }}
        workbenchEnabled={workbenchEnabled}
      />
    </React.Suspense>
  );

  return (
    <ThemeProvider theme={theme}>
      <div className="flex h-screen">
        {activeOptions?.group ? (
          surface
        ) : (
          <StreamProvider
            agentTranscripts={
              options?.workbench?.externalAssistants?.enabled !== false
            }
            runtimeKey={runtimeKey}
            threadStateMode={
              isParentAvailable || navigation.session ? 'memory' : 'url'
            }
            apiKey={apiKey}
            organizationId={
              navigation.session?.organizationId ?? organizationId
            }
            getClientSecret={navigation.refresh ?? getClientSecret}
            apiUrl={options?.api.apiUrl || apiUrl}
            xpertId={
              navigation.session?.assistantId ||
              options?.api.xpertId ||
              resolvedXpertId ||
              xpertId
            }
            projectId={
              navigation.session
                ? (navigation.session.projectId ?? undefined)
                : (activeProjectId ?? undefined)
            }
            projectSelection={navigation.session ? undefined : projectSelection}
            projectConversationRequest={
              !navigation.session &&
              projectConversationRequest?.binding === projectBinding
                ? projectConversationRequest.request
                : null
            }
            initialThread={
              navigation.session
                ? navigation.session.threadId
                : scopedInitialThread
            }
            locale={requestLocale}
            resumeContext={
              navigation.session ? undefined : options?.request?.context
            }
            additionalContext={
              workbenchEnabled ? workbenchRequestContext : undefined
            }
          >
            {surface}
          </StreamProvider>
        )}
      </div>
    </ThemeProvider>
  );
}

export default App;
