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
    expect(onShowMessage).toHaveBeenCalledWith('parent-message');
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
