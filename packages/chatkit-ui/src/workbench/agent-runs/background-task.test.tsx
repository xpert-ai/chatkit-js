import { act, renderHook, waitFor } from '@testing-library/react';
import { describe, it, expect, vi } from 'vitest';
import { Client } from '@xpert-ai/xpert-sdk';
import {
  backgroundActivity,
  backgroundInfo,
  BACKGROUND_TASKS_VIEW_KEY,
} from './background-task';
import { useBackgroundTasks } from './useBackgroundTasks';
import { useAgentTranscript } from './useAgentTranscript';
import type { WorkbenchRuntime } from '../WorkbenchRuntime';

const task = {
  id: 'job',
  title: '施工配图',
  status: 'running',
  attempt: 1,
  conversationId: 'dest',
  threadId: 'worker',
  createdAt: '2026-12-01T10:00:00Z',
  updatedAt: '2026-12-01T10:01:00Z',
  transcriptVersion: 1,
};
const ref = { conversationId: 'dest', executionId: 'job', threadId: 'worker' };
function fixture() {
  const client = new Client({ apiUrl: 'https://example.invalid/api/ai' });
  const get = vi.fn();
  client.runs.getTranscript = get;
  const select = vi.fn(),
    open = vi.fn();
  const stream = {
    client,
    threadId: 'source',
    projectId: 'project',
    agentActivity: backgroundActivity({ backgroundTasks: [task] }),
  } as WorkbenchRuntime;
  return { get, select, open, stream, client };
}
const page = (text: string) => ({
  run: task,
  hasMore: false,
  nextCursor: 1,
  items: [
    {
      id: 'reply',
      firstSeq: 1,
      seq: 1,
      role: 'assistant' as const,
      content: [{ type: 'text' as const, text }],
    },
  ],
});

describe('independent task history', () => {
  it('keeps the executor avatar across discovery and history without changing the job title', () => {
    const avatar = { url: '/illustrator.webp', background: '#fff' };
    const job = { ...task, avatar: { ...avatar, privateField: 'hidden' } };
    const [item] = backgroundActivity({ backgroundTasks: [job] });
    expect(item).toMatchObject({ title: task.title, avatar });
    expect(item.avatar).not.toHaveProperty('privateField');
    expect(backgroundInfo(job)?.avatar).toEqual(item.avatar);
    expect(backgroundInfo(task)).not.toHaveProperty('avatar');
    expect(backgroundInfo({ ...task, avatar: { url: 42 } })).not.toHaveProperty(
      'avatar',
    );
  });
  it('indexes only safe fields, keeps retries separate, and uses the latest state per attempt', () => {
    const items = backgroundActivity({
      backgroundTasks: [
        { ...task, attempt: -1 },
        null,
        task,
        { ...task, status: 'success', inputs: 'private' },
        { ...task, id: 'retry', attempt: 2 },
      ],
    });
    expect(items).toHaveLength(2);
    expect(items[0]).toMatchObject({
      id: 'job',
      status: 'success',
      backgroundTask: { attempt: 1 },
    });
    expect(items[0]).not.toHaveProperty('inputs');
    expect(items[1].backgroundTask?.attempt).toBe(2);
    expect(backgroundActivity({})).toEqual([]);
  });
  it('separates same-name jobs from nested workers and tracks retries and removals by source', () => {
    const { stream, select, open } = fixture();
    const jobs = backgroundActivity({
      backgroundTasks: [
        { ...task, id: 'first', anchorMessageId: 'one', status: 'failed' },
        { ...task, id: 'another', anchorMessageId: 'two' },
        { ...task, id: 'retry', anchorMessageId: 'one', attempt: 2 },
      ],
    });
    stream.agentActivity = [
      ...jobs,
      {
        id: 'nested',
        title: task.title,
        invocationKind: 'sub_agent',
        parentId: 'other',
      },
    ];
    const { result, rerender } = renderHook(() =>
      useBackgroundTasks(stream, 'source', true, select, open),
    );
    expect(result.current.runs).toHaveLength(3);
    expect(result.current.byMessage.get('one')?.map((r) => r.id)).toEqual([
      'first',
      'retry',
    ]);
    act(() => result.current.show('retry'));
    stream.agentActivity = [jobs[1]];
    rerender();
    expect(result.current.selectedId).toBeNull();
    expect(result.current.byMessage.has('one')).toBe(false);
    expect(result.current.byMessage.get('two')?.[0].id).toBe('another');
  });
  it('opens the same execution from a manager reference, closes, and isolates scopes', async () => {
    const { stream, get, select, open } = fixture();
    const view = renderHook(
      ({ scope }) => useBackgroundTasks(stream, scope, true, select, open),
      { initialProps: { scope: 'source' } },
    );
    await act(async () => {
      expect((await view.result.current.openReference(ref)).success).toBe(true);
    });
    expect(get).not.toHaveBeenCalled();
    expect(select).toHaveBeenCalledWith(BACKGROUND_TASKS_VIEW_KEY);
    expect(view.result.current.selectedId).toBe(task.id);
    act(() => view.result.current.close());
    expect(view.result.current.opened).toBe(false);
    act(() => view.result.current.show(null));
    expect(view.result.current.opened).toBe(true);
    view.rerender({ scope: 'other' });
    expect(view.result.current.selectedId).toBeNull();
    expect(
      (await view.result.current.openReference({ ...ref, projectId: 'wrong' }))
        .success,
    ).toBe(false);
    expect(get).not.toHaveBeenCalled();
  });
  it('looks up historical targets explicitly and fails closed when authorization is lost', async () => {
    const { stream, get, select, open } = fixture();
    stream.agentActivity = [];
    const view = renderHook(() =>
      useBackgroundTasks(stream, 'source', true, select, open),
    );
    get.mockResolvedValueOnce(page('working'));
    await act(async () => {
      await view.result.current.openReference(ref);
    });
    expect(get).toHaveBeenCalledWith(
      'source',
      'job',
      expect.objectContaining({
        background: true,
        targetConversationId: 'dest',
        targetThreadId: 'worker',
      }),
    );
    expect(view.result.current.selectedId).toBe(task.id);
    get.mockRejectedValueOnce({ status: 403 });
    await act(async () => {
      expect(await view.result.current.openReference(ref)).toEqual({
        success: false,
        code: 'execution_load_failed',
      });
    });
    expect(view.result.current.runs).toEqual([]);
    view.unmount();
  });
  it('finishes a slow job read before applying the newest notification', async () => {
    const { client, get } = fixture();
    let finish!: (value: ReturnType<typeof page>) => void;
    get
      .mockReturnValueOnce(
        new Promise((resolve) => {
          finish = resolve;
        }),
      )
      .mockResolvedValueOnce(page('latest'));
    const view = renderHook(
      ({ revision }) => {
        const run = {
          id: task.id,
          info: backgroundInfo({ ...task, transcriptVersion: revision })!,
          liveIndex: true,
          segments: [],
        };
        return useAgentTranscript({
          client,
          threadId: 'source',
          active: true,
          run,
          runs: [run],
        });
      },
      { initialProps: { revision: 1 } },
    );
    view.rerender({ revision: 2 });
    view.rerender({ revision: 3 });
    expect(get).toHaveBeenCalledTimes(1);
    await act(async () => {
      finish(page('first'));
    });
    await waitFor(() =>
      expect(view.result.current.messages[0]?.content).toEqual([
        { type: 'text', text: 'latest' },
      ]),
    );
    expect(get).toHaveBeenCalledTimes(2);
  });
  it('replaces live text in place and clears stale detail after revocation', async () => {
    const { client, get } = fixture();
    get
      .mockResolvedValueOnce(page('partial'))
      .mockResolvedValueOnce(page('final'))
      .mockRejectedValueOnce({ status: 404 });
    const view = renderHook(
      ({ revision }) => {
        const run = {
          id: task.id,
          info: backgroundInfo({ ...task, transcriptVersion: revision })!,
          liveIndex: true,
          segments: [],
        };
        return useAgentTranscript({
          client,
          threadId: 'source',
          active: true,
          run,
          runs: [run],
        });
      },
      { initialProps: { revision: 1 } },
    );
    await waitFor(() =>
      expect(view.result.current.messages[0]?.content).toEqual([
        { type: 'text', text: 'partial' },
      ]),
    );
    view.rerender({ revision: 2 });
    await waitFor(() =>
      expect(view.result.current.messages[0]?.content).toEqual([
        { type: 'text', text: 'final' },
      ]),
    );
    expect(get).toHaveBeenLastCalledWith(
      'source',
      'job',
      expect.objectContaining({ after: 0, background: true }),
    );
    view.rerender({ revision: 3 });
    await waitFor(() => expect(view.result.current.failed).toBe(true));
    expect(view.result.current.messages).toEqual([]);
  });
});
