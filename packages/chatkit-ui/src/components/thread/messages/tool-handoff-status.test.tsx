import React from 'react';
import { act, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { ThemeProvider } from '../../../providers/Theme';
import type { AssistantMessageWithAgentRuns } from '../../../lib/agent-run-render-tree';
import { interruptActiveAgentRunOnMessages } from '../../../lib/stream-agent-runs';
import { AssistantMessage } from './ai';

vi.mock('../../../i18n/useChatkitTranslation', () => ({
  useChatkitTranslation: () => ({
    i18n: { language: 'en-US' },
    t: (key: string) => key,
  }),
}));

type Message = AssistantMessageWithAgentRuns & { type: 'assistant' };
const waiting: Message = {
  id: 'reply',
  type: 'assistant',
  // A completed message segment does not imply a completed execution.
  status: 'success',
  executionId: 'run',
  agentRuns: [
    {
      id: 'run',
      status: 'interrupted',
      error: null,
      startedAt: '2026-12-03T07:00:00Z',
      endedAt: '2026-12-03T07:00:00.364Z',
    },
  ],
  content: [
    {
      id: 'confirmation',
      type: 'component',
      executionId: 'run',
      data: {
        category: 'Tool',
        tool: 'request_assistance',
        title: 'Waiting for confirmation',
        status: 'running',
        created_date: '2026-12-03T07:00:00Z',
      },
    },
  ],
};

function ui(message: Message, running = false) {
  return <AssistantMessage message={message} isThreadRunning={running} />;
}

function toolRow() {
  return screen.getByRole('button', { name: /Waiting for confirmation/ });
}

afterEach(() => vi.useRealTimers());

describe('interrupted tool presentation', () => {
  it('keeps the actual wait neutral after message end, reload and during another run', () => {
    vi.useFakeTimers({ toFake: ['Date', 'setInterval', 'clearInterval'] });
    vi.setSystemTime(new Date('2026-12-03T07:05:00Z'));
    const first = render(ui(waiting), { wrapper: ThemeProvider });
    expect(toolRow()).toHaveTextContent('message.toolGroup.callStatus.paused');
    expect(toolRow()).not.toHaveClass('text-destructive');
    expect(screen.queryByText('message.toolGroup.failedCount')).toBeNull();
    expect(screen.getByText('message.toolGroup.paused')).toBeInTheDocument();
    // The run's suspension time is not a completed tool's receipt time.
    expect(toolRow()).not.toHaveTextContent('364ms');
    fireEvent.click(toolRow());
    expect(
      screen.getByText('message.toolGroup.outputPaused'),
    ).toBeInTheDocument();
    expect(
      first.container.querySelector('.ck-tool-call-running-text'),
    ).toBeNull();
    act(() => vi.advanceTimersByTime(60_000));
    expect(toolRow()).not.toHaveTextContent(/\d+(ms|s|m)/);
    first.unmount();
    render(ui(JSON.parse(JSON.stringify(waiting)), true), {
      wrapper: ThemeProvider,
    });
    expect(toolRow()).toHaveTextContent('message.toolGroup.callStatus.paused');
    expect(toolRow()).not.toHaveClass('text-destructive');
  });

  it('renders the same call running on resume, then completed from its real receipt', () => {
    const view = render(ui(waiting), { wrapper: ThemeProvider });
    const resumed: Message = {
      ...waiting,
      agentRuns: [{ id: 'run', status: 'running' }],
    };
    view.rerender(ui(resumed, true));
    expect(toolRow()).toHaveTextContent('message.toolGroup.callStatus.running');
    const completed: Message = {
      ...waiting,
      // A tool receipt may arrive before the run's status catches up.
      content: [
        {
          executionId: 'run',
          type: 'component',
          id: 'confirmation',
          data: {
            category: 'Tool',
            title: 'Waiting for confirmation',
            status: 'success',
            created_date: '2026-12-03T07:00:00Z',
            end_date: '2026-12-03T07:01:00Z',
            output: { state: 'resumed', humanConfirmed: true },
          },
        },
      ],
    };
    view.rerender(ui(completed, true));
    expect(toolRow()).toHaveTextContent('message.toolGroup.callStatus.success');
    expect(screen.queryByText('message.toolGroup.failedCount')).toBeNull();
    expect(screen.queryByText('message.toolGroup.paused')).toBeNull();
  });

  it.each(['error', 'failed', 'fail'])(
    'keeps a real %s execution failure red',
    (status) => {
      render(ui({ ...waiting, agentRuns: [{ id: 'run', status }] }), {
        wrapper: ThemeProvider,
      });
      expect(toolRow()).toHaveTextContent('message.toolGroup.callStatus.fail');
      expect(toolRow()).toHaveClass('text-destructive');
    },
  );

  it('does not hide an interruption that includes a real execution error', () => {
    render(
      ui({
        ...waiting,
        agentRuns: [
          { id: 'run', status: 'interrupted', error: 'Handoff expired' },
        ],
      }),
      { wrapper: ThemeProvider },
    );
    expect(toolRow()).toHaveTextContent('message.toolGroup.callStatus.fail');
    expect(toolRow()).toHaveClass('text-destructive');
  });

  it('preserves a failed tool receipt such as an expired handoff', () => {
    render(
      ui({
        ...waiting,
        content: [
          {
            id: 'confirmation',
            type: 'component',
            executionId: 'run',
            data: {
              category: 'Tool',
              title: 'Waiting for confirmation',
              status: 'fail',
              error: 'Handoff expired',
            },
          },
        ],
      }),
      { wrapper: ThemeProvider },
    );
    expect(toolRow()).toHaveTextContent('message.toolGroup.callStatus.fail');
    expect(toolRow()).toHaveClass('text-destructive');
    expect(screen.getAllByText('Handoff expired').length).toBeGreaterThan(0);
  });

  it.each(['canceled', 'cancelled'])(
    'renders explicit %s distinctly from waiting and failure',
    (status) => {
      render(ui({ ...waiting, agentRuns: [{ id: 'run', status }] }), {
        wrapper: ThemeProvider,
      });
      expect(toolRow()).toHaveTextContent(
        'message.toolGroup.callStatus.canceled',
      );
      expect(toolRow()).not.toHaveClass('text-destructive');
      expect(screen.queryByText('message.toolGroup.paused')).toBeNull();
    },
  );

  it('honors an accepted user cancellation even when the run status is interrupted', () => {
    const [cancelled] = interruptActiveAgentRunOnMessages(
      [
        {
          ...waiting,
          agentRuns: [{ id: 'run', status: 'running' }],
        },
      ],
      { activeRunId: 'run', hasActiveRun: true },
    );
    render(ui(cancelled), { wrapper: ThemeProvider });
    expect(toolRow()).toHaveTextContent(
      'message.toolGroup.callStatus.canceled',
    );
    expect(screen.queryByText('message.toolGroup.paused')).toBeNull();
  });
});
