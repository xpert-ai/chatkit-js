import { createResourceCardContent } from '@xpert-ai/chatkit-types';
import {
  offer,
  respond,
} from '../../resource-cards/action-fixtures.test-helpers';
import { act, fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { GroupRecord, type RecordActions } from './GroupRecord';

const group: RecordActions['group'] = {
  id: 'group',
  threadId: 'thread',
  viewerParticipantId: 'viewer',
  xpertId: 'main',
  title: 'Group',
  revision: 1,
  messages: [],
  runs: [],
  hasMore: false,
  members: [
    {
      id: 'recipient',
      kind: 'assistant',
      role: 'member',
      active: true,
      name: 'Reviewer',
      subjectId: 'reviewer',
    },
  ],
};
const card = createResourceCardContent({
  title: 'Inventory',
  resource: { namespace: 'group-record', type: 'observation', id: 'digest' },
  open: { target: 'workbench.view', viewKey: 'stock__movements' },
  revision: 3,
  actions: ['refresh', 'quote', 'review', 'confirm'].map(offer),
});
function setup(execute: RecordActions['execute']) {
  const append = vi.fn();
  const open = vi.fn().mockResolvedValue({ success: true, status: 'opened' });
  const view = (scope = group, source = card) => (
    <GroupRecord
      card={source}
      messageId="display"
      actions={{ group: scope, execute, append }}
      open={open}
    />
  );
  const { rerender } = render(view());
  return {
    append,
    open,
    update: (scope = group, source = card) => rerender(view(scope, source)),
  };
}
const click = async (name: RegExp) => {
  const button = await screen.findByRole('button', { name });
  await act(async () => {
    fireEvent.click(button);
  });
};

describe('group resource record', () => {
  it('refreshes an authorized ephemeral summary, then independently authorizes navigation', async () => {
    const execute = vi.fn<RecordActions['execute']>().mockImplementation(
      respond({
        text: 'Inbound batch 31',
        open: {
          target: 'workbench.view',
          viewKey: 'inventory',
          selectionId: 'authorized',
        },
      }),
    );
    const { append, open } = setup(execute);
    expect(execute).not.toHaveBeenCalled();
    await click(/Offered refresh/);
    expect(await screen.findByTestId('record-summary')).toHaveTextContent(
      'Inbound batch 31',
    );
    await click(/Hide summary|收起摘要/);
    expect(screen.queryByText('Inbound batch 31')).not.toBeInTheDocument();
    expect(append).not.toHaveBeenCalled();
    expect(open).not.toHaveBeenCalled();
    await click(/Open record|打开原件/);
    expect(execute).toHaveBeenCalledTimes(2);
    expect(execute.mock.calls[0][0]).not.toHaveProperty('expectedRevision');
    expect(open).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          open: {
            target: 'workbench.view',
            viewKey: 'inventory',
            selectionId: 'authorized',
          },
        }),
      }),
      'display',
    );
  });

  it('quotes only the public message alias, using a fresh intent and no client-selected resource', async () => {
    const execute = vi
      .fn<RecordActions['execute']>()
      .mockImplementation(respond({ text: 'Authorized reference' }));
    const { append } = setup(execute);
    await click(/Offered quote/);
    expect(append).toHaveBeenCalledWith('Authorized reference');
    expect(execute).toHaveBeenCalledOnce();
    const [request] = execute.mock.calls[0];
    expect(request).toMatchObject({
      protocolVersion: 1,
      actionId: offer('quote').id,
      groupId: 'group',
      assistantId: 'main',
      cardId: card.id,
      messageId: 'display',
      input: {},
      expectedRevision: 3,
    });
    expect(request).not.toHaveProperty('conversationId');
    expect(request.idempotencyKey).not.toBe(request.requestId);
  });

  it('discards cancelled grants and never retries after uncertain delivery', async () => {
    const execute = vi
      .fn<RecordActions['execute']>()
      .mockImplementationOnce(respond({ text: 'Review first', ticket: 'old' }))
      .mockImplementationOnce(
        respond({ text: 'Review second', ticket: 'fresh' }),
      )
      .mockRejectedValueOnce(new Error('unknown delivery'));
    setup(execute);
    await click(/Offered review/);
    await click(/Reviewer/);
    expect(await screen.findByText('Review first')).toBeInTheDocument();
    expect(screen.queryByText('old')).not.toBeInTheDocument();
    await click(/Cancel|取消/);
    expect(execute).toHaveBeenCalledOnce();
    await click(/Offered review/);
    await click(/Reviewer/);
    expect(await screen.findByText('Review second')).toBeInTheDocument();
    await click(/Offered confirm/);
    expect(await screen.findByRole('status')).toHaveTextContent(
      /unconfirmed|尚未确认/,
    );
    const intents = execute.mock.calls.map(([request]) => request);
    expect(intents[2]).toMatchObject({
      actionId: offer('confirm').id,
      expectedRevision: 9,
      input: { confirmed: true, ticket: 'fresh', recipientId: 'recipient' },
    });
    expect(new Set(intents.map((i) => i.idempotencyKey)).size).toBe(3);
    expect(execute).toHaveBeenCalledTimes(3);
    expect(screen.queryByText('Review second')).not.toBeInTheDocument();
    expect(screen.queryByText('Offered confirm')).not.toBeInTheDocument();
  });

  it('removes the grant if the chosen member leaves the group', async () => {
    const execute = vi
      .fn<RecordActions['execute']>()
      .mockImplementation(respond({ text: 'Review', ticket: 'grant' }));
    const { update } = setup(execute);
    await click(/Offered review/);
    await click(/Reviewer/);
    expect(await screen.findByText('Review')).toBeInTheDocument();
    update({ ...group, members: [] });
    update();
    expect(screen.queryByText('Offered confirm')).not.toBeInTheDocument();
    expect(execute).toHaveBeenCalledOnce();
  });

  it('ignores replies from a prior viewer even when the same card is still visible', async () => {
    let release!: () => void;
    const delayed = new Promise<void>((resolve) => {
      release = resolve;
    });
    const execute = vi
      .fn<RecordActions['execute']>()
      .mockImplementation(async (request) => {
        await delayed;
        return respond({ text: 'Old reference' })(request);
      });
    const { append, update } = setup(execute);
    await click(/Offered quote/);
    update({ ...group, viewerParticipantId: 'another-viewer' });
    expect(execute.mock.calls[0][1]?.signal?.aborted).toBe(true);
    await act(async () => {
      release();
      await delayed;
    });
    expect(append).not.toHaveBeenCalled();
  });

  it('requires an explicit refresh after a stale receipt and uses the new revision', async () => {
    const execute = vi
      .fn<RecordActions['execute']>()
      .mockImplementationOnce(
        respond(
          { text: 'Stale' },
          { outcome: 'stale', messageKey: 'resourceCard.actions.stale' },
        ),
      )
      .mockImplementation(respond({ text: 'New summary' }));
    const { append } = setup(execute);
    await click(/Offered quote/);
    expect(append).not.toHaveBeenCalled();
    expect(screen.getByText('Offered quote')).toBeDisabled();
    expect(execute).toHaveBeenCalledOnce();
    await click(/Offered refresh/);
    await click(/Offered quote/);
    expect(execute.mock.calls[2][0].expectedRevision).toBe(9);
  });
});
