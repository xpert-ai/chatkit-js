import { StrictMode } from 'react';
import { act, render, screen, waitFor } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import {
  mocks,
  setupHistoryTests,
} from './providers/stream/testing/history-fixture';
import { HostedApp } from './HostedApp';

const surface = vi.hoisted(() => {
  let finish!: () => void;
  const pending = new Promise<void>((resolve) => {
    finish = resolve;
  });
  return { pending, finish };
});
vi.mock('./AppSurface', async () => {
  await surface.pending;
  const { useStreamContext } = await import('./providers/Stream');
  return {
    default: function Surface() {
      const stream = useStreamContext();
      return <div>{stream.conversationId}</div>;
    },
  };
});

describe('hosted startup', () => {
  setupHistoryTests();
  it('restores the initial thread once while the rendering chunk is pending', async () => {
    mocks.isParentAvailable = true;
    mocks.sendCommand.mockResolvedValue({
      secret: 'cs-x-ready',
      organizationId: 'org',
    });
    render(
      <StrictMode>
        <HostedApp
          initialClientSecret=""
          options={{
            initialThread: 'thread-1',
            api: {
              apiUrl: '/api',
              xpertId: 'assistant-1',
              getClientSecret: vi.fn(),
            },
          }}
          parent={{ isParentAvailable: true, sendCommand: mocks.sendCommand }}
        />
      </StrictMode>,
    );
    await waitFor(() => expect(mocks.searchMessages).toHaveBeenCalledOnce());
    expect(screen.queryByText('conversation-thread-1')).toBeNull();
    await act(async () => surface.finish());
    expect(
      await screen.findByText('conversation-thread-1'),
    ).toBeInTheDocument();
    expect(mocks.getThread).toHaveBeenCalledOnce();
    expect(
      mocks.sendCommand.mock.calls.filter(
        ([name]) => name === 'onGetClientSecret',
      ),
    ).toHaveLength(1);
  });
});
