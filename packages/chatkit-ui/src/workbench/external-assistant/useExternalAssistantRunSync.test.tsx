import * as React from 'react';
import { act, cleanup, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { Client, type Run } from '@xpert-ai/xpert-sdk';
import { useExternalAssistantRunSync } from '../agent-runs/legacy/useExternalAssistantRunSync';
import type { ExternalAssistantRun } from './external-assistant-runs';

const runs: ExternalAssistantRun[] = [
  {
    id: 'writer',
    info: {
      id: 'writer',
      status: 'running',
      title: 'Writer',
      inputs: { input: 'Keep me' },
      avatar: { url: '/writer.png' },
    },
    segments: [],
  },
];
function response(status: Run['status'], threadId = 'thread'): Run {
  return {
    run_id: 'writer',
    thread_id: threadId,
    assistant_id: 'assistant',
    status,
    created_at: '2026-10-02T08:00:00Z',
    updated_at: '2026-10-02T08:45:00Z',
    metadata: { agentRun: { id: 'writer', status, elapsedTime: 2700000 } },
    multitask_strategy: 'reject',
  };
}

describe('persisted external assistant status reconciliation', () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => {
    cleanup();
    vi.useRealTimers();
  });

  function fixture(active = true) {
    const client = new Client({ apiUrl: 'https://example.test' });
    const get = vi
      .spyOn(client.runs, 'getStatus')
      .mockResolvedValue(response('running'));
    const onRunUpdate = vi.fn();
    const props = { client, threadId: 'thread', runs, active, onRunUpdate };
    const hook = renderHook((input) => useExternalAssistantRunSync(input), {
      initialProps: props,
      wrapper: React.StrictMode,
    });
    return { ...hook, props, get, onRunUpdate };
  }

  it('loads background steps after the parent ended and polls until delivery is confirmed', async () => {
    const client = new Client({ apiUrl: 'https://example.test' });
    const props = {
      client,
      threadId: 'thread',
      runs: [
        {
          ...runs[0],
          info: {
            ...runs[0].info,
            invocationKind: 'sub_agent' as const,
            status: 'success',
            worker: { context: 'task' as const, returnMode: 'async' as const },
          },
        },
      ],
      active: true,
      onRunUpdate: vi.fn(),
    };
    const snapshot = (notification: string): Run => ({
      ...response('success'),
      metadata: {
        agentRun: {
          id: 'writer',
          invocationKind: 'sub_agent',
          status: 'success',
          worker: {
            context: 'task',
            returnMode: 'async',
            notification,
            items: [
              {
                id: 'action',
                kind: 'tool',
                name: 'Review',
                status: 'succeeded',
                input: 'secret',
              },
              { id: 'answer', kind: 'message', text: '**Approved**' },
            ],
          },
        },
      },
    });
    const get = vi
      .spyOn(client.runs, 'get')
      .mockResolvedValueOnce(snapshot('pending'))
      .mockResolvedValue(snapshot('received'));
    const hook = renderHook(() => useExternalAssistantRunSync(props));
    await act(async () => {});
    expect(hook.result.current.runs[0].info.worker?.notification).toBe(
      'pending',
    );
    await act(async () => {
      await vi.advanceTimersByTimeAsync(5000);
    });
    const worker = hook.result.current.runs[0].info.worker;
    expect(worker?.notification).toBe('received');
    expect(worker?.items).toHaveLength(2);
    expect(JSON.stringify(worker)).not.toContain('secret');
    expect(props.onRunUpdate).not.toHaveBeenCalled();
    await act(async () => {
      await vi.advanceTimersByTimeAsync(10000);
    });
    expect(get).toHaveBeenCalledTimes(2);
  });

  it('uses the lightweight status endpoint for background runs while the panel is closed', async () => {
    const client = new Client({ apiUrl: 'https://example.test' });
    const getStatus = vi
      .spyOn(client.runs, 'getStatus')
      .mockResolvedValue(response('interrupted'));
    const get = vi
      .spyOn(client.runs, 'get')
      .mockResolvedValue(response('success'));
    const props = {
      client,
      threadId: 'thread',
      runs: [
        {
          ...runs[0],
          info: {
            ...runs[0].info,
            invocationKind: 'sub_agent' as const,
            worker: { context: 'task' as const, returnMode: 'async' as const },
          },
        },
      ],
      active: true,
      statusOnly: true,
      onRunUpdate: vi.fn(),
    };
    const hook = renderHook(() => useExternalAssistantRunSync(props));
    await act(async () => {});
    expect(getStatus).toHaveBeenCalledWith('thread', 'writer');
    expect(get).not.toHaveBeenCalled();
    expect(hook.result.current.runs[0].info.status).toBe('interrupted');
    expect(props.onRunUpdate).toHaveBeenCalledWith(
      'thread',
      expect.objectContaining({ status: 'interrupted' }),
    );
  });

  it('repairs a missed end event on the next tick, then stops polling the finished execution', async () => {
    const f = fixture();
    await act(async () => {});
    expect(f.get).toHaveBeenCalledTimes(1);
    f.get.mockResolvedValue(response('interrupted'));
    await act(async () => {
      await vi.advanceTimersByTimeAsync(5000);
    });
    expect(f.result.current.runs[0].info).toMatchObject({
      status: 'interrupted',
      elapsedTime: 2700000,
      title: 'Writer',
      inputs: { input: 'Keep me' },
      avatar: { url: '/writer.png' },
    });
    expect(f.onRunUpdate).toHaveBeenCalledExactlyOnceWith(
      'thread',
      expect.objectContaining({ id: 'writer', status: 'interrupted' }),
    );
    await act(async () => {
      await vi.advanceTimersByTimeAsync(15000);
    });
    expect(f.get).toHaveBeenCalledTimes(2);
  });

  it('retains running status on a failed read and recovers without another cancel request', async () => {
    const f = fixture(false);
    expect(f.get).not.toHaveBeenCalled();
    f.get.mockRejectedValueOnce(new Error('offline'));
    f.rerender({ ...f.props, active: true });
    await act(async () => {});
    expect(f.result.current.runs[0].info.status).toBe('running');
    expect(f.onRunUpdate).not.toHaveBeenCalled();
    f.get.mockResolvedValue(response('interrupted'));
    await act(async () => {
      await vi.advanceTimersByTimeAsync(5000);
    });
    expect(f.result.current.runs[0].info.status).toBe('interrupted');
  });

  it('drops a response from a previous thread after navigation', async () => {
    const f = fixture(false);
    let complete!: (run: Run) => void;
    f.get.mockImplementationOnce(
      () =>
        new Promise<Run>((resolve) => {
          complete = resolve;
        }),
    );
    f.rerender({ ...f.props, active: true });
    f.rerender({ ...f.props, active: true, threadId: 'other-thread' });
    await act(async () => {
      complete(response('interrupted'));
    });
    expect(f.result.current.runs[0].info.status).toBe('running');
    expect(f.onRunUpdate).not.toHaveBeenCalled();
  });

  it('does not update shared conversation state after the view unmounts', async () => {
    const f = fixture(false);
    let complete!: (run: Run) => void;
    f.get.mockImplementationOnce(
      () =>
        new Promise<Run>((resolve) => {
          complete = resolve;
        }),
    );
    f.rerender({ ...f.props, active: true });
    f.unmount();
    await act(async () => {
      complete(response('interrupted'));
    });
    expect(f.onRunUpdate).not.toHaveBeenCalled();
  });
  it('falls back only for older servers and preserves presentation in compact terminal updates', async () => {
    const f = fixture(false);
    const legacy = vi
      .spyOn(f.props.client.runs, 'get')
      .mockResolvedValue(response('running'));
    f.get.mockRejectedValueOnce({ status: 404 });
    f.rerender({ ...f.props, active: true });
    await act(async () => {});
    expect(legacy).toHaveBeenCalledTimes(1);
    legacy.mockResolvedValue(response('error'));
    await act(async () => {
      await vi.advanceTimersByTimeAsync(5000);
    });
    expect(f.result.current.runs[0].info.status).toBe('error');
    expect(f.get).toHaveBeenCalledTimes(1);
  });

  it('suspends hidden views and reconciles immediately on returning', async () => {
    const f = fixture();
    await act(async () => {});
    f.rerender({ ...f.props, active: false });
    await act(async () => {
      await vi.advanceTimersByTimeAsync(15000);
    });
    expect(f.get).toHaveBeenCalledTimes(1);
    f.get.mockResolvedValue(response('success'));
    f.rerender({ ...f.props, active: true });
    await act(async () => {});
    expect(f.result.current.runs[0].info.status).toBe('success');
  });
});
