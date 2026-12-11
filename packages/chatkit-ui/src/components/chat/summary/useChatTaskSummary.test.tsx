import * as React from 'react';
import { act, renderHook } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import {
  WorkbenchContext,
  disabledWorkbenchContext,
} from '../../../workbench/context';
import {
  WorkbenchChatProvider,
  useWorkbenchChat,
  type FloatingChatMode,
} from '../../../workbench/floating-chat/context';
import {
  collectLiveTaskSummary,
  mergeTaskSummary,
} from '../../../lib/task-summary';
import { useChatTaskSummary } from './useChatTaskSummary';

const historyRequest = vi.hoisted(() => vi.fn());
vi.mock('../../../hooks/useTaskSummary', () => ({
  useTaskSummary: (input: { conversationId: string | null }) => {
    historyRequest(input);
    return {
      summary: mergeTaskSummary(null, collectLiveTaskSummary({ messages: [] })),
      retryHistory: vi.fn(),
      loadSection: vi.fn(),
    };
  },
}));
vi.mock('../../../hooks/useOpenTaskSummaryResource', () => ({
  useOpenTaskSummaryResource: () => vi.fn(),
}));

type Options = Parameters<typeof useChatTaskSummary>[0];

// Only the stream fields consumed by this hook are needed for the layout fixture.
function options(): Options {
  return {
    options: undefined,
    stream: {
      threadId: 'main',
      conversationId: 'conversation-1',
      assistantId: 'assistant-1',
      runtimeActivities: { sandboxServices: { services: [] } },
    } as unknown as Options['stream'],
    pendingFollowUps: [],
    messages: [],
    runtimeCapabilityOptions: [],
    threadGoal: null,
    t: ((key: string) => key) as Options['t'],
    messageNavigationAnchorsRef: { current: new Map() },
    disableAutoFollow: vi.fn(),
    clearQuoteSelection: vi.fn(),
    focusComposerAt: vi.fn(),
    parentMessenger: {} as Options['parentMessenger'],
    viewportRef: { current: null },
    chatColumnRef: { current: null },
    layoutMaxWidth: undefined,
  };
}

describe('Unified summary availability', () => {
  const sideChats = {
    sessions: [],
    ready: true,
    opening: false,
    error: null,
    activeId: undefined,
    askInSideChat: vi.fn(),
    openSideChat: vi.fn(),
    archiveSideChat: async () => {},
    deleteSideChat: async () => {},
    mutatingIds: [],
    renameSideChat: vi.fn(),
    closeSideChat: vi.fn(),
    updateStatus: vi.fn(),
    reload: vi.fn(),
  };

  it.each([
    { sideChatEnabled: true, enabled: undefined, visible: true },
    { sideChatEnabled: true, enabled: false, visible: false },
    { sideChatEnabled: false, enabled: undefined, visible: false },
    { sideChatEnabled: false, enabled: true, visible: true },
  ])(
    'respects summary enabled=$enabled with side chats=$sideChatEnabled',
    ({ sideChatEnabled, enabled, visible }) => {
      const input = options();
      if (enabled !== undefined)
        input.options = { taskSummary: { enabled } } as Options['options'];
      const { result } = renderHook(() => useChatTaskSummary(input), {
        wrapper: ({ children }) => (
          <WorkbenchContext.Provider
            value={{ ...disabledWorkbenchContext, sideChatEnabled, sideChats }}
          >
            {children}
          </WorkbenchContext.Provider>
        ),
      });
      expect(result.current.taskSummaryAvailable).toBe(visible);
      expect(result.current.taskSummaryProps.sideChats).toBe(
        sideChatEnabled ? sideChats : undefined,
      );
    },
  );
});

it('keeps side-chat summary history isolated from the main conversation', () => {
  const input = {
    ...options(),
    surface: 'side' as const,
    options: { taskSummary: { enabled: true } } as Options['options'],
  };
  const { result } = renderHook(() => useChatTaskSummary(input));
  expect(result.current.taskSummaryAvailable).toBe(true);
  expect(historyRequest).toHaveBeenLastCalledWith(
    expect.objectContaining({ conversationId: null }),
  );
});

function domRect({
  left = 0,
  width,
  height = 0,
}: {
  left?: number;
  width: number;
  height?: number;
}): DOMRect {
  return {
    x: left,
    y: 0,
    left,
    top: 0,
    width,
    height,
    right: left + width,
    bottom: height,
    toJSON: () => ({}),
  };
}

function createAnchors(
  viewportRect: () => DOMRect,
  chatColumnRect: () => DOMRect,
) {
  const viewport = document.createElement('div');
  const chatColumn = document.createElement('div');
  vi.spyOn(viewport, 'getBoundingClientRect').mockImplementation(viewportRect);
  vi.spyOn(chatColumn, 'getBoundingClientRect').mockImplementation(
    chatColumnRect,
  );
  return {
    viewportRef: { current: viewport },
    chatColumnRef: { current: chatColumn },
  };
}

function ModeSetter({ mode }: { mode: FloatingChatMode }) {
  const chat = useWorkbenchChat();
  React.useLayoutEffect(() => {
    chat?.setMode(mode);
  }, [chat, mode]);
  return null;
}

describe('Task summary docking guards and floating presentation', () => {
  it('does not dock or auto-open when chatColumnRef is hidden (zero width/right)', () => {
    const anchors = createAnchors(
      () => domRect({ width: 1600, height: 900 }),
      () => domRect({ width: 0, height: 0 }),
    );
    const input: Options = {
      ...options(),
      ...anchors,
      options: { taskSummary: { enabled: true } } as Options['options'],
    };

    const { result } = renderHook(() => useChatTaskSummary(input));

    expect(result.current.dockedHeaderHeight).toBeNull();
    expect(result.current.taskSummaryDocked).toBe(false);
    expect(result.current.taskSummaryOpen).toBe(false);
  });

  it('does not dock when viewportRef is hidden (zero width)', () => {
    const anchors = createAnchors(
      () => domRect({ width: 0, height: 0 }),
      () => domRect({ width: 800, height: 60 }),
    );
    const input: Options = {
      ...options(),
      ...anchors,
      options: { taskSummary: { enabled: true } } as Options['options'],
    };

    const { result } = renderHook(() => useChatTaskSummary(input));

    expect(result.current.dockedHeaderHeight).toBeNull();
    expect(result.current.taskSummaryDocked).toBe(false);
    expect(result.current.taskSummaryOpen).toBe(false);
  });

  it('disables availability and docking in floating compact and expanded modes even when both anchors have wide right gutter', () => {
    const anchors = createAnchors(
      () => domRect({ width: 1600, height: 900 }),
      () => domRect({ width: 1200, height: 60 }),
    );
    const input: Options = {
      ...options(),
      ...anchors,
      options: { taskSummary: { enabled: true } } as Options['options'],
    };

    const compact = renderHook(() => useChatTaskSummary(input), {
      wrapper: ({ children }) => (
        <WorkbenchChatProvider scope="conversation" floating>
          {children}
        </WorkbenchChatProvider>
      ),
    });

    expect(compact.result.current.taskSummaryAvailable).toBe(false);
    expect(compact.result.current.dockedHeaderHeight).toBeNull();
    expect(compact.result.current.taskSummaryDocked).toBe(false);
    expect(compact.result.current.taskSummaryOpen).toBe(false);

    const expanded = renderHook(() => useChatTaskSummary(input), {
      wrapper: ({ children }) => (
        <WorkbenchChatProvider scope="conversation" floating>
          <ModeSetter mode="expanded" />
          {children}
        </WorkbenchChatProvider>
      ),
    });

    expect(expanded.result.current.taskSummaryAvailable).toBe(false);
    expect(expanded.result.current.dockedHeaderHeight).toBeNull();
    expect(expanded.result.current.taskSummaryDocked).toBe(false);
    expect(expanded.result.current.taskSummaryOpen).toBe(false);
  });

  it('disables docking when switching from wide normal view into floating expanded and restores docking when switching back', () => {
    let viewportWidth = 1600;
    let chatColumnWidth = 1200;
    const anchors = createAnchors(
      () => domRect({ width: viewportWidth, height: 900 }),
      () => domRect({ width: chatColumnWidth, height: 60 }),
    );
    const input: Options = {
      ...options(),
      ...anchors,
      options: { taskSummary: { enabled: true } } as Options['options'],
    };

    let floating = false;
    let mode: FloatingChatMode = 'expanded';
    const wrapper = ({ children }: { children: React.ReactNode }) => (
      <WorkbenchChatProvider scope="conversation" floating={floating}>
        <ModeSetter mode={mode} />
        {children}
      </WorkbenchChatProvider>
    );

    const { result, rerender } = renderHook(() => useChatTaskSummary(input), {
      wrapper,
    });

    expect(result.current.taskSummaryAvailable).toBe(true);
    expect(result.current.dockedHeaderHeight).toBe(60);
    expect(result.current.taskSummaryDocked).toBe(true);
    expect(result.current.taskSummaryOpen).toBe(true);

    // Enter floating expanded presentation
    floating = true;
    mode = 'expanded';
    rerender();
    expect(result.current.taskSummaryAvailable).toBe(false);
    expect(result.current.dockedHeaderHeight).toBeNull();
    expect(result.current.taskSummaryDocked).toBe(false);
    expect(result.current.taskSummaryOpen).toBe(false);

    // Switch to floating compact presentation -> remains unavailable and closed
    mode = 'compact';
    rerender();
    expect(result.current.taskSummaryAvailable).toBe(false);
    expect(result.current.dockedHeaderHeight).toBeNull();
    expect(result.current.taskSummaryDocked).toBe(false);
    expect(result.current.taskSummaryOpen).toBe(false);

    // Return to wide non-floating presentation -> restores availability, docking, and auto-open
    floating = false;
    rerender();
    expect(result.current.taskSummaryAvailable).toBe(true);
    expect(result.current.dockedHeaderHeight).toBe(60);
    expect(result.current.taskSummaryDocked).toBe(true);
    expect(result.current.taskSummaryOpen).toBe(true);

    // Manually close in wide non-floating view, enter floating, and return -> stays closed
    act(() => {
      result.current.handleTaskSummaryOpenChange(false);
    });
    expect(result.current.taskSummaryOpen).toBe(false);

    floating = true;
    rerender();
    expect(result.current.taskSummaryAvailable).toBe(false);
    expect(result.current.taskSummaryDocked).toBe(false);
    expect(result.current.taskSummaryOpen).toBe(false);

    floating = false;
    rerender();
    expect(result.current.taskSummaryAvailable).toBe(true);
    expect(result.current.dockedHeaderHeight).toBe(60);
    expect(result.current.taskSummaryDocked).toBe(true);
    expect(result.current.taskSummaryOpen).toBe(false);

    // Narrow non-floating (< 22rem right gutter) stays available as popover but undocked
    viewportWidth = 1500;
    chatColumnWidth = 1200;
    floating = true;
    rerender();
    floating = false;
    rerender();
    expect(result.current.taskSummaryAvailable).toBe(true);
    expect(result.current.dockedHeaderHeight).toBeNull();
    expect(result.current.taskSummaryDocked).toBe(false);
    expect(result.current.taskSummaryOpen).toBe(false);
  });

  it('keeps side surface unaffected by floating workbench state', () => {
    const anchors = createAnchors(
      () => domRect({ width: 1600, height: 900 }),
      () => domRect({ width: 1200, height: 60 }),
    );
    const input: Options = {
      ...options(),
      ...anchors,
      surface: 'side',
      options: { taskSummary: { enabled: true } } as Options['options'],
    };

    const { result } = renderHook(() => useChatTaskSummary(input), {
      wrapper: ({ children }) => (
        <WorkbenchChatProvider scope="conversation" floating>
          <ModeSetter mode="expanded" />
          {children}
        </WorkbenchChatProvider>
      ),
    });

    expect(result.current.taskSummaryAvailable).toBe(true);
    expect(result.current.dockedHeaderHeight).toBe(60);
    expect(result.current.taskSummaryDocked).toBe(true);
    expect(result.current.taskSummaryOpen).toBe(true);
  });

  it('preserves characterPresentation outside floating mode and closes it in floating mode', () => {
    const anchors = createAnchors(
      () => domRect({ width: 1600, height: 900 }),
      () => domRect({ width: 1200, height: 60 }),
    );
    const input: Options = {
      ...options(),
      ...anchors,
      characterPresentation: true,
      options: { taskSummary: { enabled: true } } as Options['options'],
    };

    let floating = false;
    const wrapper = ({ children }: { children: React.ReactNode }) => (
      <WorkbenchChatProvider scope="conversation" floating={floating}>
        <ModeSetter mode="expanded" />
        {children}
      </WorkbenchChatProvider>
    );

    const { result, rerender } = renderHook(() => useChatTaskSummary(input), {
      wrapper,
    });

    expect(result.current.taskSummaryAvailable).toBe(true);
    expect(result.current.dockedHeaderHeight).toBeNull();
    expect(result.current.taskSummaryDocked).toBe(true);
    expect(result.current.taskSummaryOpen).toBe(false);

    act(() => {
      result.current.handleTaskSummaryOpenChange(true);
    });
    expect(result.current.taskSummaryOpen).toBe(true);

    floating = true;
    rerender();
    expect(result.current.taskSummaryAvailable).toBe(false);
    expect(result.current.dockedHeaderHeight).toBeNull();
    expect(result.current.taskSummaryDocked).toBe(false);
    expect(result.current.taskSummaryOpen).toBe(false);

    floating = false;
    rerender();
    expect(result.current.taskSummaryAvailable).toBe(true);
    expect(result.current.dockedHeaderHeight).toBeNull();
    expect(result.current.taskSummaryDocked).toBe(true);
    expect(result.current.taskSummaryOpen).toBe(false);
  });
});
