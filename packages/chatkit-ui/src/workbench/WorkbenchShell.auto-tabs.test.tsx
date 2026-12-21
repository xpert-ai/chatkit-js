import {
  createResourceCardContent,
  type ChatKitWorkbenchNavigation,
} from '@xpert-ai/chatkit-types';
import { describe, expect, it } from 'vitest';
import { MessageResourceCards } from '../components/thread/messages/resource-cards';
import { fixture, setupWorkbenchTests } from './WorkbenchShell.test-fixture';
import { writeSideChatLayout } from './side-chat/side-chat-records';

const {
  act,
  render,
  screen,
  fireEvent,
  waitFor,
  vi,
  mocks,
  WorkbenchShell,
  workbenchLayoutKey,
  writeWorkbenchLayout,
  manifest,
  baseOptions,
  setObservedWidth,
  CHATKIT_INTERNAL_PARENT_EVENT,
} = fixture;

const projectId = 'project-1';
const guide = {
  ...manifest,
  key: 'provider__guide',
  title: { en_US: 'Guide' },
  workbench: { openMode: 'on-demand' as const },
};
const other = {
  ...manifest,
  key: 'provider__other',
  title: { en_US: 'Other' },
};
const onContext = () => {};
function maximized() {
  writeWorkbenchLayout(
    workbenchLayoutKey('/api/ai', 'organization-1', 'agent-1'),
    { open: true, expanded: true, chatWidth: null, workbenchSide: 'right' },
  );
}
function tab(name: string) {
  return screen.getByRole('tab', { name });
}
function selected(name: string) {
  expect(tab(name)).toHaveAttribute('aria-selected', 'true');
}

describe.each([
  { name: 'Computer', key: 'provider__computer' },
  { name: 'Documents', key: manifest.key },
])('auto Workbench tab $name', ({ name, key }) => {
  setupWorkbenchTests();
  const target = { ...manifest, key, title: { en_US: name } };
  const link: ChatKitWorkbenchNavigation = {
    projectId,
    view: { viewKey: key, layout: 'maximized' },
  };
  const card = createResourceCardContent({
    resource: { namespace: 'test', type: 'item', id: 'item-1' },
    title: 'Resource',
    open: { target: 'workbench.view', viewKey: key },
  });

  function shell(
    locale = 'en-US',
    navigation?: ChatKitWorkbenchNavigation,
    onNavigationChange = vi.fn(),
  ) {
    return (
      <WorkbenchShell
        options={{
          ...baseOptions,
          workbench: { enabled: true, navigation, onNavigationChange },
        }}
        locale={locale}
        onRequestContextChange={onContext}
      >
        <input aria-label="Draft" />
        <MessageResourceCards
          message={{ id: 'reply', type: 'assistant', content: [card] }}
        />
      </WorkbenchShell>
    );
  }

  it('keeps a focused draft when a saved maximized layout first discovers an auto tab', async () => {
    maximized();
    let finish!: (views: (typeof target)[]) => void;
    mocks.listSlotViews.mockReturnValue(
      new Promise((resolve) => {
        finish = resolve;
      }),
    );
    render(shell());
    setObservedWidth(1200);
    const draft = screen.getByLabelText('Draft');
    draft.focus();
    await act(async () => finish([target]));
    selected('Chat');
    expect(tab(name)).toBeVisible();
    expect(draft).toHaveFocus();
    expect(screen.queryByTestId('remote-view')).toBeNull();
  });

  it('lists an auto tab and its card without switching, then restores split without selecting it', async () => {
    maximized();
    mocks.listSlotViews
      .mockResolvedValueOnce([guide])
      .mockResolvedValue([guide, target]);
    const ui = render(shell());
    setObservedWidth(1200);
    await waitFor(() => selected('Chat'));
    const draft = screen.getByLabelText('Draft');
    draft.focus();
    ui.rerender(shell('en'));
    await screen.findByRole('tab', { name });
    selected('Chat');
    expect(draft).toHaveFocus();
    expect(screen.getByRole('button', { name: /Open Resource/ })).toBeEnabled();
    expect(screen.queryByTestId('remote-view')).toBeNull();
    fireEvent.click(screen.getByLabelText('Restore panel'));
    selected('New tab');
    expect(screen.queryByTestId('remote-view')).toBeNull();
    fireEvent.click(tab(name));
    selected(name);
    expect(screen.getByTestId('remote-view')).toBeVisible();
  });

  it('preserves another valid selection and falls back to Chat when it disappears', async () => {
    const navigation: ChatKitWorkbenchNavigation = {
      projectId,
      view: { viewKey: other.key, layout: 'maximized' },
    };
    const change = vi.fn();
    mocks.listSlotViews
      .mockResolvedValueOnce([other])
      .mockResolvedValueOnce([target, other])
      .mockResolvedValue([target]);
    const ui = render(shell('en-US', navigation, change));
    await waitFor(() => selected('Other'));
    ui.rerender(shell('en', navigation, change));
    await screen.findByRole('tab', { name });
    selected('Other');
    expect(change).not.toHaveBeenCalled();
    ui.rerender(shell('en-US', navigation, change));
    await waitFor(() => selected('Chat'));
    await waitFor(() =>
      expect(change).toHaveBeenCalledWith({ projectId, view: null }),
    );
    expect(change).toHaveBeenCalledTimes(1);
    fireEvent.click(screen.getByLabelText('Restore panel'));
    selected('New tab');
    expect(screen.queryByTestId('remote-view')).toBeNull();
  });

  it('returns to Chat when closing a view beside another auto tab', async () => {
    const change = vi.fn();
    mocks.listSlotViews.mockResolvedValue([
      other,
      { ...target, workbench: { openMode: 'auto', menu: { order: 20 } } },
    ]);
    render(shell('en-US', link, change));
    await waitFor(() => selected(name));
    fireEvent.click(
      screen.getByRole('button', { name: `Close views: ${name}` }),
    );
    selected('Chat');
    await waitFor(() =>
      expect(change).toHaveBeenCalledWith({ projectId, view: null }),
    );
    expect(change).toHaveBeenCalledTimes(1);
    expect(tab('Other')).toHaveAttribute('aria-selected', 'false');
  });

  it('honors a deep link, clears the host address on Chat and stays in chat on reload', async () => {
    const change = vi.fn();
    mocks.listSlotViews.mockResolvedValue([target]);
    const ui = render(shell('en-US', link, change));
    setObservedWidth(1200);
    await waitFor(() => selected(name));
    expect(change).not.toHaveBeenCalled();
    fireEvent.click(tab('Chat'));
    await waitFor(() =>
      expect(change).toHaveBeenCalledWith({ projectId, view: null }),
    );
    const address = { projectId, view: null };
    ui.rerender(shell('en-US', address, change));
    selected('Chat');
    expect(change).toHaveBeenCalledTimes(1);
    ui.unmount();
    render(shell('en-US', address, change));
    setObservedWidth(1200);
    await waitFor(() => expect(mocks.listSlotViews).toHaveBeenCalledTimes(2));
    await act(async () => {});
    expect(screen.getByLabelText('Draft')).toBeVisible();
    expect(screen.queryByTestId('remote-view')).toBeNull();
    expect(change).toHaveBeenCalledTimes(1);
  });

  it('accepts explicit live and command opens and forgets local navigation on Chat', async () => {
    maximized();
    mocks.listSlotViews.mockResolvedValue([target, other]);
    const ui = render(shell());
    setObservedWidth(1200);
    await screen.findByRole('tab', { name });
    fireEvent.click(tab('Chat'));
    act(() => {
      window.dispatchEvent(
        new CustomEvent(CHATKIT_INTERNAL_PARENT_EVENT, {
          detail: {
            event: 'public_event',
            data: [
              'log',
              {
                name: 'lg.chat.event',
                data: {
                  type: 'workbench.view.open',
                  projectId,
                  conversationId: 'conversation-1',
                  viewKey: key,
                },
              },
            ],
          },
        }),
      );
    });
    selected(name);
    fireEvent.click(tab('Other'));
    const source = mocks.remoteViewProps;
    if (!source) throw new Error('Missing remote view');
    await act(async () => {
      expect(
        await source.onClientCommand(
          'workbench.navigation.open',
          {
            target: 'workbench.view',
            viewKey: key,
            selectionId: 'chosen',
          },
          other,
        ),
      ).toMatchObject({ success: true });
    });
    selected(name);
    fireEvent.click(tab('Chat'));
    ui.unmount();
    render(shell());
    setObservedWidth(1200);
    await waitFor(() => selected('Chat'));
    expect(screen.queryByTestId('remote-view')).toBeNull();
  });

  it.each(['restore side chat', 'select view', 'restore split'])(
    'shows Chat while waiting for a saved side chat (%s)',
    async (action) => {
      maximized();
      const scope = JSON.stringify([
        '/api/ai',
        'organization-1',
        null,
        'agent-1',
        projectId,
        'conversation-1',
      ]);
      const saved = {
        thread_id: 'side-1',
        metadata: { purpose: 'side-chat', title: 'Saved chat' },
        status: 'idle',
      };
      writeSideChatLayout(scope, [saved.thread_id], saved.thread_id);
      let finishThreads!: (value: (typeof saved)[]) => void;
      const threads = new Promise<(typeof saved)[]>((resolve) => {
        finishThreads = resolve;
      });
      mocks.stream.client.conversations.listThreads.mockReturnValueOnce(
        threads,
      );
      mocks.listSlotViews.mockResolvedValue([target]);
      render(shell());
      setObservedWidth(1200);
      await screen.findByRole('tab', { name });
      selected('Chat');
      expect(screen.getByLabelText('Draft')).toBeVisible();
      expect(
        screen.queryByText('No compatible views are available.'),
      ).toBeNull();
      if (action === 'select view') fireEvent.click(tab(name));
      if (action === 'restore split')
        fireEvent.click(screen.getByLabelText('Restore panel'));
      await act(async () => finishThreads([saved]));
      expect(tab('Saved chat')).toBeVisible();
      if (action === 'restore side chat') selected('Saved chat');
      if (action === 'select view') selected(name);
      if (action === 'restore split') selected('New tab');
    },
  );

  it('falls back when the active automatic tab becomes on-demand', async () => {
    writeWorkbenchLayout(
      workbenchLayoutKey('/api/ai', 'organization-1', 'agent-1'),
      { open: true, expanded: false, chatWidth: null, workbenchSide: 'right' },
    );
    mocks.listSlotViews
      .mockResolvedValueOnce([target])
      .mockResolvedValueOnce([
        { ...target, workbench: { openMode: 'on-demand' } },
        other,
      ]);
    const ui = render(shell());
    setObservedWidth(1200);
    await waitFor(() => selected(name));
    fireEvent.click(screen.getByLabelText('Expand panel'));
    selected(name);
    ui.rerender(shell('en'));
    await screen.findByRole('tab', { name: 'Other' });
    expect(screen.queryByRole('tab', { name })).toBeNull();
    selected('Chat');
    mocks.listSlotViews.mockResolvedValue([target, other]);
    ui.rerender(shell('en-US'));
    await screen.findByRole('tab', { name });
    fireEvent.click(screen.getByLabelText('Restore panel'));
    selected('New tab');
  });

  it('does not publish a late automatic tab when restoring split during discovery', async () => {
    const change = vi.fn();
    let finishDiscovery!: (value: (typeof target | typeof guide)[]) => void;
    const discovery = new Promise<(typeof target | typeof guide)[]>(
      (resolve) => {
        finishDiscovery = resolve;
      },
    );
    mocks.listSlotViews
      .mockResolvedValueOnce([guide])
      .mockReturnValueOnce(discovery);
    const ui = render(
      shell(
        'en-US',
        { projectId, view: { viewKey: guide.key, layout: 'maximized' } },
        change,
      ),
    );
    setObservedWidth(1200);
    await waitFor(() => selected('Guide'));
    fireEvent.click(screen.getByLabelText('Close views: Guide'));
    const address = { projectId, view: null };
    await waitFor(() => expect(change).toHaveBeenCalledWith(address));
    ui.rerender(shell('en-US', address, change));
    change.mockClear();
    ui.rerender(shell('en', address, change));
    selected('Chat');
    fireEvent.click(screen.getByLabelText('Restore panel'));
    await act(async () => finishDiscovery([guide, target]));
    expect(tab(name)).toBeVisible();
    expect(change).not.toHaveBeenCalled();
    selected('New tab');
    expect(screen.getAllByRole('tab', { name: 'New tab' })).toHaveLength(1);
    expect(screen.queryByTestId('remote-view')).toBeNull();
  });

  it('forgets local navigation across a gap with no active tab', async () => {
    maximized();
    mocks.listSlotViews
      .mockResolvedValueOnce([target])
      .mockResolvedValueOnce([])
      .mockResolvedValue([target]);
    const ui = render(shell());
    setObservedWidth(1200);
    await waitFor(() => selected('Chat'));
    fireEvent.click(tab(name));
    const source = mocks.remoteViewProps;
    if (!source) throw new Error('Missing remote view');
    await act(async () => {
      expect(
        await source.onClientCommand(
          'workbench.navigation.open',
          {
            target: 'workbench.view',
            viewKey: key,
            selectionId: 'chosen',
          },
          target,
        ),
      ).toMatchObject({ success: true });
    });
    let finishThreads!: (value: never[]) => void;
    const threads = new Promise<never[]>((resolve) => {
      finishThreads = resolve;
    });
    mocks.stream.client.conversations.listThreads.mockReturnValueOnce(threads);
    mocks.stream.conversationId = 'conversation-2';
    mocks.stream.threadId = 'thread-2';
    ui.rerender(shell());
    await waitFor(() => expect(screen.queryByRole('tab', { name })).toBeNull());
    await act(async () => finishThreads([]));
    selected('Chat');
    ui.unmount();
    render(shell());
    setObservedWidth(1200);
    await screen.findByRole('tab', { name });
    await act(async () => {});
    selected('Chat');
  });
});
