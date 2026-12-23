import { act, renderHook, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { Client } from '@xpert-ai/xpert-sdk';
import { readAgentActivity } from '../../providers/stream/activity/agent-activity';
import { useAgentRunIndex } from './useAgentRunIndex';
import { useAgentTranscript } from './useAgentTranscript';

const child = {
  id: 'worker',
  parentId: 'root',
  invocationKind: 'sub_agent' as const,
  status: 'running',
  transcriptVersion: 1,
};
const source = [{ id: child.id, info: child, segments: [] }];
const base = { source, active: true, primaryRunning: false, threadId: 't' };
const clientForTest = () =>
  new Client({ apiUrl: 'https://activity.invalid/api/ai' });
describe('delegated activity discovery', () => {
  afterEach(() => {
    vi.restoreAllMocks();
    vi.useRealTimers();
  });
  it('rejects unsafe, malformed and duplicate summaries, preserving a negotiated empty list', () => {
    expect(readAgentActivity(undefined)).toBeUndefined();
    expect(readAgentActivity([])).toEqual([]);
    for (const agentRuns of [
      [{ ...child, inputs: 'secret' }],
      [child, child],
      [{ ...child, transcriptVersion: -2 }],
      null,
    ])
      expect(readAgentActivity(agentRuns)).toBeUndefined();
  });
  it.each(['live', 'fallback'])(
    'fills a missing message avatar from %s discovery even if status is unchanged',
    async (mode) => {
      const client = clientForTest();
      const info = { ...child, avatar: { url: '/assistant.webp' } };
      const list = vi.spyOn(client.runs, 'listAgentRuns').mockResolvedValue({
        items: [info],
        hasMore: false,
        nextCursor: 1,
      });
      const onUpdate = vi.fn();
      const view = renderHook(
        ({ filled }) =>
          useAgentRunIndex({
            ...base,
            source: filled ? [{ ...source[0], info }] : source,
            client,
            primaryRunning: true,
            activity:
              mode === 'live'
                ? [{ ...info, transcriptVersion: filled ? 2 : 1 }]
                : undefined,
            onUpdate,
          }),
        { initialProps: { filled: false } },
      );
      await waitFor(() =>
        expect(onUpdate).toHaveBeenCalledWith(
          't',
          expect.objectContaining({
            id: child.id,
            avatar: expect.objectContaining(info.avatar),
          }),
        ),
      );
      view.rerender({ filled: true });
      expect(onUpdate).toHaveBeenCalledTimes(1);
      expect(list).toHaveBeenCalledTimes(mode === 'live' ? 0 : 1);
      view.unmount();
    },
  );
  it('applies a start to a pending card but only its missing avatar to a completed card', () => {
    const info = { ...child, avatar: { url: '/assistant.webp' } };
    const onUpdate = vi.fn();
    const view = renderHook(
      ({ status }) =>
        useAgentRunIndex({
          ...base,
          source: [{ ...source[0], info: { ...child, status } }],
          activity: [info],
          onUpdate,
        }),
      { initialProps: { status: 'pending' } },
    );
    expect(view.result.current[0].info.status).toBe('running');
    expect(onUpdate).toHaveBeenLastCalledWith('t', info);
    view.rerender({ status: 'success' });
    expect(view.result.current[0].info).toMatchObject({
      status: 'success',
      avatar: info.avatar,
    });
    expect(onUpdate).toHaveBeenLastCalledWith('t', {
      id: child.id,
      avatar: info.avatar,
    });
    view.unmount();
  });
  it('finishes a slow live page before catching up with the newest child revision', async () => {
    const client = clientForTest();
    let finish!: () => void;
    const first = new Promise<void>((resolve) => {
      finish = resolve;
    });
    const read = vi
      .spyOn(client.runs, 'getTranscript')
      .mockImplementation(async (_thread, id, options) => {
        if (!options?.after) await first;
        const seq = options?.after ? 3 : 1;
        return {
          run: { ...child, id, transcriptVersion: seq },
          items: [
            {
              id: 'answer',
              role: 'assistant',
              firstSeq: 1,
              seq,
              content: [{ type: 'text', text: 'v' + seq }],
            },
          ],
          nextCursor: seq,
          hasMore: false,
        };
      });
    const view = renderHook(
      ({ version }) =>
        useAgentTranscript({
          client,
          threadId: 't',
          active: true,
          runs: source,
          run: {
            ...source[0],
            liveIndex: true,
            info: { ...child, transcriptVersion: version },
          },
        }),
      { initialProps: { version: 1 } },
    );
    view.rerender({ version: 2 });
    view.rerender({ version: 3 });
    expect(read).toHaveBeenCalledTimes(1);
    await act(async () => finish());
    await waitFor(() =>
      expect(view.result.current.messages[0]?.content).toEqual([
        { type: 'text', text: 'v3' },
      ]),
    );
    expect(read.mock.calls.map(([, , options]) => options?.after)).toEqual([
      0, 1,
    ]);
    view.unmount();
  });
  it('retrieves a completed child reply that became visible just after its input', async () => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
    const client = clientForTest();
    const info = { ...child, status: 'success', transcriptVersion: 0 };
    const read = vi
      .spyOn(client.runs, 'getTranscript')
      .mockImplementation(async (_thread, id, options) => {
        const seq = options?.after ? 2 : 1;
        return {
          run: { ...info, id },
          items: [
            {
              id: String(seq),
              role: seq === 1 ? 'user' : 'assistant',
              firstSeq: seq,
              seq,
              content: [
                { type: 'text', text: seq === 1 ? 'request' : 'reply' },
              ],
            },
          ],
          nextCursor: seq,
          hasMore: false,
        };
      });
    const view = renderHook(() =>
      useAgentTranscript({
        client,
        threadId: 't',
        active: true,
        runs: source,
        run: { ...source[0], liveIndex: true, info },
      }),
    );
    await act(async () => {
      await vi.advanceTimersByTimeAsync(5000);
    });
    expect(view.result.current.messages.map((item) => item.type)).toEqual([
      'user',
      'assistant',
    ]);
    expect(read.mock.calls.map(([, , options]) => options?.after)).toEqual([
      0, 1,
    ]);
    view.unmount();
  });
  it('stops fallback reads for ten parallel runs even with the panel closed and reconciles a late async notification', async () => {
    vi.useFakeTimers();
    const client = clientForTest();
    const list = vi
      .spyOn(client.runs, 'listAgentRuns')
      .mockResolvedValue({ items: [], hasMore: false, nextCursor: 0 });
    const onUpdate = vi.fn();
    const items = Array.from({ length: 10 }, (_, i) => ({
      ...child,
      id: i === 0 ? child.id : 'child' + i,
    }));
    const view = renderHook(
      ({ activity }: { activity: typeof items | undefined | null }) =>
        useAgentRunIndex({ ...base, client, activity, onUpdate }),
      { initialProps: { activity: items as typeof items | undefined | null } },
    );
    expect(view.result.current).toHaveLength(10);
    await act(async () => vi.advanceTimersByTimeAsync(12000).then(() => {}));
    expect(list).not.toHaveBeenCalled();
    const done = {
      ...child,
      status: 'success',
      worker: {
        returnMode: 'async' as const,
        context: 'task' as const,
        notification: 'received',
      },
    };
    view.rerender({ activity: [done] });
    expect(view.result.current).toHaveLength(1);
    expect(onUpdate).toHaveBeenCalledWith('t', done);
    view.rerender({ activity: null });
    expect(view.result.current).toEqual([]);
    expect(list).not.toHaveBeenCalled();
    await act(async () => view.rerender({ activity: undefined }));
    expect(list).toHaveBeenCalledTimes(1);
    view.unmount();
  });
  it('starts the legacy list only if the first thread snapshot does not arrive', async () => {
    vi.useFakeTimers();
    const client = clientForTest();
    const list = vi
      .spyOn(client.runs, 'listAgentRuns')
      .mockResolvedValue({ items: [], hasMore: false, nextCursor: 0 });
    const v = renderHook(
      ({ live }) =>
        useAgentRunIndex({
          ...base,
          client,
          awaitSnapshot: true,
          activity: live ? [child] : undefined,
        }),
      { initialProps: { live: false } },
    );
    await act(async () => {
      await vi.advanceTimersByTimeAsync(1000);
    });
    expect(list).not.toHaveBeenCalled();
    v.rerender({ live: true });
    await act(async () => {
      await vi.advanceTimersByTimeAsync(10000);
    });
    expect(list).not.toHaveBeenCalled();
    await act(async () => v.rerender({ live: false }));
    expect(list).toHaveBeenCalledTimes(1);
    v.unmount();
  });
  it('keeps a completed detail through fallback and reconnect without empty cursor reads', async () => {
    const client = clientForTest();
    const read = vi
      .spyOn(client.runs, 'getTranscript')
      .mockImplementation(async (_thread, id, options) => {
        const seq = (options?.after ?? 0) + 2;
        return {
          run: { ...child, id, status: 'success', transcriptVersion: seq },
          items: [
            {
              id: 'answer',
              role: 'assistant',
              firstSeq: 2,
              seq,
              content: [{ type: 'text', text: 'v' + seq }],
            },
          ],
          hasMore: false,
          nextCursor: seq,
        };
      });
    const view = renderHook(
      ({ liveIndex, version }) =>
        useAgentTranscript({
          client,
          threadId: 't',
          runs: source,
          active: true,
          run: {
            ...source[0],
            liveIndex,
            info: { ...child, status: 'success', transcriptVersion: version },
          },
        }),
      { initialProps: { liveIndex: true, version: 2 } },
    );
    await waitFor(() => expect(view.result.current.loading).toBe(false));
    view.rerender({ liveIndex: false, version: 0 });
    view.rerender({ liveIndex: false, version: 2 });
    view.rerender({ liveIndex: true, version: 2 });
    expect(read).toHaveBeenCalledTimes(1);
    view.rerender({ liveIndex: true, version: 4 });
    await waitFor(() =>
      expect(JSON.stringify(view.result.current.messages)).toContain('v4'),
    );
    expect(read.mock.calls.map(([, , options]) => options?.after)).toEqual([
      0, 2,
    ]);
    view.unmount();
  });
  it('keeps only one visible detail active and resumes from its cursor when a new revision arrives', async () => {
    const client = clientForTest();
    const read = vi
      .spyOn(client.runs, 'getTranscript')
      .mockImplementation(async (_thread, id, options) => {
        const seq = (options?.after ?? 0) + 1;
        return {
          run: { ...child, id },
          items: [
            {
              id: 'answer',
              role: 'assistant',
              firstSeq: 1,
              seq,
              content: [{ type: 'text', text: 'text' + seq }],
            },
          ],
          hasMore: false,
          nextCursor: seq,
        };
      });
    const view = renderHook(
      ({ version, active }) =>
        useAgentTranscript({
          client,
          threadId: 't',
          runs: source,
          active,
          run: {
            ...source[0],
            liveIndex: true,
            info: { ...child, transcriptVersion: version },
          },
        }),
      { initialProps: { version: 1, active: true } },
    );
    await waitFor(() => expect(view.result.current.loading).toBe(false));
    view.rerender({ version: 1, active: true });
    expect(read).toHaveBeenCalledTimes(1);
    view.rerender({ version: 2, active: true });
    await waitFor(() =>
      expect(JSON.stringify(view.result.current.messages)).toContain('text2'),
    );
    expect(read.mock.calls[1][2]?.after).toBe(1);
    expect(JSON.stringify(view.result.current.messages)).not.toContain('text1');
    view.rerender({ version: 3, active: false });
    expect(read).toHaveBeenCalledTimes(2);
    view.unmount();
  });
});
