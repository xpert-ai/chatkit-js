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
  useStreamCredentials: () => ({ client: mocks.client }),
}));
vi.mock('../AppSurface', () => ({ default: () => null }));
const apiUrl = 'https://example.test/api/ai';
const key = workbenchLayoutKey(apiUrl, 'org', 'assistant');
if (!key) throw new Error('Missing member layout key');
const hosts = mocks.client.viewHosts;
const view = (
  projectId: string,
  thread = 'private',
  secret = 'visitor',
  enabled = true,
) => (
  <App
    clientSecret={secret}
    organizationId="org"
    options={{
      api: { apiUrl, xpertId: 'assistant', getClientSecret: vi.fn() },
      initialThread: thread,
      workbench: { enabled, publicProjectId: projectId },
    }}
  />
);
describe('Read-only public project entry', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    localStorage.setItem(key, '{"open":false}');
    hosts.listSlotViews.mockResolvedValue([
      { ...manifest, key: 'files', workbench: { openMode: 'on-demand' } },
      manifest,
    ]);
    hosts.getManifest.mockResolvedValue(manifest);
    hosts.getRemoteComponentEntry.mockResolvedValue('<main>Documents</main>');
    hosts.getData.mockResolvedValue({ items: [] });
  });

  it('opens an authorized view independently of private history and leaves chat layout, files and events untouched', async () => {
    const { rerender } = render(view('one'));
    expect(chat.mount).not.toHaveBeenCalled();
    const frame = await screen.findByTitle('Documents');
    expect(frame).toHaveAttribute('sandbox', 'allow-scripts');
    expect(screen.queryByRole('textbox')).toBeNull();
    expect(screen.queryByText('Files')).toBeNull();
    expect(chat.navigate).not.toHaveBeenCalled();
    rerender(view('one', 'another-private-thread'));
    expect(screen.getByTitle('Documents')).toBe(frame);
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

  it('drops a previous project immediately and never falls back to chat while authorization fails', async () => {
    const { rerender } = render(view('one'));
    const previous = await screen.findByTitle('Documents');
    hosts.listSlotViews.mockRejectedValueOnce(new Error('Denied'));
    rerender(view('two'));
    expect(previous).not.toBeInTheDocument();
    await screen.findByRole('alert');
    expect(screen.queryByTitle('Documents')).toBeNull();
    expect(chat.mount).not.toHaveBeenCalled();
    expect(hosts.listSlotViews.mock.calls.at(-1)?.at(-1).runtimeScope).toEqual({
      projectId: 'two',
      conversationId: null,
    });
  });

  it('does not start an unauthorized read or private chat for missing credentials or a blank project', async () => {
    const { rerender } = render(view('one', 'private', ''));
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

  it('permits scoped data queries and rejects action, file and host commands even if a manifest advertises them', async () => {
    const upload = {
      ...manifest,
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
    const iframe = await screen.findByTitle('Documents');
    if (!(iframe instanceof HTMLIFrameElement))
      throw new Error('Missing document');
    const post = vi.spyOn(getContentWindow(iframe), 'postMessage');
    fireEvent.load(iframe);
    const init = post.mock.calls.find(
      ([message]) => message.type === 'init',
    )?.[0];
    if (!init) throw new Error('Missing frame initialization message');
    const send = (type: string) =>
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
        purpose: 'download',
        commandKey: 'assistant.context.set',
      });
    const blocked = [
      'executeAction',
      'executeFileAction',
      'requestFileAccess',
      'invokeClientCommand',
    ];
    await act(async () => {
      blocked.forEach(send);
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
  });
});
