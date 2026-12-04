import { fireEvent, render, screen } from '@testing-library/react';
import type {
  ChatTaskSummaryOutput,
  ChatkitMessage,
} from '@xpert-ai/chatkit-types';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { setLanguage } from '../../i18n';
import { collectLiveTaskSummary } from '../../lib/task-summary';
import { ThemeProvider } from '../../providers/Theme';
import { MessageFileActivity } from './FileActivity';
import { FileDeliveryList } from './FileDeliveryList';

function outputs(count: number): ChatTaskSummaryOutput[] {
  return Array.from({ length: count }, (_, index) => ({
    id: `file-${index}`,
    title: 'attachment.pdf',
    kind: 'document',
    mimeType: 'application/pdf',
    origin: 'tool',
    resource: {
      type: 'artifact',
      artifactId: `artifact-${index}`,
      artifactVersionId: `version-${index}`,
    },
  }));
}

beforeEach(() => setLanguage('en-US'));

describe('file delivery disclosure', () => {
  it('keeps short lists directly accessible without an extra control', () => {
    render(
      <FileDeliveryList
        outputs={outputs(3)}
        messageId="message"
        onOpenResource={vi.fn()}
      />,
    );
    expect(screen.getAllByRole('button')).toHaveLength(3);
    expect(screen.queryByRole('button', { expanded: false })).toBeNull();
  });

  it('opens the correct saved version even when collapsed files have identical names', () => {
    const onOpen = vi.fn();
    const files = outputs(9);
    render(
      <FileDeliveryList
        outputs={files}
        messageId="message"
        onOpenResource={onOpen}
      />,
    );
    expect(
      screen.getAllByRole('button', { name: 'Open attachment.pdf' }),
    ).toHaveLength(3);
    const more = screen.getByRole('button', {
      name: 'Show more (6 remaining)',
    });
    expect(more).toHaveAttribute('aria-expanded', 'false');
    fireEvent.click(more);
    const cards = screen.getAllByRole('button', {
      name: 'Open attachment.pdf',
    });
    expect(cards).toHaveLength(9);
    fireEvent.click(cards[8]);
    expect(onOpen).toHaveBeenCalledExactlyOnceWith(
      files[8].resource,
      'message',
      'attachment.pdf',
    );
    fireEvent.click(screen.getByRole('button', { name: 'Show less' }));
    expect(
      screen.getAllByRole('button', { name: 'Open attachment.pdf' }),
    ).toHaveLength(3);
  });

  it('preserves the user choice across message updates, resets for a different message and keeps the complete summary', () => {
    const message: ChatkitMessage = {
      id: 'first',
      type: 'assistant',
      content: '',
      taskSummary: { version: 1, outputs: outputs(8) },
    };
    const ui = render(
      <ThemeProvider>
        <MessageFileActivity message={message} />
      </ThemeProvider>,
    );
    fireEvent.click(
      screen.getByRole('button', { name: 'Show more (5 remaining)' }),
    );
    const updated = {
      ...message,
      taskSummary: { version: 1 as const, outputs: outputs(9) },
    };
    ui.rerender(
      <ThemeProvider>
        <MessageFileActivity message={updated} />
      </ThemeProvider>,
    );
    expect(
      screen.getAllByRole('button', { name: 'Open attachment.pdf' }),
    ).toHaveLength(9);
    expect(
      collectLiveTaskSummary({
        messages: [
          { id: updated.id, content: '', taskSummary: updated.taskSummary },
        ],
      }).outputs,
    ).toHaveLength(9);
    ui.rerender(
      <ThemeProvider>
        <MessageFileActivity message={{ ...updated, id: 'second' }} />
      </ThemeProvider>,
    );
    expect(
      screen.getAllByRole('button', { name: 'Open attachment.pdf' }),
    ).toHaveLength(3);
    expect(
      screen.getByRole('button', { name: 'Show more (6 remaining)' }),
    ).toHaveAttribute('aria-expanded', 'false');
  });
});
