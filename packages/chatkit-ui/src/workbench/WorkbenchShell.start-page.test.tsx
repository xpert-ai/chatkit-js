import { describe, expect, it } from 'vitest';
import { setupWorkbenchTests, fixture } from './WorkbenchShell.test-fixture';
import type { XpertExtensionViewManifest } from './WorkbenchShell.test-fixture';

const {
  act,
  fireEvent,
  render,
  screen,
  within,
  vi,
  mocks,
  WorkbenchShell,
  WorkbenchToggleButton,
  workbenchLayoutKey,
  writeWorkbenchLayout,
  manifest,
  filesManifest,
  baseOptions,
  setObservedWidth,
} = fixture;

function renderOpenWorkbench() {
  writeWorkbenchLayout(
    workbenchLayoutKey('/api/ai', 'organization-1', 'agent-1'),
    { open: true, expanded: false, chatWidth: 500, workbenchSide: 'right' },
  );
  render(
    <WorkbenchShell
      options={{
        ...baseOptions,
        workbench: { ...baseOptions.workbench, enabled: true },
      }}
      locale="en-US"
      onRequestContextChange={vi.fn()}
    >
      <WorkbenchToggleButton />
    </WorkbenchShell>,
  );
  setObservedWidth(1200);
}

describe('Workbench initial start page', () => {
  setupWorkbenchTests();

  it('restores an empty open panel to one usable new tab', async () => {
    mocks.listSlotViews.mockResolvedValue([]);
    renderOpenWorkbench();
    expect(await screen.findByRole('tab', { name: 'New tab' })).toHaveAttribute(
      'aria-selected',
      'true',
    );
    expect(screen.getAllByRole('tab')).toHaveLength(1);
    expect(screen.getByRole('combobox')).toBeVisible();
    expect(screen.queryByRole('button', { name: /Files/ })).toBeNull();
  });

  it('opens the pinned Files View and its resolved editor', async () => {
    const pins = [`view:${filesManifest.key}`];
    const scope = JSON.stringify([
      '/api/ai',
      'organization-1',
      'user-1',
      'agent-1',
    ]);
    localStorage.setItem(`chatkit:launcher:v1:${scope}`, JSON.stringify(pins));
    mocks.listSlotViews.mockResolvedValue([
      filesManifest,
      {
        ...manifest,
        workbench: { openMode: 'on-demand', menu: { enabled: false } },
      },
    ]);
    renderOpenWorkbench();
    await screen.findByRole('tab', { name: 'New tab' });
    expect(screen.queryByRole('button', { name: 'Terminal' })).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Files' }));
    expect(await screen.findByRole('tab', { name: 'Files' })).toHaveAttribute(
      'aria-selected',
      'true',
    );
    expect(screen.queryByRole('tab', { name: 'New tab' })).toBeNull();
    expect(mocks.stream.client.workbench.listFiles).not.toHaveBeenCalled();
    const query = {
      selectionId: 'doc-id',
      parameters: { contentProvider: 'docx', filePath: 'docs/test.docx' },
    };
    mocks.stream.client.content.resolveFile.mockResolvedValue({
      viewKey: manifest.key,
      ...query,
    });
    await act(async () => {
      await expect(
        mocks.remoteViewProps?.onClientCommand(
          'workspace.files.editor.open',
          { path: 'docs/test.docx' },
          filesManifest,
        ),
      ).resolves.toMatchObject({
        success: true,
        viewKey: manifest.key,
        ...query,
      });
    });
    expect(mocks.stream.client.content.resolveFile).toHaveBeenCalledWith(
      { assistantId: 'agent-1', projectId: 'project-1' },
      { path: 'docs/test.docx' },
    );
    expect(
      await screen.findByRole('tab', { name: 'Documents' }),
    ).toHaveAttribute('aria-selected', 'true');
  });

  it('rejects another View invoking the Files command even if it declares it', async () => {
    mocks.listSlotViews.mockResolvedValue([
      filesManifest,
      { ...manifest, clientCommands: filesManifest.clientCommands },
    ]);
    renderOpenWorkbench();
    await screen.findByTestId('remote-view');
    await expect(
      mocks.remoteViewProps?.onClientCommand(
        'workspace.files.editor.open',
        { path: 'a.pptx' },
        filesManifest,
      ),
    ).resolves.toMatchObject({ success: false, code: 'unsupported' });
    expect(mocks.stream.client.content.resolveFile).not.toHaveBeenCalled();
  });

  it('rejects invalid editor requests and reports missing plugins to Files', async () => {
    mocks.listSlotViews.mockResolvedValue([filesManifest]);
    renderOpenWorkbench();
    fireEvent.click(await screen.findByRole('button', { name: 'Files' }));
    await screen.findByTestId('remote-view');
    const invoke = (payload: unknown) =>
      mocks.remoteViewProps?.onClientCommand(
        'workspace.files.editor.open',
        payload,
        filesManifest,
      );
    for (const payload of [
      { path: '../a.pptx' },
      { path: '/a.pptx' },
      { path: 'C:/a.pptx' },
      { path: 'a\nb.pptx' },
      { path: 'a.pptx', projectId: 'other' },
      { path: 'notes.txt' },
    ])
      await expect(invoke(payload)).resolves.toMatchObject({ success: false });
    expect(mocks.stream.client.content.resolveFile).not.toHaveBeenCalled();
    mocks.stream.client.content.resolveFile
      .mockRejectedValueOnce(new Error('Access denied'))
      .mockResolvedValueOnce({ viewKey: 'missing' });
    await expect(invoke({ path: 'a.pptx' })).resolves.toMatchObject({
      success: false,
    });
    await expect(invoke({ path: 'a.pptx' })).resolves.toMatchObject({
      success: false,
      code: 'view_unavailable',
    });
    expect(screen.getAllByRole('tab')).toHaveLength(1);
  });

  it('waits for manifests and keeps the default view selected', async () => {
    let resolveViews!: (views: XpertExtensionViewManifest[]) => void;
    mocks.listSlotViews.mockReturnValue(
      new Promise<XpertExtensionViewManifest[]>((resolve) => {
        resolveViews = resolve;
      }),
    );
    renderOpenWorkbench();
    expect(
      screen.queryByRole('tab', { name: 'New tab' }),
    ).not.toBeInTheDocument();
    await act(async () => resolveViews([manifest]));
    expect(
      await screen.findByRole('tab', { name: 'Documents' }),
    ).toHaveAttribute('aria-selected', 'true');
    expect(
      screen.queryByRole('tab', { name: 'New tab' }),
    ).not.toBeInTheDocument();
  });

  it('shows on-demand views in the start page without opening them automatically', async () => {
    mocks.listSlotViews.mockResolvedValue([
      {
        ...manifest,
        workbench: { openMode: 'on-demand', menu: { enabled: true } },
      },
    ]);
    renderOpenWorkbench();
    await screen.findByRole('tab', { name: 'New tab' });
    expect(
      screen.queryByRole('tab', { name: 'Documents' }),
    ).not.toBeInTheDocument();
    fireEvent.click(
      await within(
        await screen.findByRole('region', { name: 'Common views' }),
      ).findByRole('button', { name: 'Documents' }),
    );
    expect(
      await screen.findByRole('tab', { name: 'Documents' }),
    ).toHaveAttribute('aria-selected', 'true');
    expect(
      screen.queryByRole('tab', { name: 'New tab' }),
    ).not.toBeInTheDocument();
  });
});
