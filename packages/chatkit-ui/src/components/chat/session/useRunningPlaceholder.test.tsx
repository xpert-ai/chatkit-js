import { act, cleanup, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { setLanguage } from '../../../i18n';
import {
  getRunStartedAt,
  useRunningPlaceholder,
} from './useRunningPlaceholder';

const now = Date.parse('2026-12-12T08:00:00Z');
const props: Parameters<typeof useRunningPlaceholder>[0] = {
  scope: 'thread-1',
  runId: 'run-1',
  startedAt: null,
  running: true,
  enabled: true,
  placeholder: 'Ask anything',
};

describe('running composer placeholder', () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date', 'setInterval', 'clearInterval'] });
    vi.setSystemTime(now);
    setLanguage('zh-CN');
  });
  afterEach(() => {
    cleanup();
    vi.useRealTimers();
    setLanguage('en-US');
  });

  it('restores the current turn duration, ticks each second, and localizes units', () => {
    const { result, unmount } = renderHook(() =>
      useRunningPlaceholder({
        ...props,
        startedAt: now - 1068000,
      }),
    );
    expect(result.current).toBe('处理中，已用时 17分钟 48秒');
    act(() => vi.advanceTimersByTime(1000));
    expect(result.current).toBe('处理中，已用时 17分钟 49秒');
    act(() => setLanguage('en-US'));
    expect(result.current).toBe('Working, elapsed 17m 49s');
    act(() => vi.advanceTimersByTime(3600000));
    expect(result.current).toBe('Working, elapsed 1h 17m 49s');
    unmount();
    expect(vi.getTimerCount()).toBe(0);
  });

  it('tracks a turn before fullscreen and keeps its origin through presentation changes', () => {
    const { result, rerender } = renderHook(useRunningPlaceholder, {
      initialProps: { ...props, enabled: false },
    });
    expect(result.current).toBe('Ask anything');
    act(() => vi.advanceTimersByTime(48000));
    rerender(props);
    expect(result.current).toBe('处理中，已用时 48秒');
    rerender({ ...props, enabled: false });
    act(() => vi.advanceTimersByTime(12000));
    rerender(props);
    expect(result.current).toBe('处理中，已用时 1分钟 0秒');
  });

  it('preserves submission time when the server assigns thread and run IDs', () => {
    const initialProps: Parameters<typeof useRunningPlaceholder>[0] = {
      ...props,
      scope: null,
      runId: null,
    };
    const { result, rerender } = renderHook(useRunningPlaceholder, {
      initialProps,
    });
    act(() => vi.advanceTimersByTime(5000));
    rerender(props);
    expect(result.current).toBe('处理中，已用时 5秒');
    rerender({ ...props, startedAt: now - 1000 });
    expect(result.current).toBe('处理中，已用时 6秒');
    rerender({ ...props, startedAt: now + 2000 });
    expect(result.current).toBe('处理中，已用时 6秒');
  });

  it('resets for a new run or thread and never reuses the previous turn timestamp', () => {
    const { result, rerender } = renderHook(useRunningPlaceholder, {
      initialProps: props,
    });
    act(() => vi.advanceTimersByTime(5000));
    rerender({ ...props, runId: 'run-2' });
    expect(result.current).toBe('处理中，已用时 0秒');
    act(() => vi.advanceTimersByTime(5000));
    rerender({ ...props, scope: 'thread-2', runId: 'run-2' });
    expect(result.current).toBe('处理中，已用时 0秒');
    rerender({ ...props, runId: null, running: false });
    expect(result.current).toBe('Ask anything');
    rerender({ ...props, runId: null });
    expect(result.current).toBe('处理中，已用时 0秒');
  });

  it('restores the configured placeholder and stops ticking while inactive', () => {
    const { result, rerender } = renderHook(useRunningPlaceholder, {
      initialProps: props,
    });
    act(() => vi.advanceTimersByTime(5000));
    rerender({ ...props, running: false });
    expect(result.current).toBe('Ask anything');
    expect(vi.getTimerCount()).toBe(0);
    act(() => vi.advanceTimersByTime(5000));
    rerender(props);
    expect(result.current).toBe('处理中，已用时 10秒');
  });

  it('clamps future server timestamps to zero', () => {
    const { result } = renderHook(() =>
      useRunningPlaceholder({ ...props, startedAt: now + 1000 }),
    );
    expect(result.current).toBe('处理中，已用时 0秒');
  });
});

it('uses only this run’s root execution or message timestamps, ignoring prior turns and children', () => {
  const messages = [
    {
      id: 'answer',
      type: 'ai',
      content: '',
      executionId: 'run-1',
      createdAt: '2026-12-12T08:01:00Z',
      agentRuns: [
        { id: 'old-run', isRoot: true, startedAt: '2026-12-11T08:00:00Z' },
        { id: 'child', runId: 'run-1', startedAt: '2026-12-12T08:02:00Z' },
        { id: 'run-1', startedAt: '2026-12-12T08:00:00Z' },
      ],
    },
  ];
  expect(getRunStartedAt(messages, 'run-1')).toBe(now);
  expect(getRunStartedAt(messages, 'run-2')).toBeNull();
  expect(getRunStartedAt(messages, null)).toBeNull();
  expect(getRunStartedAt([{ ...messages[0], agentRuns: [] }], 'run-1')).toBe(
    now + 60000,
  );
  expect(
    getRunStartedAt(
      [{ ...messages[0], createdAt: 'invalid', agentRuns: [] }],
      'run-1',
    ),
  ).toBeNull();
});
