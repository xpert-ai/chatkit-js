import { act, renderHook } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import type { ThreadControlView } from '@xpert-ai/xpert-sdk';
import { useChatRunControl } from './useChatRunControl';

const actions: ThreadControlView['actions'] = {
  canPause: false,
  canResume: false,
  canTerminate: false,
  canSend: false,
  canQueue: false,
  canRetry: false,
  canRespond: false,
};
function options(
  state: ThreadControlView['state'],
  capabilities: Partial<ThreadControlView['actions']> = {},
) {
  const view: ThreadControlView = {
    version: 1,
    threadId: 'thread',
    runId: 'run',
    revision: '2',
    state,
    actions: { ...actions, ...capabilities },
  };
  const value: Parameters<typeof useChatRunControl>[0] = {
    branchState: {
      current: {
        thread_id: 'thread',
        created_at: '',
        updated_at: '',
        metadata: {},
        values: {},
        interrupts: {},
        status: 'busy',
        controlView: view,
        runControl: {
          executionId: 'old-run',
          state: 'paused',
          pauseId: 'old-token',
        },
      },
      refresh: vi.fn(async () => undefined),
    },
    isChangingBranch: false,
    activeBranchRef: { current: 'thread' },
    stream: {
      threadId: 'thread',
      activeRunId: 'run',
      isLoading: false,
      isThreadInterrupted: true,
      stop: vi.fn(async () => undefined),
      pauseRun: vi.fn(async () => undefined),
      resumeRun: vi.fn(async () => undefined),
    },
  };
  return { value, view };
}
describe('authoritative controls and delayed acknowledgements', () => {
  it('allows termination while the control view is still unavailable, without guessing pause support', async () => {
    const { value } = options('running');
    value.branchState.current!.controlView = undefined;
    value.branchState.current!.runControl = {
      executionId: 'run',
      state: 'running',
    };
    value.stream.isLoading = true;
    value.stream.isThreadInterrupted = false;
    const { result } = renderHook(() => useChatRunControl(value));

    expect(result.current.canPauseRun).toBe(false);
    expect(result.current.canStopRun).toBe(true);
    await act(() => result.current.handleComposerRunControl('pause'));
    expect(value.stream.pauseRun).not.toHaveBeenCalled();
    await act(() => result.current.handleComposerRunControl('stop'));
    expect(value.stream.stop).toHaveBeenCalledWith('run');
  });

  it('allows the active stream to terminate while the first control-view read is pending', async () => {
    const { value } = options('running');
    value.branchState.current!.controlView = undefined;
    value.branchState.controlUnavailable = true;
    value.stream.isLoading = true;
    value.stream.isThreadInterrupted = false;
    const { result } = renderHook(() => useChatRunControl(value));

    expect(result.current.canStopRun).toBe(true);
    await act(() => result.current.handleComposerRunControl('stop'));
    expect(value.stream.stop).toHaveBeenCalledWith('run');
  });

  it('does not resume from an old pause id without a current control view', async () => {
    const { value } = options('paused');
    value.branchState.current!.controlView = undefined;
    value.branchState.current!.status = 'paused';
    const { result } = renderHook(() => useChatRunControl(value));

    expect(result.current.canResumeRun).toBe(false);
    await act(() => result.current.handleComposerRunControl('resume'));
    expect(value.stream.resumeRun).not.toHaveBeenCalled();
  });

  it('closes both controls while the public view belongs to a replacement run', () => {
    const { value } = options('running', {
      canPause: true,
      canTerminate: true,
    });
    value.stream.isLoading = true;
    value.stream.activeRunId = 'replacement';
    const { result } = renderHook(() => useChatRunControl(value));

    expect(result.current.canPauseRun).toBe(false);
    expect(result.current.canStopRun).toBe(false);
  });

  it('does not expose a stop capability from an unavailable public view', () => {
    const { value } = options('running', {
      canPause: false,
      canTerminate: true,
    });
    value.branchState.controlUnavailable = true;
    const { result } = renderHook(() => useChatRunControl(value));

    expect(result.current.canPauseRun).toBe(false);
    expect(result.current.canStopRun).toBe(false);
  });

  it('keeps execution controls stable through repeated output reconnects until confirmed completion', () => {
    const { value, view } = options('running', {
      canPause: true,
      canTerminate: true,
    });
    value.stream.isThreadInterrupted = false;
    const { result, rerender } = renderHook(() => useChatRunControl(value));
    for (const isLoading of [true, false, true, false]) {
      value.stream.isLoading = isLoading;
      value.stream.connectionState = isLoading ? 'connected' : 'reconnecting';
      rerender();
      expect(result.current.isRunActive).toBe(true);
      expect(result.current.canStopRun).toBe(true);
      expect(result.current.canSubmit).toBe(false);
    }
    value.stream.connectionState = 'connected';
    value.branchState.current!.controlView = {
      ...view,
      state: 'completed',
      actions: { ...actions, canSend: true },
    };
    rerender();
    expect(result.current.isRunActive).toBe(false);
    expect(result.current.canStopRun).toBe(false);
    expect(result.current.canSubmit).toBe(true);
    expect(value.stream.stop).not.toHaveBeenCalled();
  });
  it.each(['force', 'recover'] as const)(
    'only allows %s for the current confirmed stopping target',
    async (mode) => {
      const { value, view } = options('stopping', { canTerminate: true });
      const { result, rerender } = renderHook(() => useChatRunControl(value));
      expect(result.current.stopRecovery).toBeNull();
      value.branchState.current!.runControl = {
        state: 'terminating',
        executionId: 'run',
        recovery: mode,
      };
      value.branchState.controlUnavailable = true;
      rerender();
      await act(() => result.current.handleComposerRunControl('force'));
      expect(value.stream.stop).not.toHaveBeenCalled();
      value.branchState.controlUnavailable = false;
      rerender();
      expect(result.current.stopRecovery).toMatchObject({ mode, runId: 'run' });
      expect(result.current.canSubmit).toBe(false);
      await act(() => result.current.handleComposerRunControl('force'));
      expect(value.stream.stop).toHaveBeenCalledWith('run', 'force');
      expect(value.branchState.refresh).toHaveBeenCalledTimes(1);
      value.branchState.current!.controlView = {
        ...view,
        state: 'stopped',
        actions: { ...actions, canSend: true },
      };
      rerender();
      expect(result.current.canSubmit).toBe(true);
      expect(result.current.stopRecovery).toBeNull();
      await act(() => result.current.handleComposerRunControl('force'));
      expect(value.stream.stop).toHaveBeenCalledTimes(1);
    },
  );
  it('retains accepted stop through unavailable reads, and opens send only on confirmed settlement', async () => {
    const { value, view } = options('running', {
      canTerminate: true,
      canPause: true,
      canQueue: true,
    });
    const { result, rerender } = renderHook(() => useChatRunControl(value));
    await act(() => result.current.handleComposerRunControl('stop'));
    value.branchState.controlUnavailable = true;
    rerender();
    expect(result.current.controlStatus).toBe('stopping');
    expect(result.current.canSubmit).toBe(false);
    expect(result.current.canStopRun).toBe(false);
    await act(() => result.current.handleComposerRunControl('stop'));
    expect(value.stream.stop).toHaveBeenCalledTimes(1);
    value.branchState.controlUnavailable = false;
    value.branchState.current!.controlView = {
      ...view,
      revision: '3',
      state: 'stopped',
      actions: { ...actions, canSend: true },
    };
    rerender();
    expect(result.current.canSubmit).toBe(true);
    expect(result.current.canResumeRun).toBe(false);
  });
  it('keeps necessary input enabled during pause without permitting a new run', () => {
    const { value } = options('input_required', {
      canRespond: true,
      canTerminate: true,
    });
    const { result, rerender } = renderHook(() => useChatRunControl(value));
    expect(result.current.canRespond).toBe(true);
    expect(result.current.canSubmit).toBe(false);
    expect(result.current.canResumeRun).toBe(false);
    value.branchState.controlUnavailable = true;
    rerender();
    expect(result.current.canRespond).toBe(false);
  });
  it('never revives old raw paused controls when the public view is stopping', async () => {
    const { value } = options('stopping');
    const { result } = renderHook(() => useChatRunControl(value));
    await act(() => result.current.handleComposerRunControl('resume'));
    expect(value.stream.resumeRun).not.toHaveBeenCalled();
    expect(result.current.isRunPaused).toBe(false);
    expect(result.current.controlStatus).toBe('stopping');
  });
  it('binds pause/resume to the public run and opaque token', async () => {
    const { value, view } = options('paused', { canResume: true });
    view.pauseId = 'current-token';
    const { result } = renderHook(() => useChatRunControl(value));
    await act(() => result.current.handleComposerRunControl('resume'));
    expect(value.stream.resumeRun).toHaveBeenCalledWith('run', 'current-token');
  });
  it('can recover despite a hung stop response and ignores its late acknowledgement', async () => {
    const { value, view } = options('running', { canTerminate: true });
    let release!: () => void;
    value.stream.isLoading = true;
    value.stream.stop = vi
      .fn()
      .mockImplementationOnce(
        () =>
          new Promise<void>((resolve) => {
            release = resolve;
          }),
      )
      .mockResolvedValue(undefined);
    const { result, rerender } = renderHook(() => useChatRunControl(value));
    let pending!: Promise<void>;
    act(() => {
      pending = result.current.handleComposerRunControl('stop');
    });
    value.branchState.current!.controlView = { ...view, state: 'stopping' };
    value.branchState.current!.runControl = {
      state: 'terminating',
      executionId: 'run',
      recovery: 'force',
    };
    rerender();
    await act(() => result.current.handleComposerRunControl('force'));
    expect(value.stream.stop).toHaveBeenNthCalledWith(2, 'run', 'force');
    value.branchState.current!.controlView = {
      ...view,
      state: 'stopped',
      actions: { ...actions, canSend: true },
    };
    rerender();
    expect(result.current.isRunActive).toBe(false);
    expect(result.current.canSubmit).toBe(true);
    await act(async () => {
      release();
      await pending;
    });
    expect(result.current.isStoppingRun).toBe(false);
  });
  it('ignores a late stop acknowledgement after switching threads', async () => {
    const { value } = options('running', { canTerminate: true });
    let release!: () => void;
    value.stream.stop = vi.fn(
      () =>
        new Promise<void>((resolve) => {
          release = resolve;
        }),
    );
    const { result, rerender } = renderHook(() => useChatRunControl(value));
    let pending!: Promise<void>;
    act(() => {
      pending = result.current.handleComposerRunControl('stop');
    });
    value.activeBranchRef.current = 'new';
    value.stream.threadId = 'new';
    value.branchState.current = {
      thread_id: 'new',
      created_at: '',
      updated_at: '',
      metadata: {},
      values: {},
      interrupts: {},
      status: 'idle',
    };
    rerender();
    await act(async () => {
      release();
      await pending;
    });
    expect(result.current.isStoppingRun).toBe(false);
    expect(value.branchState.refresh).not.toHaveBeenCalled();
  });
  it('does not send controls to a snapshot from the previous run while the new stream is active', async () => {
    const { value } = options('running', {
      canPause: true,
      canTerminate: true,
      canQueue: true,
    });
    value.stream.isLoading = true;
    value.stream.activeRunId = 'replacement';
    const { result } = renderHook(() => useChatRunControl(value));
    await act(() => result.current.handleComposerRunControl('stop'));
    expect(value.stream.stop).not.toHaveBeenCalled();
    expect(result.current.canPauseRun).toBe(false);
    expect(result.current.canStopRun).toBe(false);
    expect(result.current.canSubmit).toBe(false);
  });
});
