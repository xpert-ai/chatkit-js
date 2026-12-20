import { act, renderHook } from '@testing-library/react';
import { Client } from '@xpert-ai/xpert-sdk';
import { describe, expect, it, vi } from 'vitest';
import { UnconfirmedRunError } from '../transport/errors';
import type { StateType, StreamContextType } from '../types';
import { useStreamInterrupts } from './useStreamInterrupts';

const call = {
  id: 'call',
  type: 'tool_call',
  name: 'widget_interaction',
  args: { messageId: 'reply', widgetId: 'card' },
};
function operation(...clientToolCalls: (typeof call)[]) {
  return {
    tasks: [
      {
        id: 'task',
        name: 'read',
        path: ['__pregel_push', 0],
        interrupts: [{ id: 'wait', value: { clientToolCalls } }],
      },
    ],
  };
}
const pending = {
  thread_id: 'thread',
  status: 'interrupted',
  operation: operation(call),
  controlView: {
    threadId: 'thread',
    runId: 'run',
    state: 'input_required',
    actions: { canRespond: true },
  },
};
async function setup() {
  const fetch = vi.fn<typeof globalThis.fetch>();
  const client = new Client<StateType>({
    apiUrl: 'https://example.test/api/ai',
    callerOptions: { fetch, maxRetries: 0 },
  });
  const submit = vi
    .fn<StreamContextType['submit']>()
    .mockResolvedValue(undefined);
  const reload = vi
    .fn<StreamContextType['loadThread']>()
    .mockResolvedValue(undefined);
  const activeThreadIdRef = { current: 'thread' };
  const options = {
    clientRef: { current: client },
    assistantId: 'agent',
    activeThreadIdRef,
    conversationIdRef: { current: 'conversation' },
    updateConversationId: vi.fn(),
    valuesRef: { current: { messages: [] } },
    lastExecutionIdRef: { current: 'run' },
    submitRef: { current: submit },
    lastStreamOptionsRef: { current: { context: { project: 'sample' } } },
    rememberActiveRunId: vi.fn(),
    setError: vi.fn(),
    isParentAvailable: false,
    sendCommand: vi.fn(),
    waitForRequestUserInput: vi.fn(),
    hasPendingUserInput: () => false,
  };
  const { result, unmount } = renderHook(() => useStreamInterrupts(options));
  await act(async () => {
    await result.current.handleInterrupt(pending.operation, 'run');
  });
  const wake = () => result.current.completeInlineWidget('reply', 'card');
  const retry = () => result.current.inlineWidgetRetry?.retry(reload);
  const restore = () =>
    result.current.hydratePendingHITLRequestFromOperation(
      pending.operation,
      'run',
    );
  const fail = async () => {
    submit.mockRejectedValueOnce(
      new UnconfirmedRunError(new Error('lost receipt')),
    );
    await act(async () => {
      wake();
    });
    expect(result.current.inlineWidgetRetry?.checking).toBe(false);
  };
  return {
    fetch,
    submit,
    reload,
    activeThreadIdRef,
    wake,
    retry,
    restore,
    fail,
    result,
    unmount,
  };
}

describe('resuming a completed inline widget', () => {
  it('retries a rejected wake only on request and only for a confirmed matching wait', async () => {
    const { submit, fetch, wake, retry, restore, result } = await setup();
    submit.mockRejectedValueOnce(new Error('offline'));
    await act(async () => {
      wake();
      wake();
    });
    await act(async () => {
      restore();
    });
    await act(async () => {
      wake();
    });
    expect(submit).toHaveBeenCalledTimes(1);
    expect(fetch).not.toHaveBeenCalled();
    expect(result.current.inlineWait?.widgetId).toBe('card');
    fetch.mockResolvedValueOnce(Response.json(pending));
    await act(async () => {
      retry();
      retry();
    });
    expect(fetch).toHaveBeenCalledTimes(1);
    expect(submit).toHaveBeenCalledTimes(2);
    expect(submit.mock.calls[1][0]).toEqual(submit.mock.calls[0][0]);
    expect(submit.mock.calls[1][1]?.context).toEqual({ project: 'sample' });
    expect(result.current.inlineWidgetRetry).toBeUndefined();
    await act(async () => {
      restore();
    });
    await act(async () => {
      wake();
    });
    expect(submit).toHaveBeenCalledTimes(2);
  });

  it.each(['running', 'completed'])(
    'only reloads a %s execution after a lost receipt',
    async (state) => {
      const { submit, fetch, retry, reload, fail, result } = await setup();
      await fail();
      fetch.mockResolvedValueOnce(
        Response.json({
          ...pending,
          status: 'busy',
          controlView: { ...pending.controlView, state },
        }),
      );
      await act(async () => {
        retry();
      });
      expect(reload).toHaveBeenCalledWith('thread');
      expect(submit).toHaveBeenCalledTimes(1);
      expect(result.current.inlineWidgetRetry).toBeUndefined();
    },
  );

  it.each([
    { thread_id: 'other' },
    { controlView: null },
    { controlView: { ...pending.controlView, runId: 'next' } },
    { controlView: { ...pending.controlView, actions: { canRespond: false } } },
    { operation: operation(call, call) },
    { operation: operation({ ...call, id: 'other' }) },
    {
      operation: operation({
        ...call,
        args: { ...call.args, messageId: 'other' },
      }),
    },
    {
      operation: operation({
        ...call,
        args: { ...call.args, widgetId: 'other' },
      }),
    },
  ])(
    'never wakes an unverified or different interaction (#%#)',
    async (change) => {
      const { submit, fetch, retry, fail } = await setup();
      await fail();
      fetch.mockResolvedValueOnce(Response.json({ ...pending, ...change }));
      await act(async () => {
        retry();
      });
      expect(submit).toHaveBeenCalledTimes(1);
    },
  );

  it('leaves verification available after a failed read or another failed wake', async () => {
    const { submit, fetch, retry, fail, result } = await setup();
    await fail();
    fetch.mockResolvedValueOnce(new Response(null, { status: 403 }));
    await act(async () => {
      retry();
    });
    expect(submit).toHaveBeenCalledTimes(1);
    expect(result.current.inlineWidgetRetry?.checking).toBe(false);
    submit.mockRejectedValueOnce(new Error('offline'));
    fetch.mockResolvedValueOnce(Response.json(pending));
    await act(async () => {
      retry();
    });
    expect(submit).toHaveBeenCalledTimes(2);
    expect(result.current.inlineWidgetRetry?.checking).toBe(false);
  });

  it('discards a late read after navigation', async () => {
    const { submit, fetch, retry, fail, activeThreadIdRef, result } =
      await setup();
    await fail();
    let finish!: (r: Response) => void;
    fetch.mockReturnValueOnce(
      new Promise((resolve) => {
        finish = resolve;
      }),
    );
    await act(async () => {
      retry();
    });
    expect(result.current.inlineWidgetRetry?.checking).toBe(true);
    activeThreadIdRef.current = 'other';
    await act(async () => {
      finish(Response.json(pending));
    });
    expect(submit).toHaveBeenCalledTimes(1);
  });

  it('does not submit an old wake after a replacement wait arrives', async () => {
    const { submit, fetch, retry, fail, result } = await setup();
    await fail();
    let finish!: (r: Response) => void;
    fetch.mockReturnValueOnce(
      new Promise((resolve) => {
        finish = resolve;
      }),
    );
    await act(async () => {
      retry();
    });
    const replacement = operation({ ...call, id: 'replacement' });
    await act(async () => {
      await result.current.handleInterrupt(replacement, 'run');
    });
    await act(async () => {
      finish(Response.json(pending));
    });
    expect(result.current.inlineWait?.toolCallId).toBe('replacement');
    expect(submit).toHaveBeenCalledTimes(1);
  });

  it('does not retry a transport failure after admission', async () => {
    const { submit, wake, retry, result } = await setup();
    submit.mockImplementationOnce(async (_, options) => {
      options?.onRunAccepted?.();
      throw new Error('stream disconnected');
    });
    await act(async () => {
      wake();
    });
    expect(result.current.inlineWidgetRetry).toBeUndefined();
    await act(async () => {
      retry();
    });
    expect(submit).toHaveBeenCalledTimes(1);
  });
});
