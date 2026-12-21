import React from 'react';
import { vi } from 'vitest';
import type { ChatKitOptions } from '@xpert-ai/chatkit-types';
import type { ThreadControlView } from '@xpert-ai/xpert-sdk';
import type { MessageNavigationItem } from '../../../lib/message-navigation';

const mocks = vi.hoisted(() => ({
  updateThread: vi.fn().mockResolvedValue(undefined),
  refreshThreads: vi.fn().mockResolvedValue(undefined),
  threads: [] as Array<{
    id: string;
    recordId: string;
    title: string;
    status: string;
  }>,
  stream: {
    client: {
      threads: {
        copy: vi.fn(),
        get: vi.fn(),
        getCapabilities: vi.fn(),
        getControlView: vi.fn(),
      },
      contexts: {
        fetch: vi.fn(),
        deleteFile: vi.fn(),
      },
      assistants: {
        get: vi.fn(() => new Promise(() => undefined)),
        getRuntimeCapabilities: vi.fn(() => new Promise(() => undefined)),
      },
      conversations: {
        get: vi.fn(),
        branch: vi
          .fn()
          .mockResolvedValue({
            id: 'branched-conversation',
            threadId: 'branched-thread',
          }),
        listThreads: vi.fn().mockResolvedValue([]),
        search: vi.fn().mockResolvedValue({ items: [] }),
        update: vi.fn(),
      },
    },
    apiUrl: 'https://api.example.com',
    assistantId: 'assistant-1',
    apiKey: 'secret',
    organizationId: undefined,
    threadId: 'thread-1' as string | null,
    conversationId: 'conversation-1',
    contextUsageByAgentKey: {},
    values: {
      messages: [] as Array<{
        id?: string;
        type: string;
        content: unknown;
        createdAt?: string;
        updatedAt?: string;
        inputCheckpoint?: unknown;
      }>,
    },
    messages: [] as Array<{
      id?: string;
      type: string;
      content: unknown;
      createdAt?: string;
      updatedAt?: string;
      inputCheckpoint?: unknown;
    }>,
    historyMessagePagination: {
      conversationId: null as string | null,
      loadedCount: 0,
      total: 0,
      hasMore: false,
      isLoadingMore: false,
    },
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
    isDisplayPaused: false,
    displayPause: null as { executionId: string; pauseId: string } | null,
    activeRunId: null as string | null,
    resumeDisplay: vi.fn(),
    isReady: true,
    error: null as unknown,
    loadThread: vi.fn(),
    loadConversationMessages: vi.fn(),
    loadMoreConversationMessages: vi.fn(),
    submit: vi.fn(),
    stop: vi.fn(),
    pauseRun: vi.fn(),
    resumeRun: vi.fn(),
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
}));

vi.mock('../../../providers/Stream', () => ({
  useStreamContext: () => mocks.stream,
}));

vi.mock('../../../hooks/useStream', () => ({
  useStreamManager: () => ({
    stream: mocks.stream,
    streamRef: { current: mocks.stream },
    setStream: vi.fn(),
  }),
}));

vi.mock('../../../hooks/useThreads', () => ({
  useThreads: () => ({
    threads: mocks.threads,
    updateThread: mocks.updateThread,
    deleteThread: vi.fn(),
    refreshThreads: mocks.refreshThreads,
    isLoading: false,
  }),
}));

vi.mock('../../../i18n/useChatkitTranslation', () => ({
  useChatkitTranslation: () => ({
    t: (key: string, options?: { count?: number; defaultValue?: string }) => {
      const labels: Record<string, string> = {
        'chat.title': 'Chat',
        'chat.statusOnline': 'Online',
        'chat.youLabel': 'You',
        'chat.placeholder': 'Type a message...',
        'message.reasoning': 'Reasoning',
        'message.navigation.label': 'Message navigation',
        'message.navigation.system': 'System',
        'message.navigation.tool': 'Tool',
        'message.navigation.event': 'Event',
        'message.navigation.message': 'Message',
        'message.navigation.image': 'Image',
        'message.navigation.memory': 'Memory',
        'message.navigation.widget': 'Widget',
        'message.navigation.mcpApp': 'MCP App',
        'message.navigation.attachment': 'Attachment',
        'message.navigation.reference': 'Reference',
        'message.navigation.capability': 'Capability',
        'message.navigation.moreTags': `+${options?.count ?? 0}`,
      };
      return labels[key] ?? options?.defaultValue ?? key;
    },
    i18n: { language: 'en-US' },
  }),
}));

vi.mock('../../../providers/Theme', () => ({
  useTheme: () => ({
    theme: { radius: 'soft' },
    isDarkMode: false,
  }),
}));

vi.mock('../../../hooks/useParentMessenger', () => ({
  useParentMessenger: () => undefined,
}));

vi.mock('../../thread/MessageNavigator', () => ({
  MessageNavigator: ({
    items,
    label,
  }: {
    items: MessageNavigationItem[];
    label: string;
  }) => (
    <nav aria-label={label} data-count={items.length} data-testid="message-nav">
      {items.map((item) => (
        <button key={item.id} type="button">
          {item.preview}
        </button>
      ))}
    </nav>
  ),
}));

vi.mock('../../composer/ComposerMenu', () => ({
  ComposerMenu: () => <div data-testid="composer-menu" />,
}));

vi.mock('../../history/HistorySidebar', () => ({
  HistorySidebar: () => null,
}));

vi.mock('../../composer/pending-follow-ups', () => ({
  PendingFollowUps: () => null,
}));

vi.mock('../../composer/pending-todos', () => ({
  PendingTodos: () => null,
}));

vi.mock('../../composer/pending-runtime-services', () => ({
  PendingRuntimeServices: () => null,
}));

vi.mock('../../composer/request-user-input-panel', () => ({
  RequestUserInputPanel: () => null,
}));

vi.mock('../../composer/hitl-approval-panel', () => ({
  HITLApprovalPanel: () => null,
}));

vi.mock('../../thread/messages/ai', () => ({
  AssistantMessage: ({
    isStreaming,
    collapseProcess,
  }: {
    isStreaming: boolean;
    collapseProcess?: boolean;
  }) => (
    <span
      data-testid="assistant-presentation"
      data-collapse-process={Boolean(collapseProcess)}
    >
      {isStreaming ? <span data-testid="streaming-output" /> : null}
    </span>
  ),
  AssistantStreamingIndicator: () => <span data-testid="streaming-output" />,
}));

vi.mock('../../ui/chatkit-avatar', () => ({
  ChatkitAvatar: () => null,
  extractAssistantAvatar: () => null,
}));

vi.mock('../../thread/context-usage-indicator', () => ({
  ContextUsageIndicator: () => null,
}));

import { Chat as ChatComponent } from '../../chat';

export const Chat = ChatComponent;

const baseOptions: ChatKitOptions = {
  api: {
    apiUrl: 'https://api.example.com',
    xpertId: 'assistant-1',
    getClientSecret: async () => 'secret',
  },
};

function setMessages(count = 3) {
  mocks.stream.messages = Array.from({ length: count }, (_, index) => [
    {
      id: `human-${index + 1}`,
      type: 'human',
      content: `User message ${index + 1}`,
    },
    {
      id: `assistant-${index + 1}`,
      type: 'ai',
      content: `AI message ${index + 1}`,
    },
  ]).flat();
  mocks.stream.values = { messages: mocks.stream.messages };
}

export function resetMessageNavigation() {
  localStorage.clear();
  vi.clearAllMocks();
  mocks.threads.splice(0);
  mocks.stream.threadId = 'thread-1';
  mocks.stream.isLoading = false;
  mocks.stream.error = null;
  mocks.stream.client.threads.getCapabilities
    .mockReset()
    .mockResolvedValue({ canRetry: true });
  mocks.stream.isDisplayPaused = false;
  mocks.stream.displayPause = null;
  mocks.stream.activeRunId = null;
  mocks.stream.resumeDisplay.mockReset().mockResolvedValue(undefined);
  mocks.stream.client.conversations.listThreads.mockImplementation(
    async () => [
      {
        thread_id: mocks.stream.threadId ?? 'thread-1',
        status: 'busy',
        runControl: { executionId: 'source-run', state: 'running' },
      },
    ],
  );
  mocks.stream.client.threads.get.mockReset().mockResolvedValue({
    thread_id: 'thread-1',
    status: 'busy',
    runControl: { executionId: 'source-run', state: 'running' },
  });
  mocks.stream.client.threads.getControlView
    .mockReset()
    .mockImplementation(
      async (threadId: string): Promise<ThreadControlView> => {
        const threads =
          await mocks.stream.client.conversations.listThreads(
            'conversation-1',
          );
        const thread = threads.find(
          (item: {
            thread_id: string;
            runControl?: {
              executionId?: string;
              state?: string;
              pauseId?: string;
            };
          }) => item.thread_id === threadId,
        );
        const runControl = thread?.runControl;
        const state = runControl?.state === 'paused' ? 'paused' : 'running';
        return {
          version: 1,
          threadId,
          runId:
            mocks.stream.activeRunId ??
            runControl?.executionId ??
            'source-run',
          revision: '1',
          state,
          pauseId: runControl?.pauseId,
          actions: {
            canPause: state === 'running',
            canResume: state === 'paused',
            canTerminate: state !== 'paused',
            canSend: false,
            canQueue: state === 'running',
            canRetry: false,
            canRespond: false,
          },
        };
      },
    );
  mocks.stream.pauseRun.mockReset().mockResolvedValue(undefined);
  mocks.stream.resumeRun.mockReset().mockResolvedValue(undefined);
  mocks.stream.client.threads.copy.mockReset().mockResolvedValue({
    thread_id: 'edited-branch',
  });
  mocks.stream.loadThread
    .mockReset()
    .mockImplementation(async (id: string) => {
      mocks.stream.threadId = id;
    });
  mocks.stream.submit.mockReset().mockResolvedValue(undefined);
  setMessages(3);
}

export { baseOptions, mocks, setMessages };
