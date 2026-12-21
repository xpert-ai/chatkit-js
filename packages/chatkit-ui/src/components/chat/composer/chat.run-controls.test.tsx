import { act, fireEvent, screen, waitFor } from '@testing-library/react';
import type { Thread, ThreadControlView } from '@xpert-ai/xpert-sdk';
import { describe, expect, it, vi } from 'vitest';
import { mocks, renderChat, setupChatTest } from '../testing/chat-fixture';

function activeRun() {
  const thread: Thread = {
    thread_id: 'thread-1',
    created_at: '',
    updated_at: '',
    metadata: {},
    values: {},
    interrupts: {},
    status: 'busy',
    runControl: { executionId: 'run-1', state: 'running' },
    controlView: {
      version: 1,
      threadId: 'thread-1',
      runId: 'run-1',
      revision: '1',
      state: 'running',
      actions: {
        canPause: true,
        canResume: false,
        canTerminate: true,
        canSend: false,
        canQueue: false,
        canRetry: false,
        canRespond: false,
      },
    },
  };
  mocks.stream.threadId = thread.thread_id;
  mocks.stream.conversationId = 'conversation-1';
  mocks.stream.activeRunId = 'run-1';
  mocks.stream.isLoading = true;
  mocks.stream.client.conversations.listThreads = vi.fn(async () => [thread]);
  mocks.stream.client.threads.getControlView = vi.fn(async () => thread.controlView!);
  mocks.stream.pauseRun.mockImplementation(async () => {
    thread.status = 'paused';
    thread.runControl = {
      executionId: 'run-1',
      state: 'paused',
      pauseId: 'pause-1',
    };
    thread.controlView = {
      ...thread.controlView!,
      state: 'paused',
      pauseId: 'pause-1',
      actions: { ...thread.controlView!.actions, canPause: false, canResume: true },
    };
  });
  return thread;
}

describe('composer pause, resume and termination', () => {
  setupChatTest();

  it('pauses with the primary action and resumes the same run from the start action', async () => {
    activeRun();
    renderChat();
    await waitFor(() =>
      expect(mocks.stream.client.threads.getControlView).toHaveBeenCalled(),
    );
    expect(
      screen.queryByRole('button', { name: 'threadControl.stop' }),
    ).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'stop' }));
    await waitFor(() =>
      expect(mocks.stream.pauseRun).toHaveBeenCalledWith('run-1'),
    );
    const resume = await screen.findByRole('button', { name: 'resume' });
    await waitFor(() => expect(resume).not.toBeDisabled());
    const stop = screen.getByRole('button', { name: 'threadControl.stop' });
    expect(
      stop.compareDocumentPosition(resume) & Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
    fireEvent.click(resume);
    await waitFor(() =>
      expect(mocks.stream.resumeRun).toHaveBeenCalledWith('run-1', 'pause-1'),
    );
    expect(mocks.stream.stop).not.toHaveBeenCalled();
    expect(mocks.stream.submit).not.toHaveBeenCalled();
  });

  it('uses termination when the runtime does not support pause', async () => {
    const thread = activeRun();
    const controlView: ThreadControlView = {
      version: 1,
      threadId: 'thread-1',
      runId: 'run-1',
      revision: '1',
      state: 'running',
      actions: {
        canPause: false,
        canResume: false,
        canTerminate: true,
        canSend: false,
        canQueue: false,
        canRetry: false,
        canRespond: false,
      },
    };
    thread.controlView = controlView;
    mocks.stream.client.threads.getControlView = vi.fn(async () => controlView);
    renderChat();
    fireEvent.click(await screen.findByRole('button', { name: 'stop' }));
    await waitFor(() =>
      expect(mocks.stream.stop).toHaveBeenCalledWith('run-1'),
    );
    expect(mocks.stream.pauseRun).not.toHaveBeenCalled();
  });

  it('terminates from the left Stop action while pause acknowledgement is pending', async () => {
    activeRun();
    let acknowledgePause: () => void = () => {};
    mocks.stream.pauseRun.mockImplementationOnce(
      () =>
        new Promise<void>((resolve) => {
          acknowledgePause = resolve;
        }),
    );
    renderChat();
    await waitFor(() =>
      expect(mocks.stream.client.threads.getControlView).toHaveBeenCalled(),
    );
    fireEvent.click(screen.getByRole('button', { name: 'stop' }));
    expect(
      await screen.findByRole('button', { name: 'resume' }),
    ).toBeDisabled();
    fireEvent.click(screen.getByRole('button', { name: 'threadControl.stop' }));
    await waitFor(() =>
      expect(mocks.stream.stop).toHaveBeenCalledWith('run-1'),
    );
    expect(mocks.stream.resumeRun).not.toHaveBeenCalled();
    expect(mocks.stream.submit).not.toHaveBeenCalled();
    await act(async () => acknowledgePause());
  });
});
