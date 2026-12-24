import { ProjectActionsContext } from '../providers/ProjectActions';
import { describe, expect, it } from 'vitest';
import { setupWorkbenchTests, fixture } from './WorkbenchShell.test-fixture';
const {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
  vi,
  mocks,
  WorkbenchShell,
  WorkbenchToggleButton,
  manifest,
  baseOptions,
  setObservedWidth,
} = fixture;

describe('Workbench application project creation', () => {
  setupWorkbenchTests();
  it('reopens a cached view as a fresh form only after the old scope is cleared', async () => {
    mocks.listSlotViews.mockResolvedValue([manifest]);
    const onNavigate = vi.fn();
    const props = {
      options: { ...baseOptions, workbench: { enabled: true } },
      locale: 'en-US',
      onRequestContextChange: vi.fn(),
      onNavigate,
    };
    const { rerender } = render(
      <WorkbenchShell {...props}>
        <WorkbenchToggleButton />
      </WorkbenchShell>,
    );
    setObservedWidth(1200);
    await waitFor(() =>
      expect(screen.getByLabelText('Open views')).toBeEnabled(),
    );
    fireEvent.click(screen.getByLabelText('Open views'));
    await waitFor(() => expect(mocks.remoteViewProps).not.toBeNull());
    const entry = {
      kind: 'assistant' as const,
      xpertId: 'agent-1',
      slug: 'agent',
      viewKey: manifest.key,
    };
    const projectCreation = { id: 1, entry };
    rerender(
      <WorkbenchShell {...props} projectCreation={projectCreation}>
        <WorkbenchToggleButton />
      </WorkbenchShell>,
    );
    expect(mocks.remoteUnmounts).toBe(0);
    await act(async () => {
      mocks.stream.projectId = '';
      mocks.stream.conversationId = '';
      mocks.stream.threadId = '';
      rerender(
        <WorkbenchShell {...props} projectCreation={projectCreation}>
          <WorkbenchToggleButton />
        </WorkbenchShell>,
      );
    });
    await waitFor(() => expect(mocks.remoteUnmounts).toBe(1));
    expect(onNavigate).not.toHaveBeenCalled();
    // Another click from an already unbound conversation still resets the form.
    rerender(
      <WorkbenchShell {...props} projectCreation={{ id: 2, entry }}>
        <WorkbenchToggleButton />
      </WorkbenchShell>,
    );
    await waitFor(() => expect(mocks.remoteUnmounts).toBe(2));
  });
});

describe('Hosted project creation from a remote View', () => {
  setupWorkbenchTests();
  const command = 'workbench.project.create_from_app';
  const team = {
    projectType: { applicationKey: 'app', projectTypeKey: 'sample' },
    assistants: [
      { id: 'agent-1', name: 'Entry' },
      { id: 'optional', name: 'Reviewer' },
    ],
  };
  async function mount(declared = true) {
    const source = {
      ...manifest,
      clientCommands: declared ? [{ key: command }] : [],
    };
    mocks.listSlotViews.mockResolvedValue([source]);
    const forward = vi.fn();
    const assistants = vi.fn().mockResolvedValue(team);
    const create = vi.fn().mockResolvedValue({ id: 'new' });
    Object.assign(mocks.stream.client, { projects: { assistants, create } });
    const props = {
      options: {
        ...baseOptions,
        composer: { projects: { enabled: true } },
        workbench: { enabled: true, onClientCommand: forward },
      },
      locale: 'en-US',
      onRequestContextChange: vi.fn(),
    };
    const shell = () => (
      <ProjectActionsContext.Provider
        value={(action) => action === 'project.create.manual'}
      >
        <WorkbenchShell {...props}>
          <WorkbenchToggleButton />
        </WorkbenchShell>
      </ProjectActionsContext.Provider>
    );
    const { rerender } = render(shell());
    setObservedWidth(1200);
    await waitFor(() =>
      expect(screen.getByLabelText('Open views')).toBeEnabled(),
    );
    fireEvent.click(screen.getByLabelText('Open views'));
    await waitFor(() => expect(mocks.remoteViewProps).not.toBeNull());
    const start = () =>
      mocks.remoteViewProps?.onClientCommand(
        command,
        {
          name: 'forged',
          xpertIds: ['attacker'],
          viewKey: 'different',
          action: 'create',
        },
        source,
      );
    return {
      start,
      assistants,
      create,
      forward,
      refresh: () => rerender(shell()),
    };
  }

  it('opens the ChatKit form, ignores plugin selections, and retries only navigation', async () => {
    const { start, assistants, create, forward } = await mount();
    await act(async () => {
      await expect(start()).resolves.toEqual({
        success: true,
        status: 'opened',
      });
      await expect(start()).resolves.toEqual({ success: false, code: 'busy' });
    });
    expect(assistants).toHaveBeenCalledExactlyOnceWith(
      expect.objectContaining({
        xpertId: 'agent-1',
        viewKey: manifest.key,
      }),
    );
    expect(forward).not.toHaveBeenCalled();
    expect(await screen.findByRole('dialog')).toBeInTheDocument();
    expect(screen.queryByRole('combobox')).toBeNull();
    const name = screen.getByRole('textbox', { name: 'Project name' });
    expect(name).toHaveValue('');
    fireEvent.change(name, { target: { value: '  Second  ' } });
    fireEvent.click(await screen.findByRole('checkbox', { name: 'Reviewer' }));
    forward
      .mockResolvedValueOnce({ success: false })
      .mockResolvedValueOnce({ success: true });
    fireEvent.click(screen.getByRole('button', { name: 'Create' }));
    const retry = await screen.findByRole('button', { name: 'Open project' });
    expect(create).toHaveBeenCalledExactlyOnceWith(
      {
        projectType: team.projectType,
        name: 'Second',
        xpertIds: ['agent-1'],
      },
      {
        entryXpertId: 'agent-1',
        viewKey: manifest.key,
        signal: expect.any(AbortSignal),
      },
    );
    fireEvent.click(retry);
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    expect(create).toHaveBeenCalledOnce();
    expect(forward).toHaveBeenCalledTimes(2);
    expect(forward).toHaveBeenLastCalledWith({
      commandKey: command,
      hostId: 'agent-1',
      hostType: 'agent',
      viewKey: manifest.key,
      payload: { projectId: 'new' },
    });
    expect(forward.mock.calls[0]).toEqual(forward.mock.calls[1]);
  });
  it('rejects undeclared commands before calling the SDK', async () => {
    const { start, assistants } = await mount(false);
    await expect(start()).resolves.toEqual({
      success: false,
      code: 'forbidden',
    });
    expect(assistants).not.toHaveBeenCalled();
  });
  it('discards an open form on a scope change', async () => {
    const { start, assistants, refresh } = await mount();
    await act(async () => {
      await start();
    });
    await screen.findByRole('dialog');
    mocks.stream.projectId = 'different';
    refresh();
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    expect(assistants).toHaveBeenCalledOnce();
  });
  it('blocks another write after an uncertain result', async () => {
    const { start, create } = await mount();
    await act(async () => {
      await start();
    });
    await screen.findByRole('checkbox', { name: 'Reviewer' });
    fireEvent.change(screen.getByRole('textbox', { name: 'Project name' }), {
      target: { value: 'B' },
    });
    create.mockRejectedValueOnce(new Error('offline'));
    const submit = screen.getByRole('button', { name: 'Create' });
    fireEvent.click(submit);
    await screen.findByText(/Creation result is uncertain/);
    expect(submit).toBeDisabled();
    fireEvent.click(submit);
    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));
    expect(create).toHaveBeenCalledOnce();
  });
});
