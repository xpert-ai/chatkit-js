import { renderHook } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import type { ChatKitAIMessage } from '../../providers/stream/types';
import { completedTurnSummary, useCompletedTurn } from './useCompletedTurn';

const reply = (
  status: string,
  id = 'reply-1',
  executionId = 'run-1',
): ChatKitAIMessage => ({
  type: 'ai',
  id,
  executionId,
  status,
  content: '已完成 **初始化文档**，请查看 `README.md`。',
});
const initial: Parameters<typeof useCompletedTurn>[0] = {
  threadId: 'thread-1',
  runId: 'run-1',
  running: true,
  blocked: false,
  messages: [reply('running')],
};

describe('completed turn notification source', () => {
  it('announces an observed completed turn with plain reply text exactly once', () => {
    const { result, rerender } = renderHook(useCompletedTurn, {
      initialProps: initial,
    });
    expect(result.current).toBeNull();
    const completed = {
      ...initial,
      running: false,
      messages: [reply('success')],
    };
    rerender(completed);
    expect(result.current).toMatchObject({
      id: 'thread-1:run-1',
      summary: '已完成 初始化文档，请查看 README.md。',
    });
    const notification = result.current;
    rerender({ ...completed, messages: [...completed.messages] });
    expect(result.current).toBe(notification);
  });

  it('does not announce completed history on initial load', () => {
    const { result } = renderHook(() =>
      useCompletedTurn({
        ...initial,
        running: false,
        messages: [reply('success')],
      }),
    );
    expect(result.current).toBeNull();
  });
  it('does not override an explicitly failed or interrupted reply with a completion hint', () => {
    const { result, rerender } = renderHook(useCompletedTurn, {
      initialProps: initial,
    });
    for (const status of ['failed', 'paused', 'aborted', 'running']) {
      rerender({
        ...initial,
        running: false,
        controlState: 'completed',
        messages: [reply(status)],
      });
      expect(result.current).toBeNull();
    }
  });

  it.each([
    'paused',
    'input_required',
    'failed',
    'stopped',
    'running',
  ] as const)('does not treat %s as successful completion', (controlState) => {
    const { result, rerender } = renderHook(useCompletedTurn, {
      initialProps: initial,
    });
    rerender({
      ...initial,
      running: false,
      controlState,
      messages: [reply('success')],
    });
    expect(result.current).toBeNull();
  });

  it('waits through interruptions, disconnects and delayed final messages', () => {
    const { result, rerender } = renderHook(useCompletedTurn, {
      initialProps: initial,
    });
    rerender({
      ...initial,
      running: false,
      blocked: true,
      messages: [reply('success')],
    });
    expect(result.current).toBeNull();
    rerender({ ...initial, running: false });
    expect(result.current).toBeNull();
    rerender({ ...initial, running: false, messages: [reply('success')] });
    expect(result.current?.id).toBe('thread-1:run-1');
  });

  it('clears notifications on a new turn and never borrows a previous reply', () => {
    const { result, rerender } = renderHook(useCompletedTurn, {
      initialProps: initial,
    });
    rerender({ ...initial, running: false, messages: [reply('success')] });
    expect(result.current).not.toBeNull();
    rerender({ ...initial, runId: 'run-2', messages: [reply('success')] });
    expect(result.current).toBeNull();
    rerender({
      ...initial,
      runId: 'run-2',
      running: false,
      messages: [reply('success')],
    });
    expect(result.current).toBeNull();
    rerender({
      ...initial,
      runId: 'run-2',
      running: false,
      messages: [reply('success', 'reply-2', 'run-2')],
    });
    expect(result.current?.id).toBe('thread-1:run-2');
  });

  it('clears completed notices when switching away and back to a conversation', () => {
    const { result, rerender } = renderHook(useCompletedTurn, {
      initialProps: initial,
    });
    const completed = {
      ...initial,
      running: false,
      messages: [reply('success')],
    };
    rerender(completed);
    expect(result.current).not.toBeNull();
    rerender({ ...completed, threadId: 'thread-2' });
    expect(result.current).toBeNull();
    rerender(completed);
    expect(result.current).toBeNull();
  });

  it('keeps an observed submission as thread/run IDs arrive', () => {
    const props: Parameters<typeof useCompletedTurn>[0] = {
      ...initial,
      threadId: null,
      runId: null,
      messages: [],
    };
    const { result, rerender } = renderHook(useCompletedTurn, {
      initialProps: props,
    });
    rerender(initial);
    rerender({
      ...initial,
      running: false,
      controlState: 'completed',
      messages: [reply('success')],
    });
    expect(result.current?.id).toBe('thread-1:run-1');
  });

  it('supports replies without execution IDs while excluding old completed messages', () => {
    const old = { ...reply('success', 'old'), executionId: undefined };
    const props = { ...initial, runId: null, messages: [old] };
    const { result, rerender } = renderHook(useCompletedTurn, {
      initialProps: props,
    });
    rerender({ ...props, running: false });
    expect(result.current).toBeNull();
    rerender({
      ...props,
      running: false,
      messages: [old, { ...reply('success', 'new'), executionId: undefined }],
    });
    expect(result.current?.id).toBe('thread-1:new');
  });
});

it('summarizes visible final text without reasoning or tool payloads', () => {
  expect(
    completedTurnSummary({
      ...reply('success'),
      content: [
        { type: 'text', text: 'Earlier progress' },
        { type: 'reasoning', text: 'Private reasoning' },
        { type: 'component', data: { secret: 'tool output' } },
        {
          type: 'text',
          text: '最终 **回复** [文档](https://example.com)\n第二行',
        },
      ],
    }),
  ).toBe('最终 回复 文档 第二行');
});
