import {
  fireEvent,
  render,
  screen,
  waitFor,
  act,
} from '@testing-library/react';
import { describe, it, expect, vi } from 'vitest';
import type { ChatKitOptions } from '@xpert-ai/chatkit-types';
import { initI18n } from '../../i18n';
import {
  Chat,
  setupChatTest,
  baseChatOptions,
  mocks,
  setComposerText,
} from './testing/chat-fixture';
import {
  WorkbenchChatProvider,
  useWorkbenchChat,
} from '../../workbench/floating-chat/context';

function Controls() {
  const chat = useWorkbenchChat();
  if (!chat) throw new Error('Missing workbench context');
  return (
    <>
      <output data-testid="completion-summary">
        {chat.completion?.summary}
      </output>
      <button onClick={() => chat.setMode('expanded')}>Expand fixture</button>
      <button onClick={() => chat.setMode('compact')}>Compact fixture</button>
      <button onClick={() => chat.setMode('minimized')}>
        Minimize fixture
      </button>
    </>
  );
}
function Tree({
  floating = true,
  side = false,
  options,
}: {
  floating?: boolean;
  side?: boolean;
  options?: ChatKitOptions;
}) {
  return (
    <WorkbenchChatProvider scope="conversation" floating={floating}>
      <Controls />
      <Chat
        surface={side ? 'side' : 'main'}
        clientSecret="secret"
        options={{
          ...baseChatOptions,
          header: { character: { enabled: false } },
          ...options,
        }}
      />
    </WorkbenchChatProvider>
  );
}
function setupTaskSummaryFloatingFixture() {
  const geometry = {
    viewportWidth: 1600,
    chatColumnWidth: 1200,
    headerHeight: 60,
  };
  const defaultRect = HTMLElement.prototype.getBoundingClientRect;
  const rectSpy = vi
    .spyOn(HTMLElement.prototype, 'getBoundingClientRect')
    .mockImplementation(function (this: HTMLElement) {
      if (this.hasAttribute('data-chatkit-root')) {
        return {
          x: 0,
          y: 0,
          left: 0,
          top: 0,
          width: geometry.viewportWidth,
          height: 900,
          right: geometry.viewportWidth,
          bottom: 900,
          toJSON: () => ({}),
        };
      }
      if (this.dataset.slot === 'chatkit-chat-column-anchor') {
        const hidden = Boolean(this.closest('[hidden]'));
        const width = hidden ? 0 : geometry.chatColumnWidth;
        const height = hidden ? 0 : geometry.headerHeight;
        return {
          x: 0,
          y: 0,
          left: 0,
          top: 0,
          width,
          height,
          right: width,
          bottom: height,
          toJSON: () => ({}),
        };
      }
      return defaultRect.call(this);
    });

  const conversations = mocks.stream.client.conversations as Record<
    string,
    unknown
  >;
  const previousGet = conversations.get;
  const previousGetTaskSummary = conversations.getTaskSummary;
  conversations.get = vi.fn().mockResolvedValue(null);
  conversations.getTaskSummary = vi.fn((conversationId: string) =>
    Promise.resolve({
      version: 1 as const,
      conversationId,
      threadId: 'thread-1',
      task: {},
      outputs: { items: [], total: 0 },
      sources: { items: [], total: 0 },
      agents: { items: [], total: 0 },
      pending: { items: [], total: 0 },
      updatedAt: '2026-12-11T00:00:00.000Z',
    }),
  );

  mocks.stream.threadId = 'thread-1';
  mocks.stream.conversationId = 'conversation-1';
  const taskSummaryOptions: ChatKitOptions = {
    ...baseChatOptions,
    header: { character: { enabled: false } },
    taskSummary: { enabled: true },
  };

  return {
    taskSummaryOptions,
    cleanup() {
      rectSpy.mockRestore();
      conversations.get = previousGet;
      conversations.getTaskSummary = previousGetTaskSummary;
    },
  };
}

describe('Chat floating presentation', () => {
  setupChatTest();
  it('publishes the actual completed reply to the workbench after streaming finishes', async () => {
    initI18n();
    mocks.stream.activeRunId = 'run-1';
    mocks.stream.isLoading = true;
    mocks.stream.messages = [
      {
        id: 'answer',
        type: 'ai',
        executionId: 'run-1',
        status: 'running',
        content: 'Preparing reply',
      },
    ];
    const result = render(<Tree />);
    expect(screen.getByTestId('completion-summary')).toBeEmptyDOMElement();
    mocks.stream.isLoading = false;
    mocks.stream.messages = [
      {
        ...mocks.stream.messages[0],
        status: 'success',
        content: '**Finished** the document',
      },
    ];
    result.rerender(<Tree />);
    await waitFor(() =>
      expect(screen.getByTestId('completion-summary')).toHaveTextContent(
        'Finished the document',
      ),
    );
    fireEvent.click(screen.getByText('Expand fixture'));
    expect(screen.getByTestId('completion-summary')).toBeEmptyDOMElement();
  });
  it('shows run activity only in the fullscreen main composer and preserves its draft', async () => {
    initI18n();
    mocks.stream.isLoading = true;
    mocks.stream.activeRunId = 'run-1';
    const result = render(<Tree />);
    const input = screen.getByRole('textbox');
    expect(input).toHaveAttribute(
      'data-placeholder',
      'workbench.floatingChat.processingElapsed',
    );
    setComposerText(input, 'Keep this draft');
    fireEvent.click(screen.getByText('Expand fixture'));
    expect(screen.getByRole('textbox')).toBe(input);
    expect(input).toHaveTextContent('Keep this draft');
    result.rerender(<Tree floating={false} />);
    expect(input).not.toHaveAttribute(
      'data-placeholder',
      'workbench.floatingChat.processingElapsed',
    );
    result.rerender(<Tree side />);
    expect(input).not.toHaveAttribute(
      'data-placeholder',
      'workbench.floatingChat.processingElapsed',
    );
    mocks.stream.isLoading = false;
    result.rerender(<Tree />);
    expect(input).not.toHaveAttribute(
      'data-placeholder',
      'workbench.floatingChat.processingElapsed',
    );
    expect(input).toHaveTextContent('Keep this draft');
    await act(async () => undefined);
  });
  it('retains the actual composer and transcript through mode changes and normal presentation', async () => {
    mocks.stream.messages = [
      { id: 'user-1', type: 'human', content: 'Existing conversation message' },
    ];
    const result = render(<Tree />);
    const input = screen.getByRole('textbox');
    setComposerText(input, 'Unsent draft');
    const transcript = result.container.querySelector(
      '[data-slot="chatkit-chat-content"]',
    );
    if (!transcript) throw new Error('Missing transcript');
    expect(transcript).toHaveAttribute('hidden');
    fireEvent.compositionStart(input);
    fireEvent.click(screen.getByText('Expand fixture'));
    expect(
      result.container.querySelector('[data-slot="chatkit-chat-content"]'),
    ).toBe(transcript);
    expect(transcript).not.toHaveAttribute('hidden');
    expect(screen.getByRole('textbox')).toBe(input);
    expect(input).toHaveTextContent('Unsent draft');
    fireEvent.compositionEnd(input);
    fireEvent.click(screen.getByText('Minimize fixture'));
    fireEvent.click(screen.getByText('Compact fixture'));
    result.rerender(<Tree floating={false} />);
    expect(screen.getByRole('textbox')).toBe(input);
    expect(input).toHaveTextContent('Unsent draft');
    expect(transcript).not.toHaveAttribute('hidden');
    await waitFor(() => expect(mocks.stream.submit).not.toHaveBeenCalled());
  });

  it('does not apply the main conversation presentation to side chats', async () => {
    const result = render(<Tree side />);
    expect(
      result.container.querySelector('[data-chat-presentation]'),
    ).toBeNull();
    expect(
      result.container.querySelector('[data-slot="chatkit-chat-content"]'),
    ).not.toHaveAttribute('hidden');
    await act(async () => undefined);
  });

  it('preserves the reading position when hidden transcript receives more messages', async () => {
    mocks.stream.messages = [
      { id: 'user-1', type: 'human', content: 'Message' },
    ];
    const result = render(<Tree />);
    fireEvent.click(screen.getByText('Expand fixture'));
    const viewport = result.container.querySelector<HTMLElement>(
      '[data-chatkit-root]',
    );
    if (!viewport) throw new Error('Missing viewport');
    Object.defineProperties(viewport, {
      scrollHeight: { configurable: true, value: 2000 },
      clientHeight: { configurable: true, value: 500 },
    });
    viewport.scrollTop = 250;
    fireEvent.wheel(viewport, { deltaY: -20 });
    fireEvent.scroll(viewport);
    fireEvent.click(screen.getByText('Compact fixture'));
    viewport.scrollTop = 0;
    fireEvent.scroll(viewport);
    mocks.stream.messages = [
      ...mocks.stream.messages,
      { id: 'user-2', type: 'human', content: 'More output' },
    ];
    result.rerender(<Tree />);
    await act(async () => undefined);
    fireEvent.click(screen.getByText('Expand fixture'));
    expect(viewport.scrollTop).toBe(250);
  });

  it('closes docked task summary and unmounts its trigger without leaving a stray popover when entering floating expanded mode, and restores both on return', async () => {
    const fixture = setupTaskSummaryFloatingFixture();
    try {
      const result = render(
        <Tree floating={false} options={fixture.taskSummaryOptions} />,
      );

      await waitFor(() => {
        expect(
          result.container.querySelector('[data-task-summary-layout="docked"]'),
        ).toBeInTheDocument();
        expect(
          result.container.querySelector('[data-slot="task-summary-trigger"]'),
        ).toBeInTheDocument();
        expect(
          result.container.querySelector('[data-slot="task-summary-panel"]'),
        ).toBeInTheDocument();
      });

      // Switch into floating expanded presentation (simulating Workbench floating panel)
      fireEvent.click(screen.getByText('Expand fixture'));
      result.rerender(
        <Tree floating={true} options={fixture.taskSummaryOptions} />,
      );

      await waitFor(() => {
        expect(
          result.container.querySelector(
            '[data-task-summary-layout="popover"]',
          ),
        ).toBeInTheDocument();
      });
      expect(
        result.container.querySelector('[data-slot="task-summary-trigger"]'),
      ).not.toBeInTheDocument();
      expect(
        result.container.querySelector('[data-slot="task-summary-panel"]'),
      ).not.toBeInTheDocument();
      expect(
        document.querySelector('[data-slot="task-summary-popover"]'),
      ).not.toBeInTheDocument();

      // Switch back to wide normal presentation -> trigger and docked panel are restored
      result.rerender(
        <Tree floating={false} options={fixture.taskSummaryOptions} />,
      );

      await waitFor(() => {
        expect(
          result.container.querySelector('[data-task-summary-layout="docked"]'),
        ).toBeInTheDocument();
        expect(
          result.container.querySelector('[data-slot="task-summary-trigger"]'),
        ).toBeInTheDocument();
        expect(
          result.container.querySelector('[data-slot="task-summary-panel"]'),
        ).toBeInTheDocument();
      });
    } finally {
      fixture.cleanup();
    }
  });

  it('keeps task summary trigger, panel, and popover unmounted across floating compact and expanded modes and restores them in normal presentation', async () => {
    const fixture = setupTaskSummaryFloatingFixture();
    try {
      const result = render(
        <Tree floating={true} options={fixture.taskSummaryOptions} />,
      );

      await waitFor(() => {
        expect(
          result.container.querySelector('[data-chat-presentation="compact"]'),
        ).toBeInTheDocument();
      });
      expect(
        result.container.querySelector('[data-slot="task-summary-trigger"]'),
      ).not.toBeInTheDocument();
      expect(
        result.container.querySelector('[data-slot="task-summary-panel"]'),
      ).not.toBeInTheDocument();
      expect(
        document.querySelector('[data-slot="task-summary-popover"]'),
      ).not.toBeInTheDocument();

      // Toggle compact -> expanded -> compact while staying floating
      fireEvent.click(screen.getByText('Expand fixture'));
      await waitFor(() => {
        expect(
          result.container.querySelector('[data-chat-presentation="expanded"]'),
        ).toBeInTheDocument();
      });
      expect(
        result.container.querySelector('[data-slot="task-summary-trigger"]'),
      ).not.toBeInTheDocument();
      expect(
        result.container.querySelector('[data-slot="task-summary-panel"]'),
      ).not.toBeInTheDocument();
      expect(
        document.querySelector('[data-slot="task-summary-popover"]'),
      ).not.toBeInTheDocument();

      fireEvent.click(screen.getByText('Compact fixture'));
      await waitFor(() => {
        expect(
          result.container.querySelector('[data-chat-presentation="compact"]'),
        ).toBeInTheDocument();
      });
      expect(
        result.container.querySelector('[data-slot="task-summary-trigger"]'),
      ).not.toBeInTheDocument();
      expect(
        result.container.querySelector('[data-slot="task-summary-panel"]'),
      ).not.toBeInTheDocument();
      expect(
        document.querySelector('[data-slot="task-summary-popover"]'),
      ).not.toBeInTheDocument();

      // Return to wide normal presentation -> trigger and docked panel appear
      result.rerender(
        <Tree floating={false} options={fixture.taskSummaryOptions} />,
      );

      await waitFor(() => {
        expect(
          result.container.querySelector('[data-task-summary-layout="docked"]'),
        ).toBeInTheDocument();
        expect(
          result.container.querySelector('[data-slot="task-summary-trigger"]'),
        ).toBeInTheDocument();
        expect(
          result.container.querySelector('[data-slot="task-summary-panel"]'),
        ).toBeInTheDocument();
      });
    } finally {
      fixture.cleanup();
    }
  });
});
