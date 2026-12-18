import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { describe, expect, it, vi, beforeEach } from 'vitest';
import {
  createResourceCardContent,
  readResourceSurface,
  type ConversationResourceCard,
} from '@xpert-ai/chatkit-types';
import { MessageResourceCards } from './index';
import {
  offer,
  respond,
} from '../../../../resource-cards/action-fixtures.test-helpers';
import type { ExecuteResourceAction } from '../../../../resource-cards/gateway';

const { execute, updateComposer } = vi.hoisted(() => ({
  execute: vi.fn<ExecuteResourceAction>(),
  updateComposer: vi.fn(),
}));
vi.mock('../../../../providers/stream/context', async () => {
  const { createContext } = await import('react');
  return {
    StreamContext: createContext({
      client: { resourceCards: { execute } },
      runtimeScopeReady: true,
      conversationId: 'conversation',
      assistantId: 'assistant',
    }),
  };
});
vi.mock('../../../../providers/ParentMessenger', async () => {
  const { createContext } = await import('react');
  return { ParentMessengerContext: createContext({ updateComposer }) };
});
const data: ConversationResourceCard = {
  resource: { namespace: 'sample', type: 'observation', id: 'id' },
  title: 'Original panel',
  open: { target: 'workbench.view', viewKey: 'stock', selectionId: 'row' },
  revision: 2,
  actions: ['refresh', 'quote', 'review', 'confirm'].map(offer),
};

function show(source = data) {
  render(
    <MessageResourceCards
      message={{
        id: 'outer',
        type: 'assistant',
        content: [
          { ...createResourceCardContent(source), messageId: 'source-message' },
        ],
      }}
    />,
  );
}

describe('personal resource actions', () => {
  beforeEach(() => {
    execute.mockReset();
    updateComposer.mockReset();
  });

  it('refreshes only the same resource and appends a server-authorized quote to the editor', async () => {
    execute
      .mockImplementationOnce(
        respond({
          card: {
            ...data,
            title: 'Updated panel',
            revision: 9,
            css: '.title { font-weight: 700; }',
          },
        }),
      )
      .mockImplementationOnce(respond({ text: 'Authorized quote' }));
    show({ ...data, css: '.title { font-weight: 400; }' });
    expect(screen.getByText('Original panel').style.fontWeight).toBe('400');
    expect(screen.queryByText('Offered review')).not.toBeInTheDocument();
    expect(screen.queryByText('Offered confirm')).not.toBeInTheDocument();
    expect(execute).not.toHaveBeenCalled();
    fireEvent.click(screen.getByText('Offered refresh'));
    expect((await screen.findByText('Updated panel')).style.fontWeight).toBe(
      '700',
    );
    expect(execute.mock.calls[0][0]).toMatchObject({
      actionId: offer('refresh').id,
      conversationId: 'conversation',
      assistantId: 'assistant',
      messageId: 'source-message',
      input: {},
    });
    expect(execute.mock.calls[0][0]).not.toHaveProperty('groupId');
    fireEvent.click(screen.getByText('Offered quote'));
    await waitFor(() =>
      expect(updateComposer).toHaveBeenCalledWith({
        text: '「Authorized quote」 ',
        appendText: true,
      }),
    );
    expect(execute.mock.calls[1][0].expectedRevision).toBe(9);
  });

  it('rejects refresh substitution and mismatched quote receipts without exposing text', async () => {
    execute
      .mockImplementationOnce(
        respond({
          card: {
            ...data,
            resource: { ...data.resource, id: 'other' },
            title: 'Other panel',
            revision: 9,
          },
        }),
      )
      .mockImplementationOnce(
        respond({ text: 'Not authorized' }, { idempotencyKey: 'other' }),
      );
    show();
    fireEvent.click(screen.getByText('Offered refresh'));
    await screen.findByRole('status');
    expect(screen.queryByText('Other panel')).not.toBeInTheDocument();
    fireEvent.click(screen.getByText('Offered quote'));
    await waitFor(() =>
      expect(screen.getByRole('status')).toHaveTextContent(
        /unconfirmed|尚未确认/,
      ),
    );
    expect(updateComposer).not.toHaveBeenCalled();
  });

  it('renders only declared actions and blocks disabled actions', () => {
    show({
      ...data,
      actions: [{ ...offer('refresh'), enabled: false }, offer('other')],
    });
    expect(screen.getByText('Offered refresh')).toBeDisabled();
    expect(screen.queryByText('Offered quote')).not.toBeInTheDocument();
    expect(screen.queryByText('Offered other')).not.toBeInTheDocument();
  });

  function surface(
    name: string,
    extra: Record<string, unknown> = {},
  ): ConversationResourceCard['presentation'] {
    return {
      kind: 'a2ui',
      version: '0.8',
      messages: [
        {
          surfaceUpdate: {
            surfaceId: 'local',
            components: [
              {
                id: 'label',
                component: {
                  Text: { text: { literalString: 'Untrusted custom title' } },
                },
              },
              {
                id: 'control',
                component: {
                  Button: { child: 'label', action: { name, ...extra } },
                },
              },
            ],
          },
        },
        { beginRendering: { surfaceId: 'local', root: 'control' } },
      ],
    };
  }

  it('places an A2UI button once using the offer label and server action, without Widget dispatch', async () => {
    execute.mockImplementation(respond({ text: 'Quoted' }));
    show({ ...data, presentation: surface(offer('quote').id) });
    const button = screen.getByText('Offered quote');
    expect(screen.getByTestId('resource-surface')).toContainElement(button);
    expect(
      screen.queryByText('Untrusted custom title'),
    ).not.toBeInTheDocument();
    fireEvent.click(button);
    await waitFor(() => expect(updateComposer).toHaveBeenCalledOnce());
    expect(execute.mock.calls[0][0]).toMatchObject({
      actionId: offer('quote').id,
      input: {},
    });
  });

  it('rejects undeclared operations, payload injection, and direct confirmation from a surface', () => {
    expect(
      readResourceSurface(surface('other:resource-card.refresh'), data.actions),
    ).toBeNull();
    expect(
      readResourceSurface(
        surface(offer('refresh').id, { context: [] }),
        data.actions,
      ),
    ).toBeNull();
    expect(
      readResourceSurface(surface(offer('confirm').id), data.actions),
    ).toBeNull();
  });
});
