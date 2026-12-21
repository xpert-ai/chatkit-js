import { Client } from '@xpert-ai/xpert-sdk';
import { fireEvent, render, screen } from '@testing-library/react';
import { expect, it, vi } from 'vitest';
import { ThemeProvider } from '../../providers/Theme';
import { ExternalAssistantView } from './ExternalAssistantView';
import { collectExternalAssistantRuns } from './external-assistant-runs';

it.each(['transcript', 'bubbles'] as const)(
  'keeps sub-agent navigation and status together above the shared %s messages',
  (mode) => {
    const runs = collectExternalAssistantRuns([
      {
        id: 'parent-message',
        type: 'assistant',
        executionId: 'parent',
        content: [],
        agentRuns: [
          {
            id: 'review',
            parentId: 'parent',
            invocationKind: 'sub_agent',
            title: 'Reviewer',
            inputs: { input: 'Review this draft' },
            status: 'success',
            elapsedTime: 3400,
            worker: {
              context: 'fork',
              returnMode: 'async',
              notification: 'received',
              incomplete: true,
              items: [{ kind: 'message', id: 'reply', text: 'Approved' }],
            },
          },
        ],
      },
    ]);
    const onShowMessage = vi.fn();
    const { container } = render(
      <ExternalAssistantView
        runs={runs}
        selectedId="review"
        messages={[]}
        messagePresentation={{ mode }}
        onSelect={vi.fn()}
        onShowMessage={onShowMessage}
        onLoadMore={vi.fn()}
      />,
      { wrapper: ThemeProvider },
    );
    const header = container.querySelector('header');
    expect(
      screen.getByRole('region', { name: 'Sub-agents' }),
    ).toBeInTheDocument();
    for (const label of [
      'Reviewer',
      'Main chat',
      'Inherited history',
      'Background',
      'Parent notified',
      'Partial activity',
      'Done',
      '3.4s',
    ]) {
      expect(header).toContainElement(screen.getByText(label));
    }
    fireEvent.click(screen.getByRole('button', { name: 'Main chat' }));
    expect(onShowMessage).toHaveBeenCalledWith('parent-message', 'review');
    const input = screen.getByText('Review this draft');
    expect(input.closest('[data-human-bubble]')).toHaveClass(
      'rounded-chat-panel',
    );
    expect(input.closest('[data-message-presentation]')).toHaveAttribute(
      'data-message-presentation',
      mode,
    );
    expect(screen.getByText('Approved')).toBeInTheDocument();
  },
);

it('returns from one sub-agent transcript to the complete execution list', () => {
  const runs = collectExternalAssistantRuns([
    {
      id: 'parent-message',
      type: 'assistant',
      executionId: 'parent',
      content: [],
      agentRuns: [
        {
          id: 'review',
          parentId: 'parent',
          invocationKind: 'sub_agent',
          title: 'Reviewer',
          status: 'success',
        },
        {
          id: 'writer',
          parentId: 'parent',
          invocationKind: 'sub_agent',
          title: 'Writer',
          status: 'success',
        },
      ],
    },
  ]);
  const onSelect = vi.fn();
  const view = render(
    <ExternalAssistantView
      runs={runs}
      selectedId="review"
      messages={[]}
      onSelect={onSelect}
      onLoadMore={vi.fn()}
    />,
    { wrapper: ThemeProvider },
  );

  fireEvent.click(screen.getByRole('button', { name: 'Back to executions' }));
  expect(onSelect).toHaveBeenCalledExactlyOnceWith(null);

  view.rerender(
    <ExternalAssistantView
      runs={runs}
      selectedId={null}
      messages={[]}
      onSelect={onSelect}
      onLoadMore={vi.fn()}
    />,
  );
  expect(
    screen.getByRole('button', { name: 'View execution: Reviewer' }),
  ).toBeInTheDocument();
  expect(
    screen.getByRole('button', { name: 'View execution: Writer' }),
  ).toBeInTheDocument();
});

it('groups executions by activity and exposes the latest message with a right-side time', ({
  onTestFinished,
}) => {
  const clock = vi
    .spyOn(Date, 'now')
    .mockReturnValue(Date.parse('2026-12-19T12:00:00Z'));
  onTestFinished(() => clock.mockRestore());
  const runs = collectExternalAssistantRuns([
    {
      id: 'active-message',
      type: 'assistant',
      executionId: 'parent',
      content: [
        {
          type: 'text',
          text: 'analyzing canTerminate and canPause logic',
          executionId: 'active',
          parentExecutionId: 'parent',
        },
      ],
      agentRuns: [
        {
          id: 'active',
          parentId: 'parent',
          invocationKind: 'sub_agent',
          title: 'Control logic',
          status: 'running',
          createdAt: new Date(Date.now() - 8_000).toISOString(),
        },
      ],
    },
    {
      id: 'completed-message',
      type: 'assistant',
      executionId: 'parent',
      content: [
        {
          type: 'text',
          text: '流水线层的结论：',
          executionId: 'completed',
          parentExecutionId: 'parent',
        },
      ],
      agentRuns: [
        {
          id: 'completed',
          parentId: 'parent',
          invocationKind: 'sub_agent',
          title: 'Pipeline logic',
          status: 'success',
          endedAt: new Date(Date.now() - 5 * 60_000).toISOString(),
          startedAt: new Date(Date.now() - 6 * 60_000).toISOString(),
        },
      ],
    },
  ]);
  render(
    <ExternalAssistantView
      runs={runs}
      selectedId={null}
      messages={[]}
      onSelect={vi.fn()}
      onLoadMore={vi.fn()}
    />,
    { wrapper: ThemeProvider },
  );

  expect(screen.getByText('Active · 1')).toBeInTheDocument();
  expect(screen.getByText('Completed · 1')).toBeInTheDocument();
  expect(
    screen.getByText('analyzing canTerminate and canPause logic'),
  ).toBeInTheDocument();
  expect(screen.getByText('流水线层的结论：')).toBeInTheDocument();
  expect(screen.getByText(/8\.0s/)).toBeInTheDocument();
  expect(screen.getByText(/5 minutes ago/)).toBeInTheDocument();
});

it('labels the execution view as experts for external Xpert runs', () => {
  const runs = collectExternalAssistantRuns([
    {
      id: 'parent-message',
      type: 'assistant',
      executionId: 'parent',
      content: [],
      agentRuns: [
        {
          id: 'expert',
          parentId: 'parent',
          invocationKind: 'external_assistant',
          xpertName: 'Finance expert',
          title: 'Finance expert',
          status: 'success',
        },
      ],
    },
  ]);

  render(
    <ExternalAssistantView
      runs={runs}
      selectedId={null}
      messages={[]}
      onSelect={vi.fn()}
      onLoadMore={vi.fn()}
    />,
    { wrapper: ThemeProvider },
  );

  expect(screen.getByRole('region', { name: 'Experts' })).toBeInTheDocument();
  expect(
    screen.getByRole('button', { name: 'View execution: Finance expert' }),
  ).toBeInTheDocument();
});

it('opens a delegated expert using only thread permissions', async () => {
  const client = new Client({ apiUrl: 'https://example.com/api/ai' });
  const getProfile = vi
    .spyOn(client.assistants, 'get')
    .mockRejectedValue(new Error('forbidden'));
  const info = {
    id: 'delegated',
    parentId: 'parent',
    xpertId: 'other-assistant',
    invocationKind: 'external_assistant' as const,
    status: 'success',
    transcriptVersion: 2,
    title: 'Reviewer',
  };
  const getTranscript = vi.fn().mockResolvedValue({
    run: info,
    items: [
      {
        id: 'reply',
        firstSeq: 2,
        seq: 2,
        role: 'assistant',
        content: [{ type: 'text', text: 'Reviewed' }],
      },
    ],
    nextCursor: 2,
    hasMore: false,
  });
  Object.assign(client.runs, { getTranscript });
  render(
    <ExternalAssistantView
      client={client}
      threadId="thread"
      runs={[{ id: info.id, info, segments: [] }]}
      selectedId={info.id}
      messages={[]}
      onSelect={vi.fn()}
      onLoadMore={vi.fn()}
    />,
    { wrapper: ThemeProvider },
  );
  expect(await screen.findByText('Reviewed')).toBeInTheDocument();
  expect(screen.getByRole('region', { name: 'Experts' })).toBeInTheDocument();
  expect(getProfile).not.toHaveBeenCalled();
});
