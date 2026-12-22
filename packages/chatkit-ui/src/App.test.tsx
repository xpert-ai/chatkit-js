import React from 'react';
import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
} from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { ChatKitOptions, ProjectSelection } from '@xpert-ai/chatkit-types';

import App from './App';
import { Chat } from './components/chat';
import { ProjectActionsContext } from './providers/ProjectActions';
import { StreamProvider, useStreamContext } from './providers/Stream';
import { WorkbenchShell } from './workbench/WorkbenchShell';
import { useAssistantInfo } from './hooks/useAssistantInfo';

vi.mock('@xpert-ai/a2ui-react', () => ({
  A2UIProvider: ({ children }: { children: React.ReactNode }) => (
    <div>{children}</div>
  ),
}));

const projectMocks = vi.hoisted(() => {
  const typeEntry = vi.fn();
  const getAssistant = vi.fn();
  return {
    typeEntry,
    getAssistant,
    apiKey: '',
    profileRenders: [] as Array<string | undefined>,
    client: { projects: { typeEntry }, assistants: { get: getAssistant } },
  };
});

vi.mock('./i18n/useChatkitTranslation', () => ({
  useChatkitTranslation: () => ({ t: (key: string) => key }),
}));
vi.mock('./workbench/context', () => ({
  useWorkbench: () => ({ enabled: true }),
}));

const parentMessengerMocks = vi.hoisted(() => ({
  isParentAvailable: true,
  sendCommand: vi.fn(),
  sendEvent: vi.fn(),
}));

vi.mock('./components/chat', () => ({
  Chat: vi.fn(
    ({
      onProjectChange,
      onProjectCreate,
      onProjectTypeCreate,
      onConnectorsChange,
    }: {
      onProjectChange?: (
        projectId: string | null,
        selection?: ProjectSelection,
        navigation?: { resumeLatestConversation: boolean },
      ) => void;
      onProjectCreate?: (name: string) => void;
      onProjectTypeCreate?: (type: {
        applicationKey: string;
        projectTypeKey: string;
      }) => void;
      onConnectorsChange?: (connectorBindingIds: string[]) => void;
    }) => {
      const [draft, setDraft] = React.useState('');
      const stream = useStreamContext();
      const assistant = useAssistantInfo(
        projectMocks.apiKey ? stream.client : null,
        stream.assistantId,
      );
      projectMocks.profileRenders.push(assistant?.name);
      return (
        <div data-testid="chat">
          <button
            data-testid="create-entity-project"
            onClick={() =>
              onProjectTypeCreate?.({
                applicationKey: 'bid',
                projectTypeKey: 'bid',
              })
            }
          />
          <input
            data-testid="chat-draft"
            value={draft}
            onChange={(event) => setDraft(event.target.value)}
          />
          <button
            type="button"
            data-testid="auto-new-project"
            onClick={() => onProjectChange?.(null, { mode: 'auto-new' })}
          />
          <button
            type="button"
            data-testid="select-project"
            onClick={() =>
              onProjectChange?.('project-2', undefined, {
                resumeLatestConversation: true,
              })
            }
          />
          <button
            type="button"
            data-testid="select-connectors"
            onClick={() => onConnectorsChange?.(['binding-1', 'binding-2'])}
          />
          <button
            type="button"
            data-testid="clear-project"
            onClick={() =>
              onProjectChange?.(null, undefined, {
                resumeLatestConversation: true,
              })
            }
          />
          <button
            type="button"
            data-testid="new-conversation"
            onClick={() =>
              onProjectChange?.('project-2', {
                mode: 'existing',
                projectId: 'project-2',
              })
            }
          />
          <button
            type="button"
            data-testid="create-project"
            onClick={() => onProjectCreate?.('Launch project')}
          />
        </div>
      );
    },
  ),
}));

vi.mock('./providers/Stream', () => ({
  useStreamContext: () => ({
    client: projectMocks.client,
    assistantId: 'xpert-1',
    organizationId: 'org-1',
    apiUrl: '/api/ai',
    apiKey: projectMocks.apiKey,
  }),
  StreamProvider: vi.fn(({ children }: { children: React.ReactNode }) => (
    <ProjectActionsContext.Provider
      value={(action) =>
        Boolean(projectMocks.apiKey) && action === 'project.create'
      }
    >
      <div data-testid="stream-provider">{children}</div>
    </ProjectActionsContext.Provider>
  )),
}));

vi.mock('./providers/Theme', () => ({
  ThemeProvider: ({ children }: { children: React.ReactNode }) => (
    <div>{children}</div>
  ),
}));

vi.mock('./workbench/WorkbenchShell', () => ({
  WorkbenchShell: vi.fn(({ children }: { children: React.ReactNode }) => (
    <div data-testid="workbench-shell">{children}</div>
  )),
}));

vi.mock('./components/group/GroupConversationProvider', () => ({
  GroupConversationProvider: ({ children }: { children: React.ReactNode }) => (
    <div data-testid="group-provider">{children}</div>
  ),
}));

vi.mock('./hooks/useParentMessenger', () => ({
  useParentMessenger: () => ({
    isParentAvailable: parentMessengerMocks.isParentAvailable,
    sendCommand: parentMessengerMocks.sendCommand,
    sendEvent: parentMessengerMocks.sendEvent,
  }),
}));

vi.mock('./i18n', () => ({
  getLanguage: () => 'en',
  setLanguage: vi.fn(),
}));

const options = {
  api: {
    apiUrl: '/api/ai',
    xpertId: 'xpert-1',
    projectId: 'project-1',
    getClientSecret: async () => 'secret',
  },
  composer: {
    projects: { enabled: true },
    connectors: { enabled: true },
  },
} satisfies ChatKitOptions;

async function renderApp(ui: React.ReactElement) {
  const result = render(ui);
  await screen.findByTestId('chat');
  return result;
}

describe('App', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    projectMocks.apiKey = '';
    projectMocks.getAssistant.mockReset().mockResolvedValue(null);
    projectMocks.profileRenders.length = 0;
    parentMessengerMocks.isParentAvailable = true;
  });

  it('keeps group chat outside the private project creation runtime', async () => {
    await renderApp(
      <App
        clientSecret="secret"
        options={{ ...options, group: { id: 'group-1' } }}
      />,
    );
    expect(screen.getByTestId('group-provider')).toBeInTheDocument();
    expect(screen.getByTestId('chat')).toBeInTheDocument();
    expect(StreamProvider).not.toHaveBeenCalled();
    expect(
      vi.mocked(Chat).mock.calls.at(-1)?.[0].onProjectTypeCreate,
    ).toBeUndefined();
  });

  it('renders the chat shell while the parent client secret is initializing', async () => {
    await renderApp(
      <App clientSecret="" options={options} isClientSecretInitializing />,
    );

    expect(screen.getByTestId('stream-provider')).toBeInTheDocument();
    expect(screen.getByTestId('chat')).toBeInTheDocument();
    expect(screen.getByTestId('workbench-shell')).toBeInTheDocument();
    expect(StreamProvider).toHaveBeenCalledWith(
      expect.objectContaining({
        apiKey: undefined,
        apiUrl: '/api/ai',
        xpertId: 'xpert-1',
        projectId: 'project-1',
      }),
      undefined,
    );
    expect(Chat).toHaveBeenCalledWith(
      expect.objectContaining({
        clientSecret: undefined,
        isClientSecretInitializing: true,
      }),
      undefined,
    );
  });

  it('mounts the StreamProvider once a client secret is available', async () => {
    await renderApp(
      <App
        clientSecret="secret"
        organizationId="org-1"
        options={options}
        isClientSecretInitializing
      />,
    );

    expect(screen.getByTestId('stream-provider')).toBeInTheDocument();
    expect(screen.getByTestId('chat')).toBeInTheDocument();
    expect(StreamProvider).toHaveBeenCalledWith(
      expect.objectContaining({
        apiKey: 'secret',
        organizationId: 'org-1',
        apiUrl: '/api/ai',
        xpertId: 'xpert-1',
        projectId: 'project-1',
      }),
      undefined,
    );
  });

  it('mounts the workbench shell for native external assistants by default', async () => {
    const { rerender } = await renderApp(
      <App clientSecret="secret" options={options} />,
    );
    expect(screen.getByTestId('workbench-shell')).toBeInTheDocument();
    rerender(
      <App
        clientSecret="secret"
        options={{
          ...options,
          workbench: { externalAssistants: { enabled: false } },
        }}
      />,
    );
    expect(screen.queryByTestId('workbench-shell')).not.toBeInTheDocument();
    expect(screen.getByTestId('chat')).toBeInTheDocument();
  });

  it('mounts the workbench shell when remote views are enabled', async () => {
    await renderApp(
      <App
        clientSecret="secret"
        options={{
          ...options,
          workbench: { enabled: true },
        }}
      />,
    );

    expect(screen.getByTestId('workbench-shell')).toBeInTheDocument();
    expect(screen.getByTestId('chat')).toBeInTheDocument();
  });

  it('keeps project and connector controls disabled for custom APIs by default', async () => {
    const customOptions = {
      api: {
        url: '/chatkit',
        domainKey: 'domain-key',
        apiUrl: 'https://api.example.com/api/ai',
      },
    } satisfies ChatKitOptions;

    await renderApp(<App clientSecret="secret" options={customOptions} />);

    expect(StreamProvider).toHaveBeenLastCalledWith(
      expect.objectContaining({ projectId: undefined }),
      undefined,
    );
    expect(Chat).toHaveBeenLastCalledWith(
      expect.objectContaining({
        activeProjectId: undefined,
        projectsEnabled: false,
        connectorsEnabled: false,
      }),
      undefined,
    );
  });

  it('switches hosted project scope once and does not restore a stale configured id', async () => {
    const scopedOptions = {
      ...options,
      initialThread: 'thread-1',
    } satisfies ChatKitOptions;
    const { rerender } = await renderApp(
      <App clientSecret="secret" options={scopedOptions} />,
    );

    fireEvent.change(screen.getByTestId('chat-draft'), {
      target: { value: 'unsent draft' },
    });
    fireEvent.click(screen.getByTestId('select-project'));

    // Reset the composer with the chat scope while Assistant-owned Views remain mounted.
    expect(screen.getByTestId('chat-draft')).toHaveValue('');

    expect(StreamProvider).toHaveBeenLastCalledWith(
      expect.objectContaining({
        projectId: 'project-2',
        initialThread: null,
        projectConversationRequest: { projectId: 'project-2' },
      }),
      undefined,
    );
    expect(parentMessengerMocks.sendEvent).toHaveBeenCalledTimes(1);
    expect(parentMessengerMocks.sendEvent).toHaveBeenCalledWith(
      'public_event',
      [
        'project.change',
        {
          projectId: 'project-2',
          selection: { mode: 'existing', projectId: 'project-2' },
        },
      ],
    );

    rerender(
      <App
        clientSecret="secret"
        options={{ ...scopedOptions, theme: 'dark' }}
      />,
    );

    expect(StreamProvider).toHaveBeenLastCalledWith(
      expect.objectContaining({ projectId: 'project-2' }),
      undefined,
    );
    expect(Chat).toHaveBeenLastCalledWith(
      expect.objectContaining({
        activeProjectId: 'project-2',
        projectsEnabled: true,
        connectorsEnabled: true,
      }),
      undefined,
    );

    rerender(
      <App
        clientSecret="secret"
        options={{ ...scopedOptions, initialThread: 'thread-2' }}
      />,
    );
    expect(StreamProvider).toHaveBeenLastCalledWith(
      expect.objectContaining({
        projectId: 'project-2',
        initialThread: 'thread-2',
      }),
      undefined,
    );

    rerender(
      <App
        clientSecret="secret"
        options={{
          ...scopedOptions,
          api: { ...scopedOptions.api, projectId: 'project-3' },
          initialThread: 'thread-2',
        }}
      />,
    );
    expect(StreamProvider).toHaveBeenLastCalledWith(
      expect.objectContaining({
        projectId: 'project-3',
        initialThread: null,
      }),
      undefined,
    );
    expect(parentMessengerMocks.sendEvent).toHaveBeenCalledTimes(1);
  });

  it('emits selected Connector binding ids through the public event', async () => {
    await renderApp(<App clientSecret="secret" options={options} />);

    fireEvent.click(screen.getByTestId('select-connectors'));

    expect(parentMessengerMocks.sendEvent).toHaveBeenCalledWith(
      'public_event',
      [
        'connectors.change',
        { connectorBindingIds: ['binding-1', 'binding-2'] },
      ],
    );
  });

  it('does not resume history when the user explicitly starts a new conversation', async () => {
    await renderApp(<App clientSecret="secret" options={options} />);
    fireEvent.click(screen.getByTestId('select-project'));
    expect(StreamProvider).toHaveBeenLastCalledWith(
      expect.objectContaining({
        projectConversationRequest: { projectId: 'project-2' },
      }),
      undefined,
    );
    fireEvent.click(screen.getByTestId('new-conversation'));
    expect(StreamProvider).toHaveBeenLastCalledWith(
      expect.objectContaining({
        projectId: 'project-2',
        initialThread: null,
        projectConversationRequest: null,
      }),
      undefined,
    );
  });

  it('keeps a project lookup through the host echo but lets an explicit thread win', async () => {
    const { rerender } = await renderApp(
      <App clientSecret="secret" options={options} />,
    );
    fireEvent.click(screen.getByTestId('select-project'));
    const request = vi
      .mocked(StreamProvider)
      .mock.calls.at(-1)?.[0].projectConversationRequest;
    const echoed = {
      ...options,
      api: { ...options.api, projectId: 'project-2' },
    };
    rerender(<App clientSecret="secret" options={echoed} />);
    expect(
      vi.mocked(StreamProvider).mock.calls.at(-1)?.[0]
        .projectConversationRequest,
    ).toBe(request);
    rerender(
      <App
        clientSecret="secret"
        options={{ ...echoed, initialThread: 'host-thread' }}
      />,
    );
    expect(StreamProvider).toHaveBeenLastCalledWith(
      expect.objectContaining({
        initialThread: 'host-thread',
        projectConversationRequest: null,
      }),
      undefined,
    );
  });

  it.each(['assistant', 'organization'] as const)(
    'does not reuse a project lookup after the %s changes',
    async (scope) => {
      const { rerender } = await renderApp(
        <App clientSecret="secret" organizationId="org-1" options={options} />,
      );
      fireEvent.click(screen.getByTestId('select-project'));
      rerender(
        <App
          clientSecret="secret"
          organizationId={scope === 'organization' ? 'org-2' : 'org-1'}
          options={
            scope === 'assistant'
              ? { ...options, api: { ...options.api, xpertId: 'assistant-2' } }
              : options
          }
        />,
      );
      expect(StreamProvider).toHaveBeenLastCalledWith(
        expect.objectContaining({ projectConversationRequest: null }),
        undefined,
      );
    },
  );

  it('clears an optional hosted project scope and emits the nullable public event', async () => {
    await renderApp(<App clientSecret="secret" options={options} />);

    fireEvent.click(screen.getByTestId('clear-project'));

    expect(StreamProvider).toHaveBeenLastCalledWith(
      expect.objectContaining({
        projectId: undefined,
        initialThread: null,
      }),
      undefined,
    );
    expect(Chat).toHaveBeenLastCalledWith(
      expect.objectContaining({ activeProjectId: undefined }),
      undefined,
    );
    expect(parentMessengerMocks.sendEvent).toHaveBeenCalledOnce();
    expect(parentMessengerMocks.sendEvent).toHaveBeenCalledWith(
      'public_event',
      ['project.change', { projectId: null, selection: { mode: 'none' } }],
    );
  });

  it('keeps explicit no-project across rerenders and distinguishes it from automatic creation', async () => {
    const autoOptions = {
      ...options,
      api: { ...options.api, projectId: undefined },
      composer: { projects: { enabled: true, autoNewEnabled: true } },
    } satisfies ChatKitOptions;
    const { rerender } = await renderApp(
      <App clientSecret="secret" options={autoOptions} />,
    );
    expect(StreamProvider).toHaveBeenLastCalledWith(
      expect.objectContaining({
        projectId: undefined,
        projectSelection: { mode: 'auto-new' },
      }),
      undefined,
    );
    fireEvent.click(screen.getByTestId('clear-project'));
    rerender(
      <App clientSecret="secret" options={{ ...autoOptions, theme: 'dark' }} />,
    );
    expect(StreamProvider).toHaveBeenLastCalledWith(
      expect.objectContaining({
        projectId: undefined,
        projectSelection: { mode: 'none' },
        initialThread: null,
      }),
      undefined,
    );
    expect(parentMessengerMocks.sendEvent).toHaveBeenLastCalledWith(
      'public_event',
      ['project.change', { projectId: null, selection: { mode: 'none' } }],
    );
    fireEvent.click(screen.getByTestId('auto-new-project'));
    expect(StreamProvider).toHaveBeenLastCalledWith(
      expect.objectContaining({
        projectId: undefined,
        projectSelection: { mode: 'auto-new' },
        initialThread: null,
      }),
      undefined,
    );
    expect(parentMessengerMocks.sendEvent).toHaveBeenLastCalledWith(
      'public_event',
      ['project.change', { projectId: null, selection: { mode: 'auto-new' } }],
    );
  });

  it('clears the old Project and thread when automatic creation is explicitly selected', async () => {
    const scopedOptions = { ...options, initialThread: 'existing-thread' };
    const { rerender } = await renderApp(
      <App clientSecret="secret" options={scopedOptions} />,
    );
    fireEvent.click(screen.getByTestId('auto-new-project'));
    rerender(
      <App
        clientSecret="secret"
        options={{ ...scopedOptions, theme: 'dark' }}
      />,
    );
    expect(StreamProvider).toHaveBeenLastCalledWith(
      expect.objectContaining({
        projectId: undefined,
        projectSelection: { mode: 'auto-new' },
        initialThread: null,
      }),
      undefined,
    );
  });

  it('consumes application project creation locally and opens a fresh Workbench scope', async () => {
    projectMocks.apiKey = 'secret';
    projectMocks.getAssistant.mockResolvedValue({ name: 'Bid Studio' });
    const entry = {
      kind: 'assistant',
      xpertId: 'xpert-1',
      slug: 'bid-studio',
      viewKey: 'bid.studio',
    };
    projectMocks.typeEntry.mockResolvedValue(entry);
    const scopedOptions = { ...options, initialThread: 'old-thread' };
    const { rerender } = await renderApp(
      <App clientSecret="secret" options={scopedOptions} />,
    );
    await waitFor(() =>
      expect(projectMocks.profileRenders.at(-1)).toBe('Bid Studio'),
    );
    projectMocks.profileRenders.length = 0;
    fireEvent.click(screen.getByTestId('create-entity-project'));
    await waitFor(() =>
      expect(StreamProvider).toHaveBeenLastCalledWith(
        expect.objectContaining({
          projectId: undefined,
          projectSelection: { mode: 'none' },
          initialThread: null,
          runtimeKey: 'project-create:1',
        }),
        undefined,
      ),
    );
    expect(projectMocks.typeEntry).toHaveBeenCalledWith(
      { applicationKey: 'bid', projectTypeKey: 'bid' },
      expect.objectContaining({ xpertId: 'xpert-1' }),
    );
    expect(WorkbenchShell).toHaveBeenLastCalledWith(
      expect.objectContaining({ projectCreation: { id: 1, entry } }),
      undefined,
    );
    expect(parentMessengerMocks.sendEvent).not.toHaveBeenCalled();
    // Host acknowledgements of the cleared thread must not discard pending view navigation.
    rerender(
      <App
        clientSecret="secret"
        options={{ ...scopedOptions, initialThread: null }}
      />,
    );
    expect(WorkbenchShell).toHaveBeenLastCalledWith(
      expect.objectContaining({ projectCreation: { id: 1, entry } }),
      undefined,
    );
    fireEvent.click(screen.getByTestId('create-entity-project'));
    await waitFor(() =>
      expect(StreamProvider).toHaveBeenLastCalledWith(
        expect.objectContaining({ runtimeKey: 'project-create:2' }),
        undefined,
      ),
    );
    fireEvent.click(screen.getByTestId('select-project'));
    expect(WorkbenchShell).toHaveBeenLastCalledWith(
      expect.objectContaining({ projectCreation: undefined }),
      undefined,
    );
    expect(projectMocks.profileRenders.length).toBeGreaterThan(0);
    expect(
      projectMocks.profileRenders.every((name) => name === 'Bid Studio'),
    ).toBe(true);
    expect(projectMocks.getAssistant).toHaveBeenCalledTimes(1);
  });

  it('inherits confirmation policy in Desktop and keeps new-project intent until the created Project opens', async () => {
    projectMocks.apiKey = 'secret';
    projectMocks.getAssistant.mockResolvedValue({
      name: 'Bid Studio',
      config: {
        options: {
          workspaceScope: {
            mode: 'project-required',
            onMissing: 'confirm',
          },
        },
      },
    });
    const entry = {
      kind: 'assistant',
      xpertId: 'xpert-1',
      slug: 'bid',
      viewKey: 'bid.studio',
    };
    projectMocks.typeEntry.mockResolvedValue(entry);
    const desktopOptions = {
      ...options,
      api: { ...options.api, projectId: undefined },
    };
    const { rerender } = await renderApp(
      <App clientSecret="secret" options={desktopOptions} />,
    );
    await waitFor(() =>
      expect(vi.mocked(Chat).mock.calls.at(-1)?.[0]).toMatchObject({
        projectSelection: { mode: 'auto-new' },
        options: {
          composer: {
            projects: {
              enabled: true,
              autoNewEnabled: true,
              autoNewMode: 'after-confirmation',
              allowNone: false,
            },
          },
        },
      }),
    );
    fireEvent.click(screen.getByTestId('create-entity-project'));
    await waitFor(() =>
      expect(StreamProvider).toHaveBeenLastCalledWith(
        expect.objectContaining({
          projectSelection: { mode: 'auto-new' },
          projectId: undefined,
          initialThread: null,
          runtimeKey: 'project-create:1',
        }),
        undefined,
      ),
    );
    rerender(
      <App
        clientSecret="secret"
        options={{ ...desktopOptions, initialThread: null }}
      />,
    );
    expect(vi.mocked(Chat).mock.calls.at(-1)?.[0].projectSelection).toEqual({
      mode: 'auto-new',
    });
    const shell = vi.mocked(WorkbenchShell).mock.calls.at(-1)?.[0];
    if (!shell) throw new Error('Workbench was not rendered');
    expect(shell.projectCreation).toEqual({ id: 1, entry });
    act(() =>
      shell.onNavigate?.(
        {
          assistantId: 'xpert-1',
          projectId: 'created-project',
          threadId: null,
          secret: 'project-secret',
          organizationId: 'org-1',
        },
        {
          commandKey: 'workbench.navigation.open',
          payload: {
            target: 'assistant.project',
            projectId: 'created-project',
          },
          hostType: 'agent',
          hostId: 'xpert-1',
          viewKey: 'bid.studio',
        },
      ),
    );
    await waitFor(() =>
      expect(vi.mocked(Chat).mock.calls.at(-1)?.[0]).toMatchObject({
        activeProjectId: 'created-project',
        projectsEnabled: true,
        options: { composer: { projects: { locked: true } } },
      }),
    );
    expect(
      vi.mocked(WorkbenchShell).mock.calls.at(-1)?.[0].projectCreation,
    ).toBeUndefined();
    expect(vi.mocked(StreamProvider).mock.calls.at(-1)?.[0]).toMatchObject({
      projectId: 'created-project',
      projectSelection: undefined,
    });
  });

  it('does not expose Project creation when the host disables it', async () => {
    await renderApp(
      <App
        clientSecret="secret"
        options={{
          ...options,
          composer: {
            ...options.composer,
            projects: {
              ...options.composer.projects,
              createEnabled: false,
            },
          },
        }}
      />,
    );

    fireEvent.click(screen.getByTestId('create-project'));

    expect(parentMessengerMocks.sendEvent).not.toHaveBeenCalled();
  });

  it('leaves direct Project creation inside ChatKit without a host effect', async () => {
    await renderApp(<App clientSecret="secret" options={options} />);
    expect(
      vi.mocked(Chat).mock.calls.at(-1)?.[0].onProjectCreate,
    ).toBeUndefined();
    fireEvent.click(screen.getByTestId('create-project'));
    expect(parentMessengerMocks.sendEvent).not.toHaveBeenCalled();
  });
});

describe('embedded thread state', () => {
  it('uses memory and the shared credential resolver inside the host', async () => {
    parentMessengerMocks.isParentAvailable = true;
    const getClientSecret = vi.fn().mockResolvedValue({ secret: 'cs-x-ready' });
    await renderApp(
      <App
        clientSecret=""
        options={options}
        getClientSecret={getClientSecret}
        isClientSecretInitializing
      />,
    );
    expect(StreamProvider).toHaveBeenLastCalledWith(
      expect.objectContaining({ threadStateMode: 'memory', getClientSecret }),
      undefined,
    );
  });
  it('preserves standalone URL navigation', async () => {
    parentMessengerMocks.isParentAvailable = false;
    await renderApp(<App clientSecret="cs-x-standalone" options={options} />);
    expect(StreamProvider).toHaveBeenLastCalledWith(
      expect.objectContaining({ threadStateMode: 'url' }),
      undefined,
    );
    parentMessengerMocks.isParentAvailable = true;
  });
});
