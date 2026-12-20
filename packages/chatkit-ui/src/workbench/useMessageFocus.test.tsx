import { act, renderHook, waitFor } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { useMessageFocus } from './useMessageFocus';
function fixture() {
  const root = document.createElement('div');
  return {
    scope: 'organization',
    conversationId: 'conversation',
    threadId: 'side',
    history: {
      conversationId: 'conversation',
      threadId: 'side',
      loadedCount: 10,
      total: 20,
      hasMore: true,
      isLoadingMore: false,
    },
    historyReady: true,
    loadMore: vi.fn(async () => {}),
    rootRef: { current: root },
    revealMessage: vi.fn(() => {
      root.hidden = false;
    }),
    unavailableMessage: 'Unavailable',
  };
}
const target = {
  conversationId: 'conversation',
  threadId: 'side',
  messageId: 'old-human',
};
describe('message focus', () => {
  it('returns to a rendered parent message before history is available', async () => {
    const input = fixture();
    const anchor = document.createElement('div');
    anchor.dataset.messageNavigationId = target.messageId;
    anchor.scrollIntoView = vi.fn();
    input.rootRef.current.append(anchor);
    const { result } = renderHook(() =>
      useMessageFocus({ ...input, history: undefined, historyReady: false }),
    );
    let completed: Promise<unknown> | undefined;
    act(() => {
      completed = result.current(target);
    });
    await expect(completed).resolves.toMatchObject({ success: true });
    expect(input.revealMessage).toHaveBeenCalledOnce();
    expect(anchor.scrollIntoView).toHaveBeenCalledOnce();
    expect(input.loadMore).not.toHaveBeenCalled();
  });
  it('loads older history, scrolls and highlights the exact message', async () => {
    const input = fixture();
    input.rootRef.current.hidden = true;
    const scroll = vi.fn(() =>
      expect(input.rootRef.current.hidden).toBe(false),
    );
    input.loadMore.mockImplementation(async () => {
      input.history = { ...input.history, loadedCount: 20, hasMore: false };
      const anchor = document.createElement('div');
      anchor.dataset.messageNavigationId = 'old-human';
      anchor.scrollIntoView = scroll;
      input.rootRef.current.append(anchor);
    });
    const { result } = renderHook(() => useMessageFocus({ ...input }));
    let response: unknown;
    await act(async () => {
      void result.current(target).then((value) => {
        response = value;
      });
    });
    await waitFor(() =>
      expect(response).toEqual({ success: true, status: 'opened' }),
    );
    expect(input.loadMore).toHaveBeenCalledTimes(1);
    expect(input.revealMessage).toHaveBeenCalledTimes(1);
    expect(scroll).toHaveBeenCalledTimes(1);
    expect(
      input.rootRef.current.querySelector('[data-message-focused]'),
    ).not.toBeNull();
  });
  it('waits for the requested branch without loading another branch', async () => {
    const input = fixture();
    input.threadId = 'main';
    const { result, rerender } = renderHook(() =>
      useMessageFocus({ ...input }),
    );
    let response: unknown;
    await act(async () => {
      void result.current(target).then((value) => {
        response = value;
      });
    });
    expect(input.loadMore).not.toHaveBeenCalled();
    input.threadId = 'side';
    input.history.hasMore = false;
    rerender();
    await waitFor(() =>
      expect(response).toEqual({
        success: false,
        code: 'message_unavailable',
        message: 'Unavailable',
      }),
    );
    expect(input.revealMessage).not.toHaveBeenCalled();
  });
  it('cancels a pending location when the user opens a different branch', async () => {
    const input = fixture();
    input.threadId = 'main';
    const { result, rerender } = renderHook(() =>
      useMessageFocus({ ...input }),
    );
    let response: unknown;
    await act(async () => {
      void result.current(target).then((value) => {
        response = value;
      });
    });
    input.threadId = 'another-side';
    rerender();
    await waitFor(() =>
      expect(response).toEqual({ success: false, code: 'stale_context' }),
    );
    expect(input.loadMore).not.toHaveBeenCalled();
  });
  it('stops when a history page makes no progress', async () => {
    const input = fixture();
    const { result } = renderHook(() => useMessageFocus({ ...input }));
    let response: unknown;
    await act(async () => {
      void result.current(target).then((value) => {
        response = value;
      });
    });
    await waitFor(() =>
      expect(response).toMatchObject({ code: 'message_unavailable' }),
    );
    expect(input.loadMore).toHaveBeenCalledTimes(1);
  });
  it('cancels pending navigation on unmount and ignores an old page error', async () => {
    const input = fixture();
    let reject!: (reason: Error) => void;
    input.loadMore.mockImplementation(
      () =>
        new Promise<void>((_, fail) => {
          reject = fail;
        }),
    );
    const { result, unmount } = renderHook(() => useMessageFocus({ ...input }));
    let response: unknown;
    await act(async () => {
      void result.current(target).then((value) => {
        response = value;
      });
    });
    unmount();
    await act(async () => {
      reject(Error('late failure'));
    });
    expect(response).toEqual({ success: false, code: 'stale_context' });
  });
});

it('pages to a collapsed call, expands only its process, and highlights the exact run', async () => {
  const input = fixture();
  const toggle = document.createElement('button');
  toggle.dataset.processToggle = '';
  toggle.setAttribute('aria-expanded', 'false');
  toggle.onclick = () => toggle.setAttribute('aria-expanded', 'true');
  const row = document.createElement('div');
  row.dataset.agentCallId = 'run';
  row.scrollIntoView = vi.fn();
  input.loadMore.mockImplementation(async () => {
    const anchor = document.createElement('div');
    anchor.dataset.messageNavigationId = target.messageId;
    anchor.dataset.assistantPresentation = 'final-answer';
    const other = document.createElement('div');
    other.dataset.agentCallId = 'unrelated';
    anchor.append(toggle, other, row);
    input.rootRef.current.append(anchor);
    input.history = { ...input.history, loadedCount: 20, hasMore: false };
  });
  const { result } = renderHook(() => useMessageFocus({ ...input }));
  let completed: Promise<unknown> | undefined;
  act(() => {
    completed = result.current({ ...target, runId: 'run' });
  });
  await waitFor(() => expect(row.dataset.messageFocused).toBe('true'));
  await expect(completed).resolves.toMatchObject({ success: true });
  expect(input.loadMore).toHaveBeenCalledOnce();
  expect(toggle.getAttribute('aria-expanded')).toBe('true');
  expect(row.scrollIntoView).toHaveBeenCalledOnce();
  expect(row.dataset.messageFocused).toBe('true');
});

it('targets the live main call before persisted ids and pagination arrive', async () => {
  const input = fixture();
  const detail = document.createElement('section');
  detail.dataset.externalAssistantExecution = 'another';
  const row = document.createElement('div');
  row.dataset.agentCallId = 'run';
  row.scrollIntoView = vi.fn();
  detail.append(row.cloneNode());
  const open = document.createElement('button');
  open.focus = vi.fn();
  row.append(open);
  const message = document.createElement('div');
  message.dataset.messageNavigationId = 'temporary';
  message.append(row);
  input.rootRef.current.append(detail, message);
  const { result } = renderHook(() =>
    useMessageFocus({
      ...input,
      historyReady: false,
      history: { ...input.history, threadId: null },
    }),
  );
  let done: Promise<unknown> | undefined;
  act(() => {
    done = result.current({ ...target, runId: 'run' });
  });
  await expect(done).resolves.toMatchObject({ success: true });
  expect(open.focus).toHaveBeenCalledWith({ preventScroll: true });
  expect(row.dataset.messageFocused).toBe('true');
  expect(row.scrollIntoView).toHaveBeenCalledOnce();
  expect(input.loadMore).not.toHaveBeenCalled();
});
