import React from 'react';
import {
  act,
  createEvent,
  fireEvent,
  render,
  screen,
  waitFor,
} from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { ChatKitOptions } from '@xpert-ai/chatkit-types';
import type { ThreadHistoryState } from '../providers/useThreadHistory';

const mocks = vi.hoisted(() => {
  const uploadFile = vi.fn();
  const getFileStatus = vi.fn();
  const fetchContextFile = vi.fn(
    async (path: string, options?: { body?: BodyInit | null }) => {
      if (path.includes('/status')) {
        return getFileStatus(path, options);
      }
      const body = options?.body;
      const file = body instanceof FormData ? body.get('file') : null;
      return uploadFile(file);
    },
  );

  return {
    uploadFile,
    getFileStatus,
    refreshThreads: vi.fn().mockResolvedValue(undefined),
    stream: {
      client: {
        threads: {
          get: vi.fn().mockResolvedValue({ operation: { tasks: [] } }),
        },
        contexts: {
          fetch: fetchContextFile,
          deleteFile: vi.fn(),
        },
        assistants: {
          get: vi.fn().mockResolvedValue(null),
          getRuntimeCapabilities: vi.fn().mockRejectedValue({ status: 404 }),
        },
        conversations: {
          search: vi.fn().mockResolvedValue({ items: [] }),
          update: vi.fn(),
          getTaskSummary: vi.fn((conversationId: string) =>
            Promise.resolve(emptyTaskSummary(conversationId)),
          ),
          listTaskSummaryItems: vi.fn(),
        },
      },
      apiUrl: 'https://api.example.com',
      assistantId: 'assistant-1',
      apiKey: 'secret',
      organizationId: undefined,
      threadId: null as string | null,
      conversationId: null as string | null,
      projectId: undefined as string | undefined,
      contextUsageByAgentKey: {},
      values: { messages: [] },
      messages: [] as Array<{
        id?: string;
        type: string;
        content: unknown;
        createdAt?: string;
        updatedAt?: string;
      }>,
      historyMessagePagination: {
        conversationId: null as string | null,
        loadedCount: 0,
        total: 0,
        hasMore: false,
        isLoadingMore: false,
      },
      historyLoad: { threadId: null, status: 'idle' } as ThreadHistoryState,
      todos: null,
      runtimeActivities: {
        sandboxServices: {
          providerId: 'sandbox-services',
          services: [],
          isRefreshing: false,
          refreshedAt: null,
          error: null as unknown,
        },
      },
      pendingFollowUps: [],
      pendingRequestUserInput: null,
      pendingHITLRequest: null,
      isLoading: false,
      isReady: true,
      error: null as unknown,
      loadThread: vi.fn(),
      loadConversationMessages: vi.fn(),
      loadMoreConversationMessages: vi.fn(),
      submit: vi.fn(),
      stop: vi.fn(),
      reset: vi.fn(),
      removePendingFollowUp: vi.fn(),
      canSendPendingFollowUpNow: vi.fn().mockReturnValue(false),
      sendPendingFollowUpNow: vi.fn(),
      promotePendingFollowUpToSteer: vi.fn(),
      submitRequestUserInput: vi.fn(),
      submitHITLDecision: vi.fn(),
      stopRuntimeActivityItem: vi.fn(),
      setThreadId: vi.fn(),
    },
  };
});

vi.mock('../providers/Stream', () => ({
  useStreamContext: () => mocks.stream,
}));

vi.mock('./composer/WorkspaceFileSelector', () => ({
  WorkspaceFileSelector: ({ projectId }: { projectId: string | null }) => (
    <div data-testid="file-selector-project">
      {projectId ?? 'assistant-workspace'}
    </div>
  ),
}));

vi.mock('../hooks/useStream', () => ({
  useStreamManager: () => ({
    stream: mocks.stream,
    streamRef: { current: mocks.stream },
    setStream: vi.fn(),
  }),
}));

vi.mock('../hooks/useThreads', () => ({
  useThreads: () => ({
    threads: [],
    deleteThread: vi.fn(),
    refreshThreads: mocks.refreshThreads,
    isLoading: false,
  }),
}));

vi.mock('../i18n/useChatkitTranslation', () => ({
  useChatkitTranslation: () => ({
    t: (key: string, options?: { defaultValue?: string }) => {
      const labels: Record<string, string> = {
        'chat.attachmentStatus.ready': 'Ready',
        'chat.referencedContentOnly': 'Referenced content',
        'composer.removeReference': 'Remove reference',
        'startScreen.greeting': 'What can I help with today?',
        'chat.scrollToBottom': 'Scroll to bottom',
        'taskSummary.open': 'Open task summary',
        'taskSummary.title': 'Task summary',
      };
      return labels[key] ?? options?.defaultValue ?? key;
    },
    i18n: {
      language: 'en-US',
    },
  }),
}));

vi.mock('../providers/Theme', () => ({
  useTheme: () => ({
    theme: {
      radius: 'soft',
    },
    isDarkMode: false,
  }),
}));

vi.mock('../hooks/useParentMessenger', () => ({
  useParentMessenger: () => undefined,
}));

vi.mock('./composer/ComposerMenu', () => ({
  ComposerMenu: () => <div data-testid="composer-menu" />,
}));

vi.mock('./composer/SendButton', () => ({
  SendButton: ({ disabled }: { disabled?: boolean }) => (
    <button type="submit" disabled={disabled}>
      send
    </button>
  ),
}));

vi.mock('./history/HistorySidebar', () => ({
  HistorySidebar: () => null,
}));

vi.mock('./composer/pending-follow-ups', () => ({
  PendingFollowUps: () => null,
}));

vi.mock('./composer/pending-todos', () => ({
  PendingTodos: () => null,
}));

vi.mock('./composer/pending-runtime-services', () => ({
  PendingRuntimeServices: () => null,
}));

vi.mock('./composer/request-user-input-panel', () => ({
  RequestUserInputPanel: () => null,
}));

vi.mock('./composer/hitl-approval-panel', () => ({
  HITLApprovalPanel: () => null,
}));

vi.mock('./thread/messages/ai', () => ({
  AssistantMessage: () => null,
  AssistantStreamingIndicator: () => null,
}));

vi.mock('./thread/MessageActions', () => ({
  MessageActions: () => null,
}));

vi.mock('./ui/chatkit-avatar', () => ({
  ChatkitAvatar: ({ label }: { label: string }) => (
    <span data-testid="assistant-avatar">{label}</span>
  ),
  extractAssistantAvatar: (assistant: { avatar?: unknown }) =>
    (assistant.avatar as { emoji?: { unified?: string } } | undefined) ?? null,
}));

vi.mock('./thread/context-usage-indicator', () => ({
  ContextUsageIndicator: () => null,
}));

vi.mock('./ui/button', () => ({
  Button: ({
    children,
    ...props
  }: React.ButtonHTMLAttributes<HTMLButtonElement>) => (
    <button type="button" {...props}>
      {children}
    </button>
  ),
}));

import { Chat } from './chat';

const baseOptions: ChatKitOptions = {
  api: {
    apiUrl: 'https://api.example.com',
    xpertId: 'assistant-1',
    getClientSecret: async () => 'secret',
  },
  composer: {
    attachments: {
      enabled: true,
    },
  },
  startScreen: {
    prompts: [
      {
        label: 'Analyze notice',
        prompt: 'Analyze this technical notice',
        icon: 'circle-question',
      },
    ],
  },
};

const taskSummaryGeometry = {
  viewportRight: 0,
  chatColumnRight: 0,
  headerHeight: 60,
};

const defaultGetBoundingClientRect =
  HTMLElement.prototype.getBoundingClientRect;
vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(
  function (this: HTMLElement) {
    if (
      this.hasAttribute('data-chatkit-root') ||
      this.dataset.slot === 'chatkit-chat-header'
    ) {
      return domRect(taskSummaryGeometry.viewportRight);
    }
    if (this.dataset.slot === 'chatkit-chat-column-anchor') {
      return domRect(
        taskSummaryGeometry.chatColumnRight,
        taskSummaryGeometry.headerHeight,
      );
    }
    return defaultGetBoundingClientRect.call(this);
  },
);

function renderChat(options: ChatKitOptions = baseOptions) {
  return render(<Chat clientSecret="secret" options={options} />);
}

function pasteLongReference(textbox: HTMLElement, text: string) {
  const pasteEvent = createEvent.paste(textbox, {
    clipboardData: {
      items: [],
      getData: (type: string) => (type === 'text/plain' ? text : ''),
    },
  });

  fireEvent(textbox, pasteEvent);
}

function setComposerText(element: HTMLElement, value: string) {
  element.textContent = value;
  const range = document.createRange();
  range.selectNodeContents(element);
  range.collapse(false);
  const selection = window.getSelection();
  selection?.removeAllRanges();
  selection?.addRange(range);
  fireEvent.input(element);
  return screen.getByRole('textbox');
}

describe('Chat start screen prompts', () => {
  beforeEach(() => {
    localStorage.clear();
    mocks.uploadFile.mockReset();
    mocks.uploadFile.mockResolvedValue({
      id: 'asset-1',
      fileId: 'asset-1',
      storageFileId: 'storage-1',
      originalName: 'notice.pdf',
      mimeType: 'application/pdf',
      size: 1024,
      status: 'ready',
      parseStatus: 'ready',
    });
    mocks.getFileStatus.mockReset();
    mocks.stream.client.contexts.fetch.mockClear();
    mocks.stream.client.assistants.get.mockReset();
    mocks.stream.client.assistants.get.mockResolvedValue(null);
    mocks.stream.client.assistants.getRuntimeCapabilities.mockClear();
    mocks.refreshThreads.mockClear();
    mocks.stream.messages = [];
    mocks.stream.threadId = null;
    mocks.stream.conversationId = null;
    mocks.stream.projectId = undefined;
    mocks.stream.historyLoad = { threadId: null, status: 'idle' };
    mocks.stream.loadThread.mockReset();
    mocks.stream.loadThread.mockResolvedValue(undefined);
    mocks.stream.pendingFollowUps = [];
    mocks.stream.pendingRequestUserInput = null;
    mocks.stream.pendingHITLRequest = null;
    mocks.stream.isLoading = false;
    mocks.stream.submit.mockClear();
    mocks.stream.submit.mockResolvedValue(undefined);
    taskSummaryGeometry.viewportRight = 0;
    taskSummaryGeometry.chatColumnRight = 0;
    taskSummaryGeometry.headerHeight = 60;
  });

  it('does not render the powered-by footer', async () => {
    const view = renderChat();

    await waitFor(() => {
      expect(
        view.container.querySelector('[data-slot="chat-footer"]'),
      ).toBeNull();
      expect(screen.queryByText('Powered by Xpert AI')).not.toBeInTheDocument();
    });
  });

  it('uses the character presentation avatar instead of duplicating it in the start screen', async () => {
    mocks.stream.client.assistants.get.mockResolvedValue({
      name: 'Claw Xpert',
      avatar: { emoji: { unified: '🦞' } },
    });
    const view = renderChat({
      ...baseOptions,
      messagePresentation: { mode: 'bubbles' },
    });

    await waitFor(() => {
      expect(screen.getByRole('heading', { name: 'Claw Xpert' })).toBeVisible();
      expect(
        view.container.querySelector('[data-slot="chatkit-start-avatar"]'),
      ).toBeInTheDocument();
      expect(
        view.container.querySelector('[data-slot="assistant-presence"]'),
      ).not.toBeInTheDocument();
      expect(screen.getAllByTestId('assistant-avatar')).toHaveLength(1);
    });

    mocks.stream.threadId = 'thread-1';
    mocks.stream.messages = [
      { id: 'message-1', type: 'human', content: '开始对话' },
    ];
    view.rerender(
      <Chat
        clientSecret="secret"
        options={{ ...baseOptions, messagePresentation: { mode: 'bubbles' } }}
      />,
    );

    await waitFor(() => {
      expect(
        view.container.querySelector('[data-slot="chatkit-start-avatar"]'),
      ).not.toBeInTheDocument();
      expect(
        view.container.querySelector('[data-slot="assistant-presence"]'),
      ).toBeInTheDocument();
      expect(screen.getAllByTestId('assistant-avatar')).toHaveLength(1);
    });
  });

  it('uses the persisted Project for file selection without clearing the draft', async () => {
    const { rerender } = renderChat();
    setComposerText(screen.getByRole('textbox'), 'Keep this follow-up');
    expect(screen.getByTestId('file-selector-project')).toHaveTextContent(
      'assistant-workspace',
    );
    mocks.stream.projectId = 'created-project';
    await act(async () => {
      rerender(<Chat clientSecret="secret" options={baseOptions} />);
    });
    expect(screen.getByTestId('file-selector-project')).toHaveTextContent(
      'created-project',
    );
    expect(screen.getByRole('textbox')).toHaveTextContent(
      'Keep this follow-up',
    );
  });

  it('shows loading history instead of the new-conversation greeting', async () => {
    mocks.stream.threadId = 'thread-1';
    mocks.stream.historyLoad = { threadId: 'thread-1', status: 'loading' };
    renderChat();
    expect(
      await screen.findByRole('status', { name: 'chat.loadingThread' }),
    ).toHaveAttribute('aria-busy', 'true');
    expect(screen.getByText('chat.loadingThread')).toHaveClass('sr-only');
    expect(
      screen.queryByRole('heading', { name: 'What can I help with today?' }),
    ).not.toBeInTheDocument();
  });

  it('shows a retry action after a history error without resending the user message', async () => {
    mocks.stream.threadId = 'thread-1';
    mocks.stream.historyLoad = {
      threadId: 'thread-1',
      status: 'error',
      error: new Error('unavailable'),
    };
    renderChat();
    fireEvent.click(
      await screen.findByRole('button', { name: 'chat.retryHistory' }),
    );
    await waitFor(() =>
      expect(mocks.stream.loadThread).toHaveBeenCalledWith('thread-1'),
    );
    expect(mocks.stream.submit).not.toHaveBeenCalled();
    expect(
      screen.queryByRole('heading', { name: 'What can I help with today?' }),
    ).not.toBeInTheDocument();
  });

  it('shows an existing empty conversation distinctly from a new one', async () => {
    mocks.stream.threadId = 'thread-1';
    mocks.stream.historyLoad = { threadId: 'thread-1', status: 'loaded' };
    renderChat();
    expect(await screen.findByText('chat.emptyHistory')).toBeInTheDocument();
    expect(
      screen.queryByRole('heading', { name: 'What can I help with today?' }),
    ).not.toBeInTheDocument();
  });

  it('fills the composer from a compact suggestion and sends the edited prompt on confirmation', async () => {
    const { container } = renderChat({
      ...baseOptions,
      startScreen: { ...baseOptions.startScreen, promptsLayout: 'list' },
    });
    const suggestion = await screen.findByRole('button', {
      name: 'Analyze notice',
    });
    const composer = container.querySelector(
      '[data-slot="chatkit-chat-composer"]',
    );
    const inputShell = container.querySelector(
      '[data-slot="composer-input-shell"]',
    );
    const content = container.querySelector(
      '[data-slot="chatkit-chat-content"]',
    );

    expect(inputShell?.nextElementSibling).toHaveAttribute(
      'data-slot',
      'starter-prompt-suggestions',
    );
    expect(composer).toContainElement(suggestion);
    expect(inputShell).not.toContainElement(suggestion);
    expect(content).not.toContainElement(suggestion);
    expect(screen.getAllByText('Analyze notice')).toHaveLength(1);

    fireEvent.click(suggestion);
    expect(screen.getByRole('textbox')).toHaveTextContent(
      'Analyze this technical notice',
    );
    expect(mocks.stream.submit).not.toHaveBeenCalled();

    setComposerText(
      screen.getByRole('textbox'),
      'Review the attached financial notice',
    );
    fireEvent.click(screen.getByRole('button', { name: 'send' }));
    await waitFor(() => expect(mocks.stream.submit).toHaveBeenCalledTimes(1));
    expect(mocks.stream.submit.mock.calls[0][0].input.input).toBe(
      'Review the attached financial notice',
    );
  });

  it('keeps attachment cards below shortcuts and the slash menu next to the input', async () => {
    const { container } = renderChat({
      ...baseOptions,
      composer: {
        ...baseOptions.composer,
        slashCommands: [
          {
            name: 'slides',
            label: 'Create slides',
            kind: 'prompt_workflow',
            workflow: { type: 'prompt_workflow' },
            action: { type: 'insert_text', template: 'Create slides {{args}}' },
          },
        ],
      },
      startScreen: { ...baseOptions.startScreen, promptsLayout: 'list' },
    });
    await screen.findByRole('button', { name: 'Analyze notice' });
    const fileInput = container.querySelector('input[type="file"]');
    if (!fileInput) throw new Error('Missing file picker');
    fireEvent.change(fileInput, {
      target: {
        files: [
          new File(['content'], 'notice.pdf', { type: 'application/pdf' }),
        ],
      },
    });
    const attachment = await screen.findByText('notice.pdf');
    pasteLongReference(screen.getByRole('textbox'), 'quoted '.repeat(900));
    const reference = screen.getByText('Pasted text');
    setComposerText(screen.getByRole('textbox'), '/');
    const palette = container.querySelector('[data-slot="slash-palette"]');
    const form = screen.getByRole('textbox').closest('form');
    const panels = container.querySelector('[data-slot="composer-before"]');
    expect(palette).toBeInTheDocument();
    expect(panels?.lastElementChild).toBe(palette);
    expect(panels?.nextElementSibling).toContainElement(form);
    const shortcut = container.querySelector(
      '[data-slot="prompt-workflow-shortcuts"]',
    );
    if (!shortcut || !palette) throw new Error('Missing composer menus');
    for (const card of [attachment, reference]) {
      expect(
        shortcut.compareDocumentPosition(card) &
          Node.DOCUMENT_POSITION_FOLLOWING,
      ).toBeTruthy();
      expect(
        card.compareDocumentPosition(palette) &
          Node.DOCUMENT_POSITION_FOLLOWING,
      ).toBeTruthy();
    }
    expect(
      form?.closest('[data-slot="composer-input-shell"]')?.nextElementSibling,
    ).toHaveAttribute('data-slot', 'starter-prompt-suggestions');
  });

  it('hides compact suggestions while sending and after the first message arrives', async () => {
    const options: ChatKitOptions = {
      ...baseOptions,
      startScreen: { ...baseOptions.startScreen, promptsLayout: 'list' },
    };
    const { rerender } = renderChat(options);
    fireEvent.click(
      await screen.findByRole('button', { name: 'Analyze notice' }),
    );
    expect(mocks.stream.submit).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: 'send' }));
    await waitFor(() => expect(mocks.stream.submit).toHaveBeenCalledTimes(1));

    mocks.stream.isLoading = true;
    rerender(<Chat clientSecret="secret" options={options} />);
    expect(screen.queryByText('Analyze notice')).not.toBeInTheDocument();

    mocks.stream.isLoading = false;
    mocks.stream.messages = [
      {
        id: 'human-1',
        type: 'human',
        content: 'Analyze this technical notice',
      },
    ];
    rerender(<Chat clientSecret="secret" options={options} />);
    expect(screen.queryByText('Analyze notice')).not.toBeInTheDocument();
  });

  it('hides compact suggestions when an existing thread is opened', async () => {
    mocks.stream.threadId = 'thread-1';
    mocks.stream.historyLoad = { threadId: 'thread-1', status: 'loaded' };
    renderChat({
      ...baseOptions,
      startScreen: { ...baseOptions.startScreen, promptsLayout: 'list' },
    });
    expect(await screen.findByText('chat.emptyHistory')).toBeInTheDocument();
    expect(screen.queryByText('Analyze notice')).not.toBeInTheDocument();
  });

  it('limits the transcript and measurement column while keeping the header full width', async () => {
    const { container } = renderChat({
      ...baseOptions,
      layout: {
        maxWidth: '960px',
      },
    });

    const columnSlots = [
      'chatkit-chat-column-anchor',
      'chatkit-chat-content',
      'chatkit-chat-composer',
    ];

    await waitFor(() => {
      for (const slot of columnSlots) {
        const element = container.querySelector<HTMLElement>(
          `[data-slot="${slot}"]`,
        );
        expect(element).toBeInTheDocument();
        expect(element).toHaveStyle({
          maxWidth:
            slot === 'chatkit-chat-composer'
              ? 'min(960px, calc(100% - var(--chatkit-composer-inline-gap, 2rem)))'
              : '960px',
        });
        expect(element).toHaveClass('mx-auto', 'w-full');
      }
    });
    const headerContainer = container.querySelector<HTMLElement>(
      '[data-slot="chatkit-chat-header-container"]',
    );
    expect(headerContainer).toHaveClass('sticky', 'w-full', 'shrink-0');
    expect(headerContainer?.style.maxWidth).toBe('');
    const header = container.querySelector<HTMLElement>(
      '[data-slot="chatkit-chat-header"]',
    );
    expect(headerContainer).toContainElement(header);
    expect(header).toHaveClass('w-full');
    expect(header?.style.maxWidth).toBe('');
    expect(
      container.querySelector('[data-slot="chatkit-chat-column-anchor"]'),
    ).toHaveAttribute('aria-hidden', 'true');
  });

  it('does not create a scroll container for the centered empty state', async () => {
    const { container } = renderChat();

    await waitFor(() => {
      const root = container.querySelector('[data-chatkit-root]');
      expect(root).toHaveClass('overflow-hidden');
      expect(root).not.toHaveClass('overflow-y-auto');
      expect(
        container.querySelector('[data-slot="chatkit-empty-layout"]'),
      ).toHaveClass('overflow-hidden');
    });
  });

  it('keeps the transcript viewport scrollable after a conversation starts', async () => {
    mocks.stream.messages = [
      { id: 'message-1', type: 'human', content: 'Earlier message' },
    ];
    const { container } = renderChat();

    await waitFor(() => {
      expect(container.querySelector('[data-chatkit-root]')).toHaveClass(
        'overflow-x-hidden',
        'overflow-y-auto',
      );
    });
  });

  it('anchors the scroll-to-bottom button above the collapsing composer content', async () => {
    mocks.stream.messages = [
      { id: 'message-1', type: 'human', content: 'Earlier message' },
    ];
    const { container } = renderChat();
    const viewport = container.querySelector<HTMLElement>(
      '[data-chatkit-root]',
    );
    expect(viewport).toBeInTheDocument();
    if (!viewport) return;

    Object.defineProperties(viewport, {
      clientHeight: { configurable: true, value: 200 },
      scrollHeight: { configurable: true, value: 1000 },
      scrollTop: { configurable: true, writable: true, value: 100 },
    });
    fireEvent.scroll(viewport);

    const button = await screen.findByRole('button', {
      name: 'Scroll to bottom',
    });
    const affordance = button.parentElement;
    const composer = container.querySelector<HTMLElement>(
      '[data-slot="chatkit-chat-composer"]',
    );
    const inputShell = container.querySelector<HTMLElement>(
      '[data-slot="composer-input-shell"]',
    );
    const content = inputShell?.querySelector('[data-slot="composer-content"]');
    const editor = inputShell?.querySelector(
      '[data-slot="composer-editor-surface"]',
    );

    expect(affordance).toHaveAttribute('data-slot', 'scroll-to-bottom');
    expect(composer).toContainElement(affordance);
    expect(inputShell).toHaveAttribute('data-layout', 'compact');
    expect(content).toHaveClass('relative');
    expect(affordance?.parentElement).toBe(content);
    expect(editor).not.toContainElement(affordance);
    expect(affordance).toHaveClass(
      'absolute',
      'top-0',
      'left-1/2',
      '-translate-x-1/2',
      '-translate-y-full',
    );
  });

  it('keeps the empty-state greeting directly above the vertically centered composer', async () => {
    const { container } = renderChat({
      ...baseOptions,
      startScreen: {
        greeting: 'What can I help with today?',
      },
    });

    await waitFor(() => {
      const content = container.querySelector<HTMLElement>(
        '[data-slot="chatkit-chat-content"]',
      );
      const composer = container.querySelector<HTMLElement>(
        '[data-slot="chatkit-chat-composer"]',
      );

      expect(content).toHaveClass('shrink-0', 'pb-0');
      expect(content).not.toHaveClass('mt-auto');
      expect(composer).toHaveClass('shrink-0');
      expect(composer).not.toHaveClass('mb-auto', 'my-auto');
      const emptyLayout = container.querySelector(
        '[data-slot="chatkit-empty-layout"]',
      );
      expect(emptyLayout).toHaveClass('min-h-full', 'justify-center');
      expect(emptyLayout).toHaveStyle({ marginTop: '-10rem' });
      expect(emptyLayout).toContainElement(content);
      expect(emptyLayout).toContainElement(composer);
      expect(content?.nextElementSibling).toBe(composer);
      const greeting = screen.getByText('What can I help with today?');
      expect(greeting.tagName).toBe('P');
      expect(greeting).toHaveClass('text-sm', 'leading-[1.5]', 'line-clamp-3');
      expect(greeting.parentElement).toHaveClass('max-w-[540px]');
    });
  });

  it('opens the docked task summary once per conversation when the right gutter fits it', async () => {
    taskSummaryGeometry.viewportRight = 1600;
    taskSummaryGeometry.chatColumnRight = 1200;
    mocks.stream.threadId = 'thread-1';
    mocks.stream.conversationId = 'conversation-1';
    const options: ChatKitOptions = {
      ...baseOptions,
      taskSummary: { enabled: true },
    };
    const view = renderChat(options);

    const panel = await waitFor(() => {
      const value = view.container.querySelector(
        '[data-slot="task-summary-panel"]',
      );
      expect(value).toBeInTheDocument();
      return value;
    });
    expect(panel?.parentElement).toHaveStyle({ top: '60px' });

    taskSummaryGeometry.headerHeight = 84;
    fireEvent(window, new Event('resize'));
    await waitFor(() =>
      expect(panel?.parentElement).toHaveStyle({ top: '84px' }),
    );

    fireEvent.click(screen.getByRole('button', { name: 'Open task summary' }));
    expect(
      view.container.querySelector('[data-slot="task-summary-panel"]'),
    ).not.toBeInTheDocument();

    view.rerender(<Chat clientSecret="secret" options={options} />);
    expect(
      view.container.querySelector('[data-slot="task-summary-panel"]'),
    ).not.toBeInTheDocument();

    taskSummaryGeometry.viewportRight = 1500;
    fireEvent(window, new Event('resize'));
    await waitFor(() =>
      expect(
        view.container.querySelector('[data-task-summary-layout="popover"]'),
      ).toBeInTheDocument(),
    );
    taskSummaryGeometry.viewportRight = 1600;
    fireEvent(window, new Event('resize'));
    await waitFor(() =>
      expect(
        view.container.querySelector('[data-task-summary-layout="docked"]'),
      ).toBeInTheDocument(),
    );
    expect(
      view.container.querySelector('[data-slot="task-summary-panel"]'),
    ).not.toBeInTheDocument();

    mocks.stream.threadId = 'thread-2';
    mocks.stream.conversationId = 'conversation-2';
    view.rerender(<Chat clientSecret="secret" options={options} />);
    await waitFor(() =>
      expect(
        view.container.querySelector('[data-slot="task-summary-panel"]'),
      ).toBeInTheDocument(),
    );
  });

  it('uses the popover when the right gutter cannot fit the task summary', async () => {
    taskSummaryGeometry.viewportRight = 1500;
    taskSummaryGeometry.chatColumnRight = 1200;
    mocks.stream.threadId = 'thread-1';
    mocks.stream.conversationId = 'conversation-1';
    const view = renderChat({
      ...baseOptions,
      layout: { maxWidth: '960px' },
      taskSummary: { enabled: true },
    });

    await waitFor(() =>
      expect(
        view.container.querySelector('[data-task-summary-layout="popover"]'),
      ).toBeInTheDocument(),
    );
    expect(
      view.container.querySelector('[data-slot="task-summary-panel"]'),
    ).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Open task summary' }));
    expect(await screen.findByRole('dialog')).toBeInTheDocument();
  });

  it('restores an automatically hidden summary when the right gutter grows again', async () => {
    taskSummaryGeometry.viewportRight = 1600;
    taskSummaryGeometry.chatColumnRight = 1200;
    mocks.stream.threadId = 'thread-1';
    mocks.stream.conversationId = 'conversation-1';
    const view = renderChat({
      ...baseOptions,
      layout: { maxWidth: '960px' },
      taskSummary: { enabled: true },
    });

    await waitFor(() =>
      expect(
        view.container.querySelector('[data-slot="task-summary-panel"]'),
      ).toBeInTheDocument(),
    );

    taskSummaryGeometry.viewportRight = 1500;
    fireEvent(window, new Event('resize'));
    await waitFor(() =>
      expect(
        view.container.querySelector('[data-slot="task-summary-panel"]'),
      ).not.toBeInTheDocument(),
    );

    taskSummaryGeometry.viewportRight = 1600;
    fireEvent(window, new Event('resize'));
    await waitFor(() =>
      expect(
        view.container.querySelector('[data-slot="task-summary-panel"]'),
      ).toBeInTheDocument(),
    );
  });

  it('lets the user attach a file after choosing a starter and sends both on confirmation', async () => {
    const { container } = renderChat();
    const fileInput = container.querySelector('input[type="file"]');
    const file = new File(['content'], 'notice.pdf', {
      type: 'application/pdf',
    });

    fireEvent.click(screen.getByRole('button', { name: 'Analyze notice' }));
    expect(screen.getByRole('textbox')).toHaveTextContent(
      'Analyze this technical notice',
    );
    expect(mocks.stream.submit).not.toHaveBeenCalled();

    fireEvent.change(fileInput as HTMLInputElement, {
      target: { files: [file] },
    });

    await waitFor(() => expect(mocks.uploadFile).toHaveBeenCalledWith(file));
    await screen.findByText('notice.pdf');

    const textbox = screen.getByRole('textbox');
    pasteLongReference(textbox, 'quoted '.repeat(900));
    expect(screen.getByText('Pasted text')).toBeInTheDocument();

    expect(mocks.stream.submit).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: 'send' }));

    await waitFor(() => expect(mocks.stream.submit).toHaveBeenCalledTimes(1));
    expect(mocks.stream.submit.mock.calls[0][0].input).toMatchObject({
      input: 'Analyze this technical notice',
      files: [
        expect.objectContaining({
          fileId: 'asset-1',
          originalName: 'notice.pdf',
        }),
      ],
      references: [
        expect.objectContaining({
          type: 'quote',
          source: 'Pasted text',
        }),
      ],
      referenceComposition: 'compose',
    });

    const optimisticValues =
      mocks.stream.submit.mock.calls[0][1].optimisticValues;
    expect(optimisticValues?.({ messages: [] })).toMatchObject({
      messages: [
        expect.objectContaining({
          type: 'human',
          content: 'Analyze this technical notice',
          submittedInput: 'Analyze this technical notice',
          fileAssets: [
            expect.objectContaining({
              fileId: 'asset-1',
              originalName: 'notice.pdf',
            }),
          ],
          references: [
            expect.objectContaining({
              type: 'quote',
              source: 'Pasted text',
            }),
          ],
          referenceComposition: 'compose',
        }),
      ],
    });
  });

  it.each([
    'Thread creation failed',
    '应用用户不能覆盖模型、环境或内部执行配置。',
  ])(
    'restores the draft, attachments, and references after rejection: %s',
    async (reason) => {
      let rejectSubmission: ((reason: unknown) => void) | undefined;
      mocks.stream.submit.mockImplementation(
        () =>
          new Promise<void>((_resolve, reject) => {
            rejectSubmission = reject;
          }),
      );
      const { container } = renderChat();
      const fileInput = container.querySelector('input[type="file"]');
      const file = new File(['content'], 'notice.pdf', {
        type: 'application/pdf',
      });

      const textbox = screen.getByRole('textbox');
      setComposerText(textbox, 'Review the notice');
      fireEvent.change(fileInput as HTMLInputElement, {
        target: { files: [file] },
      });
      await waitFor(() => expect(mocks.uploadFile).toHaveBeenCalledWith(file));
      await screen.findByText('notice.pdf');
      pasteLongReference(textbox, 'quoted '.repeat(900));
      expect(screen.getByText('Pasted text')).toBeInTheDocument();

      fireEvent.click(screen.getByRole('button', { name: 'send' }));
      await waitFor(() => expect(mocks.stream.submit).toHaveBeenCalledOnce());

      await act(async () => {
        rejectSubmission?.(Object.assign(new Error(reason), { status: 400 }));
        await Promise.resolve();
      });

      await waitFor(() =>
        expect(screen.getByRole('textbox')).toHaveTextContent(
          'Review the notice',
        ),
      );
      expect(screen.getByText('notice.pdf')).toBeInTheDocument();
      expect(screen.getByText('Pasted text')).toBeInTheDocument();
    },
  );

  it('edits a start-screen prompt into the composer without sending or clearing context', async () => {
    const { container } = renderChat();
    const textbox = screen.getByRole('textbox');
    const fileInput = container.querySelector('input[type="file"]');
    const file = new File(['content'], 'notice.pdf', {
      type: 'application/pdf',
    });

    setComposerText(textbox, 'old draft');
    expect(screen.getByRole('textbox')).toHaveTextContent('old draft');

    fireEvent.change(fileInput as HTMLInputElement, {
      target: { files: [file] },
    });
    await waitFor(() => expect(mocks.uploadFile).toHaveBeenCalledWith(file));
    await screen.findByText('notice.pdf');

    pasteLongReference(textbox, 'quoted '.repeat(900));
    expect(screen.getByText('Pasted text')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Analyze notice' }));

    expect(mocks.stream.submit).not.toHaveBeenCalled();
    await waitFor(() =>
      expect(screen.getByRole('textbox')).toHaveTextContent(
        'Analyze this technical notice',
      ),
    );
    expect(screen.queryByText('old draft')).not.toBeInTheDocument();
    expect(screen.getByText('notice.pdf')).toBeInTheDocument();
    expect(screen.getByText('Pasted text')).toBeInTheDocument();
  });
});

function emptyTaskSummary(conversationId: string) {
  return {
    version: 1 as const,
    conversationId,
    threadId: `thread-${conversationId}`,
    task: {},
    outputs: { items: [], total: 0 },
    sources: { items: [], total: 0 },
    agents: { items: [], total: 0 },
    pending: { items: [], total: 0 },
    updatedAt: '2026-07-13T00:00:00.000Z',
  };
}

function domRect(right: number, height = 0): DOMRect {
  return {
    x: 0,
    y: 0,
    width: right,
    height,
    top: 0,
    right,
    bottom: height,
    left: 0,
    toJSON: () => ({}),
  };
}
