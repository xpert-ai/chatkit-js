import * as React from 'react';
import {
  fireEvent,
  render,
  screen,
  waitFor,
  act,
} from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { App } from '../App';
import { workbenchLayoutKey } from './layout-storage';
import { REMOTE_COMPONENT_CHANNEL } from './protocol';
import {
  manifest,
  mocks,
  dispatchFrameMessage,
  getContentWindow,
} from './remote-view/RemoteViewFrame.test-fixture';

const projects = {
  listPublicConversations: vi.fn(),
  getPublicConversation: vi.fn(),
};
const directory = {
  assistantName: 'Procurement',
  projectName: 'Sample project',
  historyAvailable: true,
  items: [
    {
      id: 'first',
      title: 'Order review',
      kind: 'conversation',
      updatedAt: '2026-12-29T08:00:00Z',
    },
    {
      id: 'second',
      title: 'Read contract',
      kind: 'task',
      updatedAt: '2026-12-28T08:00:00Z',
    },
  ],
};
const chat = vi.hoisted(() => ({
  mount: vi.fn(() => null),
  sendCommand: vi.fn(),
  navigate: vi.fn(() => ({})),
}));
vi.mock('../providers/Stream', () => ({ StreamProvider: chat.mount }));
vi.mock('../hooks/useParentMessenger', () => ({
  useParentMessenger: () => ({ ...chat, isParentAvailable: true }),
}));
vi.mock('./useWorkbenchNavigation', () => ({
  useWorkbenchNavigation: chat.navigate,
}));
vi.mock('../providers/stream/auth/useStreamCredentials', () => ({
  useStreamCredentials: () => ({ client: { ...mocks.client, projects } }),
}));
vi.mock('../AppSurface', () => ({ default: () => null }));
const apiUrl = 'https://example.test/api/ai';
const key = workbenchLayoutKey(apiUrl, 'org', 'assistant');
if (!key) throw new Error('Missing member layout key');
const hosts = mocks.client.viewHosts;
const frameTitle = (name: string) => (title: string, element: Element | null) =>
  title === name && element instanceof HTMLIFrameElement;
const view = (
  projectId: string | undefined,
  thread = 'private',
  secret = 'visitor',
  enabled = true,
) => (
  <App
    clientSecret={secret}
    organizationId="org"
    options={{
      api: {
        apiUrl,
        xpertId: 'assistant',
        projectId,
        getClientSecret: vi.fn(),
      },
      initialThread: thread,
      workbench: { enabled, readOnly: true },
    }}
  />
);
describe('Read-only public project entry', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    projects.listPublicConversations.mockResolvedValue(directory);
    projects.getPublicConversation.mockResolvedValue({
      messages: [
        { role: 'human', text: 'Check this order' },
        { role: 'ai', text: '**Checked**' },
      ],
    });
    localStorage.setItem(key, '{"open":false}');
    hosts.listSlotViews.mockResolvedValue([
      {
        ...manifest,
        key: 'on-demand',
        title: { en_US: 'Details' },
        workbench: { openMode: 'on-demand' },
      },
      manifest,
    ]);
    hosts.getManifest.mockResolvedValue(manifest);
    hosts.getRemoteComponentEntry.mockResolvedValue('<main>Documents</main>');
    hosts.getData.mockResolvedValue({ items: [] });
  });

  it('opens an authorized view independently of private history and leaves chat layout, files and events untouched', async () => {
    const { rerender } = render(view('one'));
    expect(chat.mount).not.toHaveBeenCalled();
    const frame = await screen.findByTitle(
      frameTitle('Documents'),
      {},
      { timeout: 5000 },
    );
    expect(frame).toHaveAttribute('sandbox', 'allow-scripts');
    expect(screen.getByRole('textbox')).toBeDisabled();
    expect(await screen.findByText('Check this order')).toBeVisible();
    expect(screen.getByText('Checked').tagName).toBe('STRONG');
    expect(projects.getPublicConversation).toHaveBeenCalledWith(
      'one',
      'first',
      {
        signal: expect.any(AbortSignal),
      },
    );
    expect(screen.queryByText('Files')).toBeNull();
    expect(chat.navigate).not.toHaveBeenCalled();
    rerender(view('one', 'another-private-thread'));
    expect(screen.getByTitle(frameTitle('Documents'))).toBe(frame);
    expect(hosts.listSlotViews).toHaveBeenCalledTimes(1);
    for (const method of [
      hosts.listSlotViews,
      hosts.getManifest,
      hosts.getRemoteComponentEntry,
    ]) {
      expect(method.mock.calls[0].at(-1).runtimeScope).toEqual({
        projectId: 'one',
        conversationId: null,
      });
    }
    expect(localStorage.getItem(key)).toBe('{"open":false}');
    expect(chat.sendCommand).not.toHaveBeenCalled();
    expect(hosts.createFileAccessSession).not.toHaveBeenCalled();
  });

  it('changes conversations using the original history dialog, without a live thread or editing actions', async () => {
    render(view('one'));
    await screen.findByText('Checked');
    expect(screen.getByRole('button', { name: 'Send message' })).toBeDisabled();
    fireEvent.click(screen.getByRole('button', { name: 'Message history' }));
    expect(
      screen.queryByRole('button', { name: /New chat|Delete|Rename|Share/ }),
    ).toBeNull();
    projects.getPublicConversation.mockResolvedValueOnce({
      messages: [{ role: 'ai', text: 'Product details saved' }],
      execution: {
        startedAt: '2026-12-28T07:58:00Z',
        completedAt: '2026-12-28T08:00:00Z',
      },
    });
    fireEvent.click(await screen.findByText('Read contract'));
    expect(await screen.findByText('Product details saved')).toBeVisible();
    expect(screen.getByText('Execution summary')).toBeVisible();
    expect(screen.queryByText('Checked')).toBeNull();
    expect(projects.getPublicConversation).toHaveBeenLastCalledWith(
      'one',
      'second',
      {
        signal: expect.any(AbortSignal),
      },
    );
    expect(chat.mount).not.toHaveBeenCalled();
    expect(chat.sendCommand).not.toHaveBeenCalled();
  });

  it('distinguishes repeated task titles by local update time without using internal IDs', async () => {
    projects.listPublicConversations.mockResolvedValue({
      ...directory,
      items: [
        directory.items[1],
        {
          ...directory.items[1],
          id: 'third',
          updatedAt: '2026-12-28T08:01:00Z',
        },
      ],
    });
    render(view('one'));
    fireEvent.click(
      await screen.findByRole(
        'button',
        { name: 'Message history' },
        { timeout: 5000 },
      ),
    );
    const rows = await screen.findAllByRole('button', {
      name: /^Read contract/,
    });
    const titles = rows.map((row) => row.getAttribute('aria-label'));
    expect(titles).toHaveLength(2);
    expect(new Set(titles).size).toBe(2);
    expect(titles.join(' ')).not.toMatch(/second|third/);
    fireEvent.click(rows[1]);
    await waitFor(() =>
      expect(projects.getPublicConversation).toHaveBeenLastCalledWith(
        'one',
        'third',
        { signal: expect.any(AbortSignal) },
      ),
    );
  });

  it('keeps unshared history closed and ignores any entries returned without consent', async () => {
    projects.listPublicConversations.mockResolvedValueOnce({
      ...directory,
      historyAvailable: false,
    });
    render(view('one'));
    expect(
      await screen.findByText('Conversation history is private.'),
    ).toBeVisible();
    expect(screen.queryByText('Order review')).toBeNull();
    expect(projects.getPublicConversation).not.toHaveBeenCalled();
    expect(
      await screen.findByTitle(frameTitle('Documents')),
    ).toBeInTheDocument();
  });

  it('hides the old transcript while rechecking consent on return to the tab', async () => {
    render(view('one'));
    await screen.findByText('Checked');
    const firstRead = projects.getPublicConversation.mock.calls[0][2].signal;
    let finish!: (value: typeof directory) => void;
    projects.listPublicConversations.mockImplementationOnce(
      () =>
        new Promise((resolve) => {
          finish = resolve;
        }),
    );
    fireEvent(document, new Event('visibilitychange'));
    expect(screen.queryByText('Checked')).toBeNull();
    expect(firstRead.aborted).toBe(true);
    expect(projects.listPublicConversations).toHaveBeenCalledTimes(2);
    await act(async () => finish({ ...directory, historyAvailable: false }));
    expect(
      await screen.findByText('Conversation history is private.'),
    ).toBeVisible();
    expect(screen.queryByText('Order review')).toBeNull();
    expect(projects.getPublicConversation).toHaveBeenCalledOnce();
    expect(chat.mount).not.toHaveBeenCalled();
  });

  it('discards an old project response and handles an empty history separately from denial', async () => {
    let finish!: (value: unknown) => void;
    projects.getPublicConversation.mockImplementationOnce(
      () =>
        new Promise((resolve) => {
          finish = resolve;
        }),
    );
    const { rerender } = render(view('one'));
    await waitFor(() =>
      expect(projects.getPublicConversation).toHaveBeenCalledOnce(),
    );
    const signal = projects.getPublicConversation.mock.calls[0][2].signal;
    projects.listPublicConversations.mockResolvedValueOnce({
      ...directory,
      items: [],
    });
    rerender(view('two'));
    expect(await screen.findByText('No conversations yet')).toBeVisible();
    expect(signal.aborted).toBe(true);
    await act(async () =>
      finish({ messages: [{ role: 'ai', text: 'Stale' }] }),
    );
    expect(screen.queryByText('Stale')).toBeNull();
    projects.listPublicConversations.mockRejectedValueOnce({ status: 403 });
    rerender(view('three'));
    expect(
      await screen.findByText('You no longer have access to this history.'),
    ).toBeVisible();
    expect(chat.mount).not.toHaveBeenCalled();
  });

  it('requires an explicit click before opening an authorized on-demand tab', async () => {
    render(view('one'));
    const tab = await screen.findByRole('tab', { name: 'Details' });
    await screen.findByTitle(frameTitle('Documents'));
    expect(hosts.getManifest).toHaveBeenCalledTimes(1);
    hosts.getManifest.mockResolvedValueOnce({
      ...manifest,
      key: 'on-demand',
      title: { en_US: 'Details' },
      workbench: { openMode: 'on-demand' },
    });
    fireEvent.click(tab);
    await screen.findByTitle(frameTitle('Details'));
    expect(hosts.getManifest).toHaveBeenCalledTimes(2);
  });

  it('keeps the selected view through shared chat layout changes without enabling member tools', async () => {
    render(view('one'));
    await screen.findByTitle(frameTitle('Documents'));
    const detail = {
      ...manifest,
      key: 'on-demand',
      title: { en_US: 'Details' },
      workbench: { openMode: 'on-demand' },
    };
    hosts.getManifest.mockResolvedValue(detail);
    fireEvent.click(screen.getByRole('tab', { name: 'Details' }));
    const documentView = await screen.findByTitle(frameTitle('Details'));
    fireEvent.click(screen.getByRole('button', { name: 'Expand panel' }));
    fireEvent.click(screen.getByRole('tab', { name: 'Chat' }));
    expect(await screen.findByText('Checked')).toBeVisible();
    expect(screen.getByRole('textbox')).toBeDisabled();
    expect(screen.queryByRole('button', { name: 'New tab' })).toBeNull();
    expect(
      document.querySelector(
        'form, input[type="file"], [contenteditable="true"]',
      ),
    ).toBeNull();
    fireEvent.click(screen.getByRole('tab', { name: 'Details' }));
    expect(screen.getByTitle(frameTitle('Details'))).toBe(documentView);
    fireEvent.click(
      screen.getByRole('button', { name: 'Show or hide sidebar' }),
    );
    expect(documentView).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Open views' }));
    expect(await screen.findByTitle(frameTitle('Details'))).toHaveAttribute(
      'sandbox',
      'allow-scripts',
    );
    expect(hosts.listSlotViews).toHaveBeenCalledTimes(1);
    expect(chat.mount).not.toHaveBeenCalled();
    expect(chat.sendCommand).not.toHaveBeenCalled();
    expect(localStorage.getItem(key)).toBe('{"open":false}');
  });

  it('drops a previous project immediately and never falls back to chat while authorization fails', async () => {
    const { rerender } = render(view('one'));
    const previous = await screen.findByTitle(frameTitle('Documents'));
    hosts.listSlotViews.mockRejectedValueOnce(new Error('Denied'));
    rerender(view('two'));
    expect(previous).not.toBeInTheDocument();
    await screen.findByRole('alert');
    expect(screen.queryByTitle(frameTitle('Documents'))).toBeNull();
    expect(chat.mount).not.toHaveBeenCalled();
    expect(hosts.listSlotViews.mock.calls.at(-1)?.at(-1).runtimeScope).toEqual({
      projectId: 'two',
      conversationId: null,
    });
  });

  it('does not start an unauthorized read or private chat for missing credentials or a blank project', async () => {
    const { rerender } = render(view('one', 'private', ''));
    await screen.findByRole('alert');
    rerender(view(undefined));
    await screen.findByRole('alert');
    rerender(view(''));
    await screen.findByRole('alert');
    expect(hosts.listSlotViews).not.toHaveBeenCalled();
    expect(chat.mount).not.toHaveBeenCalled();
  });

  it('does not open the workbench or fall back to chat if the host explicitly disabled the workbench', async () => {
    render(view('one', 'private', 'visitor', false));
    await screen.findByRole('alert');
    expect(hosts.listSlotViews).not.toHaveBeenCalled();
    expect(chat.mount).not.toHaveBeenCalled();
  });

  it.each([{ openMode: 'on-demand' }, { fixed: false }])(
    'rechecks the exact manifest before requesting display HTML (%j)',
    async (workbench) => {
      hosts.getManifest.mockResolvedValueOnce({ ...manifest, workbench });
      render(view('one'));
      await screen.findByRole('alert');
      expect(hosts.getRemoteComponentEntry).not.toHaveBeenCalled();
    },
  );

  it.each(['assistant', undefined])(
    'retries failed display credentials without loading chat (configured assistant %s)',
    async (xpertId) => {
      const retry = vi.fn(async () => ({
        secret: 'new',
        organizationId: 'org',
        xpertId: 'assistant',
      }));
      const props = view('one', 'private', '').props;
      const options = {
        ...props.options,
        api: { ...props.options.api, xpertId },
      };
      render(<App {...props} options={options} getClientSecret={retry} />);
      await screen.findByRole('alert');
      fireEvent.click(screen.getByRole('button'));
      expect(retry).toHaveBeenCalledOnce();
      expect(chat.mount).not.toHaveBeenCalled();
    },
  );

  it('permits scoped data and previews and rejects writes, downloads and host commands even if a manifest advertises them', async () => {
    const upload = {
      ...manifest,
      fileAccess: { purposes: ['preview' as const, 'download' as const] },
      actions: [
        ...(manifest.actions ?? []),
        {
          key: 'upload',
          label: { en_US: 'Upload' },
          actionType: 'invoke',
          transport: 'file',
        },
      ],
    };
    hosts.listSlotViews.mockResolvedValue([upload]);
    hosts.getManifest.mockResolvedValue(upload);
    render(view('one'));
    const iframe = await screen.findByTitle(frameTitle('Documents'));
    if (!(iframe instanceof HTMLIFrameElement))
      throw new Error('Missing document');
    const post = vi.spyOn(getContentWindow(iframe), 'postMessage');
    fireEvent.load(iframe);
    const init = post.mock.calls.find(
      ([message]) => message.type === 'init',
    )?.[0];
    if (!init) throw new Error('Missing frame initialization message');
    const send = (type: string, purpose = 'download') =>
      dispatchFrameMessage(iframe, {
        channel: REMOTE_COMPONENT_CHANNEL,
        protocolVersion: 1,
        type,
        instanceId: init.instanceId,
        scopeRevision: init.scopeRevision,
        requestId: type,
        actionKey: type === 'executeFileAction' ? 'upload' : 'approve',
        file: {
          name: 'test.txt',
          type: 'text/plain',
          size: 1,
          buffer: new Uint8Array([1]).buffer,
        },
        query: { page: 2, selectionId: 'product-2', projectId: 'other' },
        fileKey: 'doc',
        purpose,
        targetId: 'case-1',
        commandKey: 'assistant.context.set',
      });
    const blocked = [
      'executeAction',
      'executeFileAction',
      'requestFileAccess',
      'invokeClientCommand',
    ];
    await act(async () => {
      blocked.forEach((type) => send(type));
      send('requestData');
    });
    await waitFor(() => expect(hosts.getData).toHaveBeenCalledTimes(1));
    expect(hosts.getData.mock.calls[0][3]).toEqual({
      page: 2,
      selectionId: 'product-2',
    });
    expect(hosts.getData.mock.calls[0].at(-1).runtimeScope).toEqual({
      projectId: 'one',
      conversationId: null,
    });
    for (const type of blocked) {
      expect(
        post.mock.calls.some(
          ([msg]) =>
            msg.type === 'error' &&
            msg.requestId === type &&
            msg.code === 'read_only',
        ),
      ).toBe(true);
    }
    for (const method of [
      hosts.executeAction,
      hosts.executeFileAction,
      hosts.createFileAccessSession,
      hosts.getLocalDraftBinding,
      chat.sendCommand,
    ]) {
      expect(method).not.toHaveBeenCalled();
    }
    const expiresAt = '2099-01-01T00:00:00Z';
    hosts.revokeFileAccessSession.mockResolvedValue(undefined);
    hosts.createFileAccessSession.mockResolvedValue({
      sessionId: 's',
      expiresAt,
    });
    hosts.createFileAccessGrant.mockResolvedValue({
      url: '/preview',
      expiresAt,
      mimeType: 'application/pdf',
      fileName: 'Manual.pdf',
    });
    hosts.readFileAccess.mockResolvedValue(
      await new Response('%PDF-1.7', {
        headers: { 'Content-Type': 'application/pdf' },
      }).blob(),
    );
    await act(async () => send('requestFileAccess', 'preview'));
    await waitFor(() => expect(hosts.readFileAccess).toHaveBeenCalledOnce());
    expect(hosts.createFileAccessGrant.mock.calls[0][1]).toMatchObject({
      fileKey: 'doc',
      purpose: 'preview',
      targetId: 'case-1',
    });
  });
});
