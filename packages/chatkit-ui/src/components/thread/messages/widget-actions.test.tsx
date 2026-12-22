import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
} from '@testing-library/react';
import { A2UIProvider, useA2UI, type Types } from '@xpert-ai/a2ui-react';
import { describe, expect, it, vi } from 'vitest';
import { HTTPError } from '@xpert-ai/xpert-sdk';
import { StreamContext } from '../../../providers/stream/context';
import type { StreamContextType } from '../../../providers/stream/types';
import { WidgetActions } from './widget-actions';
import { WidgetMessage } from './widget';
import {
  encodeWidgetAgentAction,
  parseWidgetAgentAction,
} from '@xpert-ai/chatkit-types';
import { WidgetActionReceipt } from './widget-action-receipt';
import { widgetActionText } from '../../../lib/widget-action-text';

function Buttons() {
  const { sendAction } = useA2UI();
  return (
    <>
      {['report.approve', 'help.open'].map((actionId) => (
        <button
          key={actionId}
          onClick={() =>
            sendAction({
              type: 'a2ui.action',
              actionId,
              context: { choice: 'yes' },
            })
          }
        >
          {actionId}
        </button>
      ))}
    </>
  );
}

// Two distinct controls intentionally submit the same server action.
function choice(
  id: string,
  label: string,
  primary: boolean,
): Types.ComponentInstance[] {
  const child = id + '-label';
  return [
    { id: child, component: { Text: { text: { literalString: label } } } },
    {
      id,
      component: {
        Button: {
          child,
          primary,
          action: {
            name: 'review',
            context: [{ key: 'choice', value: { literalString: label } }],
          },
        },
      },
    },
  ];
}

function setup(
  submit = vi.fn().mockResolvedValue({ refresh: 'thread' }),
  generated = false,
) {
  const loadThread = vi.fn().mockResolvedValue(undefined);
  const refreshWidget = vi.fn().mockResolvedValue(undefined);
  const host = vi.fn();
  const agentSubmit = vi
    .fn<StreamContextType['submit']>()
    .mockImplementation(async (_input, options) => {
      options?.onRunAccepted?.();
    });
  function tree(
    threadId: string,
    loading = false,
    requiresIdleThread = false,
    messages: StreamContextType['messages'] = [],
    inlineWidgetRetry?: StreamContextType['inlineWidgetRetry'],
    readOnly = false,
  ) {
    const stream = {
      threadId,
      isLoading: loading,
      inlineWidgetRetry,
      loadThread,
      refreshWidget,
      submit: agentSubmit,
      messages,
      client: { threads: { submitWidgetAction: submit } },
    };
    return (
      <StreamContext.Provider value={stream as unknown as StreamContextType}>
        <A2UIProvider onAction={host}>
          {generated ? (
            <WidgetMessage
              readOnly={readOnly}
              messageId="message"
              widgetId="widget"
              data={{
                type: 'Widget',
                widgets: [
                  {
                    name: inlineWidgetRetry ? 'submitted' : 'form',
                    serverActions: inlineWidgetRetry ? [] : ['review'],
                    agentActions: inlineWidgetRetry ? [] : ['submit_form'],
                    requiresIdleThread: true,
                    messages: [
                      {
                        dataModelUpdate: {
                          surfaceId: '@default',
                          contents: [{ key: 'name', valueString: '' }],
                        },
                      },
                      {
                        surfaceUpdate: {
                          surfaceId: '@default',
                          components: [
                            {
                              id: 'root',
                              component: {
                                Column: {
                                  children: {
                                    explicitList: [
                                      'field',
                                      'cancel',
                                      'approve',
                                      'submit',
                                    ],
                                  },
                                },
                              },
                            },
                            {
                              id: 'field',
                              component: {
                                TextField: {
                                  label: { literalString: 'Name' },
                                  text: { path: '/name' },
                                },
                              },
                            },
                            ...choice('cancel', 'Cancel', false),
                            ...choice('approve', 'Approve', true),
                            {
                              id: 'label',
                              component: {
                                Text: {
                                  text: { literalString: 'Submit form' },
                                },
                              },
                            },
                            {
                              id: 'submit',
                              component: {
                                Button: {
                                  child: 'label',
                                  action: {
                                    name: 'submit_form',
                                    context: [
                                      { key: 'name', value: { path: '/name' } },
                                    ],
                                  },
                                },
                              },
                            },
                          ],
                        },
                      },
                      {
                        beginRendering: { surfaceId: '@default', root: 'root' },
                      },
                    ],
                  },
                ],
              }}
            />
          ) : (
            <WidgetActions
              messageId="message"
              widgetId="widget"
              serverActions={['report.approve']}
              requiresIdleThread={requiresIdleThread}
            >
              <Buttons />
            </WidgetActions>
          )}
        </A2UIProvider>
      </StreamContext.Provider>
    );
  }
  const view = render(tree('original'));
  return { view, tree, submit, agentSubmit, loadThread, refreshWidget, host };
}

describe('Widget action destinations', () => {
  it('offers a status check only on the failed terminal card and never resubmits its action', () => {
    const { view, tree, submit } = setup(undefined, true);
    const retry = vi.fn();
    const info = { messageId: 'message', widgetId: 'widget', checking: false, retry };
    const button = () => screen.queryByRole('button', { name: 'Check status and continue' });
    view.rerender(tree('original', false, false, [], { ...info, widgetId: 'other' }));
    expect(button()).toBeNull();
    view.rerender(tree('original', false, false, [], info, true));
    expect(button()).toBeNull();
    view.rerender(tree('original', false, false, [], info));
    fireEvent.click(screen.getByRole('button', { name: 'Check status and continue' }));
    expect(retry).toHaveBeenCalledTimes(1);
    view.rerender(tree('original', false, false, [], { ...info, checking: true }));
    expect(button()).toBeDisabled();
    expect(submit).not.toHaveBeenCalled();
  });

  it('shows loading only on the clicked button until the requested refresh completes', async () => {
    const { submit, loadThread, host } = setup(undefined, true);
    let finish!: () => void;
    loadThread.mockReturnValueOnce(
      new Promise<void>((resolve) => {
        finish = resolve;
      }),
    );
    const cancel = await screen.findByRole('button', { name: 'Cancel' });
    const approve = screen.getByRole('button', { name: 'Approve' });
    fireEvent.click(cancel);
    expect(cancel).toHaveAttribute('aria-busy', 'true');
    expect(cancel.querySelector('svg[aria-hidden="true"]')).toBeInTheDocument();
    expect(approve).not.toHaveAttribute('aria-busy');
    expect(approve.querySelector('svg')).toBeNull();
    expect(approve).toBeDisabled();
    expect(screen.getByRole('textbox')).toBeDisabled();
    fireEvent.click(approve);
    await waitFor(() => expect(loadThread).toHaveBeenCalledWith('original'));
    expect(submit).toHaveBeenCalledExactlyOnceWith('original', {
      messageId: 'message',
      widgetId: 'widget',
      action: 'review',
      context: { choice: 'Cancel' },
    });
    expect(host).not.toHaveBeenCalled();
    expect(cancel).toHaveAccessibleName('Cancel');
    expect(cancel).toHaveAttribute('aria-busy', 'true');
    await act(async () => finish());
    expect(cancel).not.toHaveAttribute('aria-busy');
    expect(cancel.querySelector('svg')).toBeNull();
    expect(approve).toBeEnabled();
  });

  it('clears a failed action and moves loading to the retry target', async () => {
    const { submit } = setup(undefined, true);
    submit
      .mockRejectedValueOnce(new Error('Try again'))
      .mockResolvedValueOnce({});
    const approve = await screen.findByRole('button', { name: 'Approve' });
    const cancel = screen.getByRole('button', { name: 'Cancel' });
    fireEvent.click(approve);
    expect(approve).toHaveAttribute('aria-busy', 'true');
    expect(await screen.findByRole('alert')).toHaveTextContent('Try again');
    expect(approve).not.toHaveAttribute('aria-busy');
    expect(cancel).toBeEnabled();
    fireEvent.click(cancel);
    expect(cancel).toHaveAttribute('aria-busy', 'true');
    expect(approve).not.toHaveAttribute('aria-busy');
    await waitFor(() => expect(cancel).toBeEnabled());
    expect(cancel).not.toHaveAttribute('aria-busy');
    expect(screen.queryByRole('alert')).toBeNull();
  });

  it('recognizes persisted submissions and shows values without internal routing fields', async () => {
    const action = {
      name: 'submit_form',
      messageId: 'message',
      widgetId: 'widget',
      widgetName: 'form',
      surfaceId: 'widget-message:widget',
      timestamp: '2026-11-20T00:00:00Z',
      context: { name: 'Ada' },
    };
    const content = encodeWidgetAgentAction(action);
    expect(parseWidgetAgentAction(content)).toEqual(action);
    expect(widgetActionText(content)).toBe('name: Ada');
    expect(parseWidgetAgentAction('[A2UI action] {"action":{}}')).toBeNull();
    expect(parseWidgetAgentAction('Ordinary text')).toBeNull();
    const { view, tree, agentSubmit } = setup(undefined, true);
    view.unmount();
    const restored = render(
      tree('original', false, false, [
        { id: 'receipt', type: 'human', content },
      ]),
    );
    expect(
      await screen.findByRole('button', { name: 'Submit form' }),
    ).toBeDisabled();
    expect(screen.getByRole('textbox')).toHaveValue('Ada');
    expect(agentSubmit).not.toHaveBeenCalled();
    restored.unmount();
    render(<WidgetActionReceipt action={action} />);
    expect(screen.getByText('Ada')).toBeInTheDocument();
    expect(screen.queryByText('widget-message:widget')).toBeNull();
  });

  it('does not disable a different conversation when an earlier submission is accepted', async () => {
    const { agentSubmit, view, tree } = setup(undefined, true);
    let accept: (() => void) | undefined;
    agentSubmit.mockImplementationOnce(
      (_input, options) =>
        new Promise<void>((resolve) => {
          accept = () => {
            options?.onRunAccepted?.();
            resolve();
          };
        }),
    );
    const button = await screen.findByRole('button', { name: 'Submit form' });
    fireEvent.click(button);
    expect(button).toHaveAttribute('aria-busy', 'true');
    view.rerender(tree('other'));
    const next = screen.getByRole('button', { name: 'Submit form' });
    expect(next).not.toHaveAttribute('aria-busy');
    await act(async () => accept?.());
    expect(screen.getByRole('button', { name: 'Submit form' })).toBeEnabled();
    expect(agentSubmit).toHaveBeenCalledWith(
      expect.anything(),
      expect.objectContaining({ threadId: 'original' }),
    );
  });

  it('keeps input local and submits the edited value once to the originating conversation', async () => {
    const { agentSubmit, submit, host, view, tree } = setup(undefined, true);
    const field = await screen.findByRole('textbox');
    fireEvent.change(field, { target: { value: 'Ada' } });
    expect(agentSubmit).not.toHaveBeenCalled();
    view.rerender(tree('original'));
    expect(field).toHaveValue('Ada');
    const button = screen.getByRole('button', { name: 'Submit form' });
    fireEvent.click(button);
    fireEvent.click(button);
    await waitFor(() => expect(button).toBeDisabled());
    expect(button).not.toHaveAttribute('aria-busy');
    expect(agentSubmit).toHaveBeenCalledTimes(1);
    expect(agentSubmit).toHaveBeenCalledWith(
      { input: { input: expect.stringContaining('"context":{"name":"Ada"}') } },
      expect.objectContaining({ threadId: 'original' }),
    );
    expect(JSON.stringify(agentSubmit.mock.calls[0][0])).toContain(
      'submit_form',
    );
    expect(submit).not.toHaveBeenCalled();
    expect(host).not.toHaveBeenCalled();
  });

  it('permits retry after Agent rejection and never auto-submits restored cards', async () => {
    const { agentSubmit, view, tree } = setup(undefined, true);
    agentSubmit.mockRejectedValueOnce(new Error('Disconnected'));
    const button = await screen.findByRole('button', { name: 'Submit form' });
    fireEvent.click(button);
    expect(await screen.findByRole('alert')).toHaveTextContent('Disconnected');
    expect(button).toBeEnabled();
    fireEvent.click(button);
    await waitFor(() => expect(button).toBeDisabled());
    view.rerender(tree('other'));
    expect(screen.getByRole('button', { name: 'Submit form' })).toBeEnabled();
    expect(agentSubmit).toHaveBeenCalledTimes(2);
  });

  it('preserves host actions and routes declared actions directly to their message', async () => {
    const { submit, loadThread, host } = setup();
    fireEvent.click(screen.getByText('help.open'));
    expect(host).toHaveBeenCalledExactlyOnceWith({
      type: 'a2ui.action',
      actionId: 'help.open',
      context: { choice: 'yes' },
    });
    expect(submit).not.toHaveBeenCalled();
    fireEvent.click(screen.getByText('report.approve'));
    await waitFor(() =>
      expect(loadThread).toHaveBeenCalledExactlyOnceWith('original'),
    );
    expect(submit).toHaveBeenCalledExactlyOnceWith('original', {
      messageId: 'message',
      widgetId: 'widget',
      action: 'report.approve',
      context: { choice: 'yes' },
    });
    expect(host).toHaveBeenCalledTimes(1);
  });

  it('refreshes a stale decision during an answer without replaying it or replacing the thread', async () => {
    const { submit, refreshWidget, loadThread, view, tree } = setup(
      vi.fn().mockRejectedValue(new HTTPError(409, '{"message":"Assistance expired"}')),
    );
    view.rerender(tree('original', true));
    fireEvent.click(screen.getByText('report.approve'));
    await waitFor(() => expect(refreshWidget).toHaveBeenCalledExactlyOnceWith(
      'original', 'message', 'widget', expect.any(Function),
    ));
    expect(submit).toHaveBeenCalledTimes(1);
    expect(loadThread).not.toHaveBeenCalled();
  });

  it('reads only the target card after a widget action and never loads thread history', async () => {
    const { refreshWidget, loadThread, agentSubmit } = setup(vi.fn().mockResolvedValue({ refresh: 'widget' }));
    fireEvent.click(screen.getByText('report.approve'));
    await waitFor(() => expect(refreshWidget).toHaveBeenCalledExactlyOnceWith('original', 'message', 'widget', expect.any(Function)));
    expect(loadThread).not.toHaveBeenCalled();
    expect(agentSubmit).not.toHaveBeenCalled();
  });

  it('retries only the read when a committed action cannot be refreshed', async () => {
    const { refreshWidget, submit, loadThread } = setup(vi.fn().mockResolvedValue({ refresh: 'widget' }));
    refreshWidget.mockRejectedValueOnce(new Error('read failed'));
    fireEvent.click(screen.getByText('report.approve'));
    const retry = await screen.findByText('Retry loading');
    fireEvent.click(retry);
    await waitFor(() => expect(refreshWidget).toHaveBeenCalledTimes(2));
    expect(submit).toHaveBeenCalledTimes(1);
    expect(loadThread).not.toHaveBeenCalled();
  });

  it('submits once and ignores a refresh for a thread the user has left', async () => {
    let resolve!: (value: { refresh: string }) => void;
    const { view, tree, loadThread, submit } = setup(
      vi.fn(
        () =>
          new Promise((r) => {
            resolve = r;
          }),
      ),
    );
    const button = screen.getByText('report.approve');
    fireEvent.click(button);
    fireEvent.click(button);
    expect(submit).toHaveBeenCalledTimes(1);
    view.rerender(tree('other'));
    await act(async () => resolve({ refresh: 'thread' }));
    expect(loadThread).not.toHaveBeenCalled();
  });

  it('waits for the active run only when the surface requires an idle thread', async () => {
    const { view, tree, submit } = setup();
    view.rerender(tree('original', true, true));
    const button = screen.getByText('report.approve');
    expect(button).toBeDisabled();
    fireEvent.click(button);
    expect(submit).not.toHaveBeenCalled();
    view.rerender(tree('original', true));
    fireEvent.click(button);
    await waitFor(() => expect(submit).toHaveBeenCalledTimes(1));
  });

  it('surfaces a rejection, permits retry, and honors a result requiring no refresh', async () => {
    const { loadThread, host } = setup(
      vi
        .fn()
        .mockRejectedValueOnce(new Error('Select a value'))
        .mockResolvedValue({}),
    );
    const button = screen.getByText('report.approve');
    fireEvent.click(button);
    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Select a value',
    );
    fireEvent.click(button);
    await waitFor(() => expect(button).toBeEnabled());
    expect(screen.queryByRole('alert')).toBeNull();
    expect(host).not.toHaveBeenCalled();
    expect(loadThread).not.toHaveBeenCalled();
  });
});
