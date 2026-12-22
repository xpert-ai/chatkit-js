import { useProjectActions } from './ProjectActions';
import React from 'react';
import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
} from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const sdkMocks = vi.hoisted(() => ({
  capabilities: vi.fn(),
  listServices: vi.fn(),
  threadsCreate: vi.fn(),
  threadsGet: vi.fn(),
  threadsDelete: vi.fn(),
  conversationsCreate: vi.fn(),
  conversationsGet: vi.fn(),
  conversationsSearchMessages: vi.fn(),
  runsStream: vi.fn(),
  runsGet: vi.fn(),
  getProject: vi.fn(),
  listProjectFiles: vi.fn(),
  listAssistantFiles: vi.fn(),
}));
const queryState = vi.hoisted(() => ({ value: null as string | null }));
const parentMessenger = vi.hoisted(() => ({
  isParentAvailable: false,
  sendCommand: vi.fn(),
  sendEvent: vi.fn(),
}));

vi.mock('@xpert-ai/xpert-sdk', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@xpert-ai/xpert-sdk')>();

  class Client {
    assistants = { getRuntimeCapabilities: sdkMocks.capabilities };
    sandbox = { listThreadServices: sdkMocks.listServices };
    threads = {
      create: sdkMocks.threadsCreate,
      get: sdkMocks.threadsGet,
      delete: sdkMocks.threadsDelete,
      async *watchActivity(
        threadId: string,
        { signal }: { signal: AbortSignal },
      ) {
        yield { version: 1, threadId, cards: [], runs: [] };
        if (!signal.aborted)
          await new Promise<void>((resolve) =>
            signal.addEventListener('abort', () => resolve(), { once: true }),
          );
      },
    };

    conversations = {
      create: sdkMocks.conversationsCreate,
      get: sdkMocks.conversationsGet,
      searchMessages: sdkMocks.conversationsSearchMessages,
    };

    runs = {
      stream: sdkMocks.runsStream,
      get: sdkMocks.runsGet,
    };
    projects = {
      listFiles: sdkMocks.listProjectFiles,
      get: sdkMocks.getProject,
    };
    xperts = { listWorkspaceFiles: sdkMocks.listAssistantFiles };
  }

  return { ...actual, Client };
});

vi.mock('nuqs', async () => {
  const react = await import('react');
  return {
    useQueryState: () => {
      const [value, setValue] = react.useState<string | null>(queryState.value);
      const setQueryValue = react.useCallback((next: string | null) => {
        queryState.value = next;
        setValue(next);
      }, []);
      return [value, setQueryValue] as const;
    },
  };
});

vi.mock('../hooks/useParentMessenger', () => ({
  useParentMessenger: () => parentMessenger,
}));

vi.mock('./Theme', () => ({ useTheme: () => ({ theme: { radius: 'soft' } }) }));

import {
  StreamProvider,
  useStreamContext,
  type StreamContextType,
} from './Stream';
import { WorkspaceFileMentionPalette } from '../components/composer/WorkspaceFileMentionPalette';
import { ProjectSelector } from '../components/composer/ProjectSelector';
import type { TChatRequestHuman } from '@xpert-ai/chatkit-types';
import { buildInjectedRequestOptions } from '../lib/request-options';
import { toQueuedSendRequest } from '../lib/follow-ups';

let latestStream: StreamContextType | null = null;

function GrantProbe() {
  const { create } = useProjectActions();
  return <span>{create ? 'can-create' : 'cannot-create'}</span>;
}

function StreamProbe() {
  latestStream = useStreamContext();
  return null;
}

function getStream() {
  if (!latestStream) {
    throw new Error('Stream context is not ready');
  }
  return latestStream;
}

function streamProvider(xpertId = 'xpert-1', projectId = 'project-1') {
  return (
    <StreamProvider
      apiKey="cs-x-test"
      apiUrl="https://api.example.test/api/ai"
      xpertId={xpertId}
      projectId={projectId}
    >
      <StreamProbe />
    </StreamProvider>
  );
}

function renderStream() {
  latestStream = null;
  return render(streamProvider());
}

function optimisticFirstMessage() {
  return {
    optimisticValues: (previous: {
      messages: StreamContextType['messages'];
    }) => ({
      messages: [
        ...previous.messages,
        { id: 'optimistic-1', type: 'human', content: 'Hello' },
      ],
    }),
  };
}

describe('first submission setup', () => {
  beforeEach(() => {
    queryState.value = null;
    sdkMocks.capabilities
      .mockReset()
      .mockResolvedValue({ skills: [], plugins: [], allowedActions: [] });
    sdkMocks.listServices.mockReset().mockResolvedValue([]);
    sdkMocks.threadsCreate.mockReset();
    sdkMocks.threadsGet.mockReset().mockResolvedValue({ status: 'idle' });
    sdkMocks.threadsDelete.mockReset();
    sdkMocks.conversationsCreate.mockReset();
    sdkMocks.conversationsGet.mockReset();
    sdkMocks.conversationsSearchMessages.mockReset();
    sdkMocks.runsStream.mockReset();
    sdkMocks.getProject.mockReset();
    sdkMocks.threadsDelete.mockResolvedValue(undefined);
    sdkMocks.conversationsGet.mockResolvedValue({
      id: 'conversation-1',
      threadId: 'thread-1',
      status: 'idle',
    });
    sdkMocks.conversationsSearchMessages.mockResolvedValue({
      items: [],
      total: 0,
    });
    sdkMocks.runsStream.mockImplementation(async function* () {
      yield* [];
    });
  });

  it('keeps the initial credential bootstrap mounted but isolates later organization changes', () => {
    let mounts = 0;
    function MountProbe() {
      React.useEffect(() => {
        mounts += 1;
      }, []);
      return <StreamProbe />;
    }
    const view = (secret: string, organizationId?: string) => (
      <StreamProvider
        apiKey={secret}
        organizationId={organizationId}
        xpertId="xpert-1"
        projectId="project-1"
      >
        <MountProbe />
      </StreamProvider>
    );
    const { rerender } = render(view(''));
    expect(mounts).toBe(1);
    rerender(view('cs-ready', 'org-1'));
    expect(mounts).toBe(1);
    rerender(view('cs-ready', 'org-2'));
    expect(mounts).toBe(2);
    rerender(view('', 'org-2'));
    expect(mounts).toBe(3);
  });

  it.each([
    {
      label: 'selected',
      bindingIds: ['github-1'],
      recommendedConnectors: undefined,
    },
    { label: 'cleared', bindingIds: [], recommendedConnectors: undefined },
    {
      label: 'still recommended',
      bindingIds: ['github-old'],
      recommendedConnectors: { bindingIds: ['github-old'] },
    },
  ])(
    'sends $label connectors in input and human state for new and subsequent requests',
    async ({ bindingIds, recommendedConnectors }) => {
      sdkMocks.threadsCreate.mockResolvedValue({
        thread_id: 'thread-1',
        metadata: { id: 'conversation-1' },
      });
      sdkMocks.conversationsCreate.mockResolvedValue({
        id: 'conversation-1',
        threadId: 'thread-1',
      });
      const humanInput: TChatRequestHuman = {
        input: 'Read my issue',
        model: 'model-1',
        planMode: true,
        runtimeCapabilities: {
          mode: 'allowlist',
          skills: { ids: ['skill-1'] },
          plugins: { nodeKeys: ['plugin-1'] },
          subAgents: { nodeKeys: ['agent-1'] },
          connectors: { bindingIds: ['github-old'] },
          recommended: {
            skills: { ids: ['recommended-skill'] },
            plugins: { nodeKeys: ['recommended-plugin'] },
            subAgents: { nodeKeys: ['recommended-agent'] },
            connectors: { bindingIds: ['github-old'] },
          },
        },
      };
      const { state } = buildInjectedRequestOptions({
        defaults: {
          state: { human: { customerId: 'customer-1' }, locale: 'en' },
        },
        humanInput,
      });
      const request = { input: humanInput, state };
      const expectedHuman = {
        ...humanInput,
        runtimeCapabilities: {
          ...humanInput.runtimeCapabilities,
          connectors: bindingIds.length ? { bindingIds } : undefined,
          recommended: {
            skills: { ids: ['recommended-skill'] },
            plugins: { nodeKeys: ['recommended-plugin'] },
            subAgents: { nodeKeys: ['recommended-agent'] },
            connectors: recommendedConnectors,
          },
        },
      };
      renderStream();
      await act(async () => {
        await getStream().setConnectorBindingIds(bindingIds);
        await getStream().submit(request, optimisticFirstMessage());
      });

      const subsequentRequests = [
        { ...request, id: 'edited-message', executionId: 'execution-1' },
        toQueuedSendRequest({
          ...request,
          id: 'queued-message',
          followUpMode: 'queue',
        }),
      ];
      for (const nextRequest of subsequentRequests) {
        await act(async () => {
          await getStream().submit(nextRequest);
        });
      }

      expect(sdkMocks.runsStream).toHaveBeenCalledTimes(3);
      for (let call = 1; call <= 3; call += 1) {
        expect(sdkMocks.runsStream).toHaveBeenNthCalledWith(
          call,
          'thread-1',
          'xpert-1',
          expect.objectContaining({
            input: expect.objectContaining({
              input: expectedHuman,
              state: {
                locale: 'en',
                human: { ...expectedHuman, customerId: 'customer-1' },
              },
            }),
          }),
        );
      }
      expect(state?.human?.runtimeCapabilities?.connectors).toEqual({
        bindingIds: ['github-old'],
      });
      expect(
        state?.human?.runtimeCapabilities?.recommended?.connectors,
      ).toEqual({
        bindingIds: ['github-old'],
      });
    },
  );

  it('shows the auto-created Project name and files during a live run without remounting the composer', async () => {
    sdkMocks.capabilities.mockResolvedValue({
      skills: [],
      plugins: [],
      allowedActions: [
        'assistant.project.directory.read',
        'project.detail.read',
        'project.create',
      ],
    });
    sdkMocks.getProject.mockResolvedValue({
      id: 'created-project',
      name: 'New tender project',
      status: 'active',
    });
    sdkMocks.threadsCreate.mockResolvedValue({
      thread_id: 'thread-1',
      metadata: { id: 'conversation-1' },
    });
    sdkMocks.conversationsCreate.mockResolvedValue({
      id: 'conversation-1',
      threadId: 'thread-1',
    });
    sdkMocks.listAssistantFiles.mockResolvedValue([]);
    sdkMocks.listProjectFiles.mockResolvedValue([
      { filePath: 'outline.md', fullPath: 'outline.md', fileType: 'md' },
    ]);
    let runSignal!: AbortSignal;
    let finish!: () => void;
    let start!: () => void;
    const started = new Promise<void>((resolve) => {
      start = resolve;
    });
    const finished = new Promise<void>((resolve) => {
      finish = resolve;
    });
    sdkMocks.runsStream.mockImplementation(
      (_threadId, _assistantId, options) => {
        runSignal = options.signal;
        return (async function* () {
          await started;
          yield {
            event: 'messages',
            data: {
              type: 'event',
              event: 'on_conversation_start',
              data: { id: 'conversation-1' },
            },
          };
          await finished;
        })();
      },
    );
    const mounted = vi.fn();
    function ComposerProbe() {
      const stream = useStreamContext();
      latestStream = stream;
      const [draft, setDraft] = React.useState('');
      React.useEffect(() => {
        mounted();
      }, []);
      return (
        <>
          <input
            aria-label="Draft"
            value={draft}
            onChange={(event) => setDraft(event.target.value)}
          />
          <WorkspaceFileMentionPalette
            client={stream.client}
            assistantId={stream.assistantId}
            projectId={stream.projectId ?? null}
            query=""
            selectedFilePaths={new Set()}
            onSelect={vi.fn()}
          />
          <ProjectSelector
            client={stream.client}
            xpertId={stream.assistantId}
            activeProjectId={stream.projectId}
            locked
          />
        </>
      );
    }
    render(
      <StreamProvider
        apiKey="cs-x-test"
        apiUrl="https://api.example.test/api/ai"
        xpertId="xpert-1"
        projectSelection={{ mode: 'auto-new' }}
      >
        <GrantProbe />
        <ComposerProbe />
      </StreamProvider>,
    );
    await screen.findByText('can-create');
    let submission!: Promise<void>;
    act(() => {
      submission = getStream().submit(
        { input: { input: 'Outline only' } },
        optimisticFirstMessage(),
      );
    });
    await waitFor(() => expect(getStream().isLoading).toBe(true));
    await waitFor(() => expect(sdkMocks.conversationsGet).toHaveBeenCalled());
    fireEvent.change(screen.getByRole('textbox', { name: 'Draft' }), {
      target: { value: 'Follow-up draft' },
    });
    sdkMocks.conversationsGet.mockResolvedValue({
      id: 'conversation-1',
      threadId: 'thread-1',
      projectId: 'created-project',
    });
    act(() => start());
    await screen.findByRole('button', { name: 'outline.md' });
    const projectName = await screen.findByText('New tender project');
    expect(
      projectName.closest('[data-slot="composer-project-locked"]'),
    ).not.toBeNull();
    expect(sdkMocks.listProjectFiles).toHaveBeenCalledWith(
      'created-project',
      expect.objectContaining({ signal: expect.any(AbortSignal) }),
    );
    expect(getStream().isLoading).toBe(true);
    expect(runSignal.aborted).toBe(false);
    expect(sdkMocks.runsStream).toHaveBeenCalledWith(
      'thread-1',
      'xpert-1',
      expect.objectContaining({
        input: expect.objectContaining({
          projectSelection: { mode: 'auto-new' },
        }),
      }),
    );
    expect(getStream().messages).toHaveLength(1);
    expect(screen.getByRole('textbox', { name: 'Draft' })).toHaveValue(
      'Follow-up draft',
    );
    expect(mounted).toHaveBeenCalledOnce();
    await act(async () => {
      finish();
      await submission;
    });
  });

  it('atomically clears the previous thread when the assistant or Project scope changes', async () => {
    const { rerender } = renderStream();

    await act(async () => {
      getStream().reset('thread-project-1', [
        { id: 'message-1', type: 'human', content: 'Project 1 secret' },
      ]);
      await getStream().setConnectorBindingIds(['connector-1']);
    });
    expect(queryState.value).toBe('thread-project-1');
    expect(getStream().messages).toHaveLength(1);

    rerender(streamProvider('xpert-2', 'project-2'));

    await waitFor(() => {
      expect(getStream().threadId).toBeNull();
      expect(getStream().messages).toEqual([]);
      expect(getStream().connectorBindingIds).toEqual([]);
    });
    expect(queryState.value).toBeNull();
  });

  it.each([
    ['none', true, 'none'],
    ['auto-new', true, 'auto-new'],
    ['auto-new', false, 'none'],
  ] as const)(
    'submits %s with creation grant %s as %s without inheriting a stale project',
    async (mode, create, expected) => {
      sdkMocks.capabilities.mockResolvedValue({
        skills: [],
        plugins: [],
        allowedActions: [
          'assistant.project.directory.read',
          ...(create ? ['project.create'] : []),
        ],
      });
      sdkMocks.threadsCreate.mockResolvedValue({
        thread_id: 'thread-1',
        metadata: { id: 'conversation-1' },
      });
      sdkMocks.conversationsCreate.mockResolvedValue({
        id: 'conversation-1',
        threadId: 'thread-1',
      });
      render(
        <StreamProvider
          apiKey="cs-x-test"
          apiUrl="https://api.example.test/api/ai"
          xpertId="xpert-1"
          projectSelection={{ mode }}
        >
          <GrantProbe />
          <StreamProbe />
        </StreamProvider>,
      );
      await waitFor(() => expect(sdkMocks.capabilities).toHaveBeenCalled());
      await screen.findByText(create ? 'can-create' : 'cannot-create');
      await act(async () => {
        await getStream().submit(
          { projectId: 'stale-project', input: { input: 'Outline only' } },
          optimisticFirstMessage(),
        );
      });
      expect(sdkMocks.runsStream).toHaveBeenCalledWith(
        'thread-1',
        'xpert-1',
        expect.objectContaining({
          input: expect.objectContaining({
            projectId: undefined,
            projectSelection: { mode: expected },
          }),
        }),
      );
    },
  );

  it('aborts an active run before replacing its assistant and Project scope', async () => {
    sdkMocks.threadsCreate.mockResolvedValue({
      thread_id: 'thread-project-1',
      metadata: { id: 'conversation-project-1' },
    });
    sdkMocks.conversationsCreate.mockResolvedValue({
      id: 'conversation-project-1',
      threadId: 'thread-project-1',
    });
    let runSignal: AbortSignal | null = null;
    sdkMocks.runsStream.mockImplementation(
      (
        _threadId: string,
        _assistantId: string,
        options: { signal: AbortSignal },
      ) => {
        runSignal = options.signal;
        return (async function* () {
          await new Promise<void>((resolve) => {
            if (options.signal.aborted) {
              resolve();
              return;
            }
            options.signal.addEventListener('abort', () => resolve(), {
              once: true,
            });
          });
          if (!options.signal.aborted) yield undefined;
        })();
      },
    );
    const { rerender } = renderStream();

    let submission!: Promise<void>;
    act(() => {
      submission = getStream().submit(
        { input: { input: 'Keep running' } },
        optimisticFirstMessage(),
      );
    });
    await waitFor(() => {
      expect(runSignal).not.toBeNull();
      expect(getStream().isLoading).toBe(true);
    });

    rerender(streamProvider('xpert-2', 'project-2'));

    await waitFor(() => {
      expect(runSignal?.aborted).toBe(true);
      expect(getStream().isLoading).toBe(false);
    });
    await act(async () => {
      await submission;
    });
  });

  it.each([
    { access: 'public', allowedActions: [] },
    { access: 'member', allowedActions: ['sandbox.service.read'] },
  ])(
    'finalizes and runs one conversation with $access action grants',
    async ({ allowedActions }) => {
      sdkMocks.capabilities.mockResolvedValue({
        skills: [],
        plugins: [],
        allowedActions,
      });
      sdkMocks.threadsCreate.mockResolvedValue({
        thread_id: 'thread-1',
        metadata: { id: 'conversation-1' },
      });
      sdkMocks.conversationsCreate.mockResolvedValue({
        id: 'conversation-1',
        threadId: 'thread-1',
      });
      renderStream();

      await act(async () => {
        await getStream().submit(
          { input: { input: 'Hello' } },
          optimisticFirstMessage(),
        );
      });

      expect(sdkMocks.conversationsCreate).toHaveBeenCalledWith(
        expect.objectContaining({
          id: 'conversation-1',
          threadId: 'thread-1',
          xpertId: 'xpert-1',
          projectId: 'project-1',
        }),
      );
      expect(sdkMocks.runsStream).toHaveBeenCalledWith(
        'thread-1',
        'xpert-1',
        expect.objectContaining({
          input: expect.objectContaining({ projectId: 'project-1' }),
        }),
      );
      expect(sdkMocks.capabilities).toHaveBeenCalled();
      if (allowedActions.length) {
        await waitFor(() =>
          expect(sdkMocks.listServices).toHaveBeenCalledWith(
            'thread-1',
            expect.any(Object),
          ),
        );
      } else {
        expect(sdkMocks.listServices).not.toHaveBeenCalled();
      }
      expect(sdkMocks.threadsDelete).not.toHaveBeenCalled();
      expect(getStream().threadId).toBe('thread-1');
      expect(getStream().conversationId).toBe('conversation-1');
      expect(getStream().isLoading).toBe(false);
      expect(getStream().error).toBeNull();
    },
  );

  it('recovers the persisted assistant message when the transport stream ends without final content', async () => {
    sdkMocks.threadsCreate.mockResolvedValue({
      thread_id: 'thread-1',
      metadata: { id: 'conversation-1' },
    });
    sdkMocks.conversationsCreate.mockResolvedValue({
      id: 'conversation-1',
      threadId: 'thread-1',
    });
    sdkMocks.conversationsSearchMessages.mockResolvedValue({
      items: [
        {
          id: 'assistant-1',
          role: 'ai',
          status: 'success',
          executionId: 'execution-1',
          content: [
            { type: 'text', text: 'Plan' },
            { type: 'text', text: 'All five steps completed' },
          ],
          createdAt: '2026-09-02T06:01:19.781Z',
          updatedAt: '2026-09-02T06:05:07.677Z',
        },
      ],
      total: 1,
    });
    renderStream();

    await act(async () => {
      await getStream().submit(
        { input: { input: 'Run the plan' } },
        optimisticFirstMessage(),
      );
    });

    expect(sdkMocks.conversationsSearchMessages).toHaveBeenCalledWith(
      'conversation-1',
      expect.objectContaining({
        where: { role: 'ai', threadId: 'thread-1' },
        limit: 1,
      }),
      { signal: expect.any(AbortSignal) },
    );
    expect(getStream().messages).toContainEqual(
      expect.objectContaining({
        id: 'assistant-1',
        status: 'success',
        content: [
          { type: 'text', text: 'Plan' },
          { type: 'text', text: 'All five steps completed' },
        ],
      }),
    );
  });

  it('recovers the persisted assistant message when the transport stream disconnects with an error', async () => {
    sdkMocks.threadsCreate.mockResolvedValue({
      thread_id: 'thread-1',
      metadata: { id: 'conversation-1' },
    });
    sdkMocks.conversationsCreate.mockResolvedValue({
      id: 'conversation-1',
      threadId: 'thread-1',
    });
    sdkMocks.conversationsSearchMessages.mockResolvedValue({
      items: [
        {
          id: 'assistant-1',
          role: 'ai',
          status: 'success',
          content: [{ type: 'text', text: 'Recovered after disconnect' }],
          createdAt: '2026-09-02T06:01:19.781Z',
          updatedAt: '2026-09-02T06:05:07.677Z',
        },
      ],
      total: 1,
    });
    sdkMocks.runsGet.mockResolvedValue({
      run_id: 'run-1',
      thread_id: 'thread-1',
      status: 'success',
      metadata: {},
    });
    sdkMocks.runsStream.mockImplementation(
      async function* (_thread, _assistant, options) {
        options.onRunCreated({ run_id: 'run-1', thread_id: 'thread-1' });
        yield* [];
        throw new Error('transport disconnected');
      },
    );
    renderStream();

    await act(async () => {
      await getStream().submit(
        { input: { input: 'Run the plan' } },
        optimisticFirstMessage(),
      );
    });

    expect(getStream().messages).toContainEqual(
      expect.objectContaining({
        id: 'assistant-1',
        content: [{ type: 'text', text: 'Recovered after disconnect' }],
      }),
    );
    expect(getStream().error).toBeNull();
  });

  it('surfaces a thread creation failure and removes the optimistic message', async () => {
    let rejectThreadCreation: ((reason: unknown) => void) | undefined;
    sdkMocks.threadsCreate.mockImplementation(
      () =>
        new Promise((_resolve, reject) => {
          rejectThreadCreation = reject;
        }),
    );
    renderStream();

    let submission!: Promise<void>;
    act(() => {
      submission = getStream().submit(
        { input: { input: 'Hello' } },
        optimisticFirstMessage(),
      );
    });

    await waitFor(() => {
      expect(getStream().isLoading).toBe(true);
      expect(getStream().messages).toHaveLength(1);
    });

    const rejection = expect(submission).rejects.toThrow(
      'Thread creation failed',
    );
    await act(async () => {
      rejectThreadCreation?.('Thread creation failed');
      await rejection;
    });

    expect(getStream().isLoading).toBe(false);
    expect(getStream().messages).toEqual([]);
    expect(getStream().error).toEqual(new Error('Thread creation failed'));
    expect(sdkMocks.conversationsCreate).not.toHaveBeenCalled();
  });

  it('reuses the thread conversation id and rolls back when finalization fails', async () => {
    sdkMocks.threadsCreate.mockResolvedValue({
      thread_id: 'thread-1',
      metadata: { id: 'conversation-1' },
    });
    let rejectConversationCreation: ((reason: Error) => void) | undefined;
    let finishThreadRollback: (() => void) | undefined;
    sdkMocks.conversationsCreate.mockImplementation(
      () =>
        new Promise((_resolve, reject) => {
          rejectConversationCreation = reject;
        }),
    );
    sdkMocks.threadsDelete.mockImplementation(
      () =>
        new Promise<void>((resolve) => {
          finishThreadRollback = resolve;
        }),
    );
    renderStream();

    let submission!: Promise<void>;
    act(() => {
      submission = getStream().submit(
        { input: { input: 'Hello' } },
        optimisticFirstMessage(),
      );
    });

    await waitFor(() => {
      expect(sdkMocks.conversationsCreate).toHaveBeenCalledWith(
        expect.objectContaining({
          id: 'conversation-1',
          threadId: 'thread-1',
          xpertId: 'xpert-1',
          projectId: 'project-1',
        }),
      );
      expect(getStream().isLoading).toBe(true);
    });

    act(() => {
      rejectConversationCreation?.(
        new Error('Conversation finalization failed'),
      );
    });
    const rejection = expect(submission).rejects.toThrow(
      'Conversation finalization failed',
    );

    await waitFor(() => {
      expect(sdkMocks.threadsDelete).toHaveBeenCalledWith('thread-1');
      expect(getStream().threadId).toBeNull();
      expect(getStream().conversationId).toBeNull();
      expect(getStream().messages).toEqual([]);
      expect(getStream().isLoading).toBe(false);
      expect(getStream().error).toEqual(
        new Error('Conversation finalization failed'),
      );
    });

    await act(async () => {
      finishThreadRollback?.();
      await rejection;
    });
  });
  it('uses an explicit existing branch from a callback captured before the branch was selected', async () => {
    renderStream();
    const submit = getStream().submit;
    await act(async () => {
      getStream().reset('edited-branch', []);
    });
    await act(async () => {
      await submit(
        { input: { input: 'Edited input' } },
        {
          threadId: 'edited-branch',
          joinExistingThread: true,
        },
      );
    });
    expect(sdkMocks.threadsCreate).not.toHaveBeenCalled();
    expect(sdkMocks.runsStream.mock.calls[0][0]).toBe('edited-branch');
    expect(getStream().threadId).toBe('edited-branch');
  });
});
