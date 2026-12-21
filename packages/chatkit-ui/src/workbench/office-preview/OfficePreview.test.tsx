import { cleanup, render, screen, waitFor } from '@testing-library/react';
import type { XpertExtensionViewManifest } from '@xpert-ai/xpert-sdk';
import { file, view, docx } from './preview.test-fixture';
import { assert, afterEach, describe, expect, it, vi } from 'vitest';
import { ThemeProvider } from '../../providers/Theme';
import { REMOTE_COMPONENT_CHANNEL } from '../protocol';
import { OfficePreview, OfficePreviewContext } from './OfficePreview';
import { officeRenderer, READ_PREVIEW, trustedPreview } from './manifest';
import { validatePreviewFile } from './validate-file';

function setup() {
  const client = {
    getManifest: vi.fn().mockResolvedValue(view),
    getRemoteComponentEntry: vi
      .fn()
      .mockResolvedValue('<html><head></head><body></body></html>'),
  };
  const host = {
    client,
    views: [view],
    hostId: 'agent',
    runtimeScope: { conversationId: 'conversation', projectId: null },
    locale: 'en-US',
    visible: true,
  };
  const onError = vi.fn();
  function ui(blobs: Blob[], views: XpertExtensionViewManifest[] = [view]) {
    return (
      <ThemeProvider>
        <OfficePreviewContext.Provider value={{ ...host, views }}>
          {blobs.map((blob, index) => (
            <OfficePreview
              key={index}
              onError={onError}
              title={'version-' + index}
              content={{
                blob,
                kind: 'docx',
                fileName: 'private/final.docx',
                text: '',
                url: '',
              }}
            />
          ))}
        </OfficePreviewContext.Provider>
      </ThemeProvider>
    );
  }
  return { client, ui, onError };
}
async function connect(title: string) {
  const frame = await screen.findByTitle(title);
  if (!(frame instanceof HTMLIFrameElement) || !frame.contentWindow)
    throw new Error('Expected a frame');
  const source = frame.contentWindow;
  const send = vi.spyOn(source, 'postMessage');
  const receive = (body: object, origin = 'null') =>
    window.dispatchEvent(
      new MessageEvent('message', {
        origin,
        source,
        data: {
          channel: REMOTE_COMPONENT_CHANNEL,
          protocolVersion: 1,
          ...body,
        },
      }),
    );
  receive({ type: 'ready' });
  const init = send.mock.calls[0][0];
  expect(init).toMatchObject({
    type: 'init',
    manifest: { key: view.key },
    initialQuery: {},
  });
  send.mockClear();
  const request = {
    type: 'invokeClientCommand',
    instanceId: init.instanceId,
    scopeRevision: 0,
    requestId: 'read',
    commandKey: READ_PREVIEW,
    payload: {},
  };
  return { frame, send, receive, request };
}

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});
describe('Office snapshots', () => {
  it('delivers exactly the bound version once to each sandbox and rejects other commands', async () => {
    const { ui, client } = setup();
    const files = await Promise.all(['1', '2'].map((v) => file(docx.part, v)));
    const { rerender } = render(ui(files));
    const a = await connect('version-0'),
      b = await connect('version-1');
    expect(client.getManifest).toHaveBeenCalledTimes(2);
    expect(a.frame.sandbox?.value ?? a.frame.getAttribute('sandbox')).toBe(
      'allow-scripts',
    );
    expect(a.frame.srcdoc).toContain("default-src 'none'");
    expect(a.frame.srcdoc).not.toContain('private/');
    a.receive(b.request);
    a.receive({ ...a.request, scopeRevision: 1 });
    a.receive(a.request, 'https://other.test');
    expect(a.send).not.toHaveBeenCalled();
    for (const invalid of [
      { payload: { path: 'elsewhere' } },
      { payload: { artifactVersionId: 'latest' } },
      { commandKey: 'workbench.navigation.open' },
      { type: 'executeAction', actionKey: 'file.save' },
      { type: 'requestFileAccess' },
    ]) {
      a.receive({ ...a.request, ...invalid });
      expect(a.send).toHaveBeenLastCalledWith(
        expect.objectContaining({ type: 'error' }),
        '*',
      );
    }
    for (const [i, target] of [a, b].entries()) {
      target.receive(target.request);
      const message = target.send.mock.lastCall?.[0];
      expect(message.type).toBe('clientCommandResult');
      expect(message.result).toEqual({
        success: true,
        blob: files[i],
        fileName: 'final.docx',
        mimeType: docx.mime,
      });
      expect(message.result.blob).toBe(files[i]);
      target.receive(target.request);
      expect(target.send).toHaveBeenLastCalledWith(
        expect.objectContaining({ type: 'error' }),
        '*',
      );
    }
    rerender(ui(files, []));
    expect(document.querySelector('iframe')).toBeNull();
    a.send.mockClear();
    a.receive({ type: 'ready' });
    expect(a.send).not.toHaveBeenCalled();
  });
  it('requires a trusted listing and checks the current authorization before loading code', async () => {
    const { client, ui, onError } = setup();
    const files = [await file(docx.part)];
    const foreign = { ...view, source: { ...view.source, plugin: 'other' } };
    const { rerender } = render(ui(files, [foreign]));
    expect(client.getManifest).not.toHaveBeenCalled();
    expect(document.querySelector('iframe')).toBeNull();
    client.getManifest.mockResolvedValue({
      ...view,
      fileAccess: { purposes: ['preview'] },
    });
    rerender(ui(files));
    await waitFor(() => expect(onError).toHaveBeenCalledOnce());
    expect(client.getRemoteComponentEntry).not.toHaveBeenCalled();
    expect(trustedPreview({ ...view, clientCommands: [] }, docx)).toBe(false);
    expect(
      trustedPreview({ ...view, workbench: { openMode: 'auto' } }, docx),
    ).toBe(false);
  });
  it('cancels a pending entry on context loss', async () => {
    const { client, ui, onError } = setup();
    const files = [await file(docx.part)];
    client.getRemoteComponentEntry.mockImplementation(
      () => new Promise(() => {}),
    );
    const { rerender } = render(ui(files));
    await waitFor(() =>
      expect(client.getRemoteComponentEntry).toHaveBeenCalledOnce(),
    );
    const signal = client.getRemoteComponentEntry.mock.calls[0][3].signal;
    rerender(ui(files, []));
    expect(signal.aborted).toBe(true);
    expect(document.querySelector('iframe')).toBeNull();
    expect(onError).not.toHaveBeenCalled();
  });
  it('blocks corrupted or oversized documents and mismatched formats before handing off bytes', async () => {
    const { ui } = setup();
    render(ui([new Blob(['bad'])]));
    expect(await screen.findByRole('alert')).toHaveTextContent('40 MiB');
    expect(document.querySelector('iframe')).toBeNull();
    const signal = new AbortController().signal;
    const large = new Blob(['small']);
    Object.defineProperty(large, 'size', { value: 41 * 1024 * 1024 });
    await expect(validatePreviewFile(large, docx, signal)).rejects.toThrow(
      'size',
    );
    await expect(
      validatePreviewFile(await file('xl/workbook.xml'), docx, signal),
    ).rejects.toThrow('invalid_package');
    const badMime = new Blob([await file(docx.part)], { type: 'text/html' });
    await expect(validatePreviewFile(badMime, docx, signal)).rejects.toThrow(
      'type',
    );
  });
  it.each(['docx', 'pptx', 'spreadsheet'] as const)(
    'checks the required parts of %s',
    async (kind) => {
      const renderer = officeRenderer(kind);
      assert.isDefined(renderer);
      const blob = await file(renderer.part);
      await expect(
        validatePreviewFile(blob, renderer, new AbortController().signal),
      ).resolves.toBe(renderer.mime);
    },
  );
});
