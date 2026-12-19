import * as React from 'react';
import { Blob as NodeBlob } from 'node:buffer';
import { EditorView } from '@uiw/react-codemirror';
import { ThemeProvider } from '../../../providers/Theme';
import { Client } from '@xpert-ai/xpert-sdk';
import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { initI18n } from '../../../i18n';
import { WorkspaceFileEditor } from './WorkspaceFileEditor';

beforeEach(async () => {
  await initI18n().changeLanguage('en-US');
  vi.stubGlobal('Blob', NodeBlob);
  URL.createObjectURL = vi.fn(() => 'blob:test');
  URL.revokeObjectURL = vi.fn();
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});
function setup(canWrite: boolean | undefined) {
  const client = new Client({ apiUrl: 'https://example.test/api/ai' });
  const document = {
    filePath: 'report.md',
    ...(canWrite === undefined
      ? {}
      : { capabilities: { canRead: true, canWrite } }),
  };
  const read = vi
    .spyOn(client.workbench, 'readFile')
    .mockResolvedValue(document);
  const download = vi
    .spyOn(client.workbench, 'downloadFile')
    .mockResolvedValue(new Blob(['# 原始标题\n\n正文']));
  const save = vi
    .spyOn(client.workbench, 'saveFile')
    .mockResolvedValue(document);
  const register = vi.fn();
  render(
    <ThemeProvider>
      <WorkspaceFileEditor
        client={client}
        scope={{ kind: 'conversation', conversationId: 'conversation' }}
        file={document}
        tabKey="file"
        register={register}
      />
    </ThemeProvider>,
  );
  return { client, read, download, save, register };
}
async function edit() {
  const node = await screen.findByRole('textbox', { name: 'report.md' });
  const editor = EditorView.findFromDOM(node);
  if (!editor) throw new Error('Missing source editor');
  expect(() => editor.coordsAtPos(0)).not.toThrow();
  act(() => {
    editor.dispatch({
      changes: {
        from: editor.state.doc.length,
        insert: '\n\n**用户新增内容**',
      },
    });
  });
  return node;
}
it('keeps the source clean on open, previews the draft and saves Markdown after rechecking permission', async () => {
  const { read, save, register } = setup(true);
  expect(await screen.findByRole('textbox')).toHaveTextContent('# 原始标题');
  expect(screen.getByRole('button', { name: 'Save' })).toBeDisabled();
  expect(register.mock.lastCall?.[1].dirty).toBe(false);
  await edit();
  fireEvent.click(screen.getByRole('button', { name: 'Preview' }));
  expect(
    await screen.findByRole('heading', { name: '原始标题' }),
  ).toBeVisible();
  expect(screen.getByText('用户新增内容').tagName).toBe('STRONG');
  fireEvent.click(screen.getByRole('button', { name: 'Edit' }));
  expect(await screen.findByRole('textbox')).toHaveTextContent(
    '**用户新增内容**',
  );
  fireEvent.click(screen.getByRole('button', { name: 'Save' }));
  await waitFor(() => expect(save).toHaveBeenCalledOnce());
  expect(read).toHaveBeenCalledTimes(2);
  expect(save).toHaveBeenCalledWith(
    { kind: 'conversation', conversationId: 'conversation' },
    'report.md',
    expect.stringContaining('用户新增内容'),
    { signal: expect.any(AbortSignal) },
  );
  expect(save.mock.calls[0][2]).toContain('# 原始标题');
});
it.each([false, undefined])(
  'displays read-only Markdown for denied or unknown authority: %s',
  async (canWrite) => {
    const { save } = setup(canWrite);
    expect(
      await screen.findByRole('heading', { name: '原始标题' }),
    ).toBeVisible();
    expect(screen.queryByRole('textbox')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'View source' }));
    const node = await screen.findByRole('textbox');
    expect(node).toHaveAttribute('contenteditable', 'false');
    expect(screen.queryByRole('button', { name: 'Save' })).toBeNull();
    expect(screen.queryByRole('toolbar')).toBeNull();
    fireEvent.keyDown(node, { key: 's', ctrlKey: true });
    expect(save).not.toHaveBeenCalled();
  },
);
it.each([false, undefined])(
  'preserves the draft and disables editing when write permission becomes %s before save',
  async (canWrite) => {
    const { read, download, save, register } = setup(true);
    const node = await edit();
    const draft = node.textContent;
    expect(node).toHaveAttribute('contenteditable', 'true');
    read.mockResolvedValue({
      filePath: 'report.md',
      ...(canWrite === undefined
        ? {}
        : { capabilities: { canRead: true, canWrite } }),
    });
    fireEvent.click(screen.getByRole('button', { name: 'Save' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('Read only');
    await waitFor(() =>
      expect(node).toHaveAttribute('contenteditable', 'false'),
    );
    expect(screen.getByRole('textbox')).toBe(node);
    expect(node).toHaveAttribute('aria-readonly', 'true');
    expect(node.textContent).toBe(draft);
    expect(node).toHaveTextContent('用户新增内容');
    expect(screen.queryByRole('button', { name: 'Save' })).toBeNull();
    expect(screen.queryByRole('toolbar')).toBeNull();
    expect(register.mock.lastCall?.[1].dirty).toBe(true);
    fireEvent.keyDown(node, { key: 's', ctrlKey: true });
    expect(read).toHaveBeenCalledTimes(2);
    expect(download).toHaveBeenCalledOnce();
    expect(save).not.toHaveBeenCalled();
  },
);
it('preserves the source draft on a content conflict', async () => {
  const { download, save } = setup(true);
  const node = await edit();
  download.mockResolvedValue(new Blob(['# 其他用户更新']));
  fireEvent.click(screen.getByRole('button', { name: 'Save' }));
  expect(await screen.findByRole('alert')).toHaveTextContent(
    'changed elsewhere',
  );
  expect(node).toHaveTextContent('用户新增内容');
  expect(save).not.toHaveBeenCalled();
});
