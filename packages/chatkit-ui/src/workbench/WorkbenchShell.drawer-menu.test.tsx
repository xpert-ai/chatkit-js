import { describe, expect, it } from 'vitest';
import { setupWorkbenchTests, fixture } from './WorkbenchShell.test-fixture';

const {
  act,
  fireEvent,
  render,
  screen,
  within,
  waitFor,
  vi,
  mocks,
  WorkbenchShell,
  WorkbenchToggleButton,
  manifest,
  filesManifest,
  baseOptions,
  setObservedWidth,
} = fixture;

async function openDrawer() {
  mocks.listSlotViews.mockResolvedValue([
    filesManifest,
    {
      ...manifest,
      workbench: { openMode: 'on-demand', menu: { enabled: true } },
    },
  ]);
  render(
    <WorkbenchShell
      options={{ ...baseOptions, workbench: { enabled: true } }}
      locale="en-US"
      onRequestContextChange={vi.fn()}
    >
      <WorkbenchToggleButton />
      <button>Outside workbench</button>
    </WorkbenchShell>,
  );
  setObservedWidth(720);
  await waitFor(() =>
    expect(screen.getByLabelText('Open views')).toBeEnabled(),
  );
  fireEvent.click(screen.getByLabelText('Open views'));
  await screen.findByTestId('remote-view');
  fireEvent.click(screen.getByRole('button', { name: 'New tab' }));
  await screen.findByRole('tab', { name: 'New tab' });
  const drawer = screen.getByRole('dialog', { name: 'Views' });
  await act(() => new Promise((resolve) => setTimeout(resolve, 0)));
  return drawer;
}

async function openMenu() {
  fireEvent.click(screen.getByRole('button', { name: 'More tools' }));
  const menu = screen
    .getByRole('button', { name: 'Customize' })
    .closest('[data-slot="popover-content"]');
  if (!(menu instanceof HTMLElement)) throw new Error('Missing launcher menu');
  await act(() => new Promise((resolve) => setTimeout(resolve, 0)));
  return menu;
}

function pointerClick(target: HTMLElement) {
  fireEvent.pointerDown(target, { button: 0, pointerType: 'mouse' });
  fireEvent.pointerUp(target, { button: 0, pointerType: 'mouse' });
  fireEvent.click(target);
}

describe('Workbench drawer menu interaction boundary', () => {
  setupWorkbenchTests();

  it('opens project recovery without mounting a stale View after discovery is denied', async () => {
    mocks.listSlotViews.mockRejectedValue(
      Object.assign(new Error('Forbidden'), { status: 403 }),
    );
    render(
      <WorkbenchShell
        options={{ ...baseOptions, workbench: { enabled: true } }}
        locale="en-US"
        onRequestContextChange={vi.fn()}
      >
        <WorkbenchToggleButton />
      </WorkbenchShell>,
    );
    setObservedWidth(720);
    await waitFor(() =>
      expect(screen.getByLabelText('Open views')).toBeEnabled(),
    );
    fireEvent.click(screen.getByLabelText('Open views'));
    expect(
      await screen.findByText(
        /This view cannot be opened in the current project/,
      ),
    ).toBeVisible();
    expect(screen.queryByTestId('remote-view')).not.toBeInTheDocument();
  });

  it.each([
    ['Documents', 'Documents'],
    ['Files', 'Files'],
  ])(
    'opens %s from the portaled menu without dismissing the drawer',
    async (action, tab) => {
      const drawer = await openDrawer();
      const menu = await openMenu();
      pointerClick(within(menu).getByRole('button', { name: action }));
      expect(screen.getByRole('dialog', { name: 'Views' })).toBe(drawer);
      expect(await screen.findByRole('tab', { name: tab })).toHaveAttribute(
        'aria-selected',
        'true',
      );
      expect(
        screen.queryByRole('button', { name: 'Customize' }),
      ).not.toBeInTheDocument();
    },
  );

  it('keeps pinning and customization inside the open drawer', async () => {
    const drawer = await openDrawer();
    const menu = await openMenu();
    pointerClick(within(menu).getByRole('button', { name: 'Unpin Documents' }));
    expect(
      within(menu).getByRole('button', { name: 'Pin Documents' }),
    ).toBeVisible();
    pointerClick(within(menu).getByRole('button', { name: 'Customize' }));
    expect(
      within(menu).getByRole('button', { name: 'Customize' }),
    ).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByRole('dialog', { name: 'Views' })).toBe(drawer);
  });

  it('closes the menu on Escape, then closes the drawer on a second Escape', async () => {
    const drawer = await openDrawer();
    const menu = await openMenu();
    fireEvent.keyDown(within(menu).getByRole('button', { name: 'Documents' }), {
      key: 'Escape',
    });
    expect(
      screen.queryByRole('button', { name: 'Customize' }),
    ).not.toBeInTheDocument();
    expect(screen.getByRole('dialog', { name: 'Views' })).toBe(drawer);
    fireEvent.keyDown(drawer, { key: 'Escape' });
    expect(
      screen.queryByRole('dialog', { name: 'Views' }),
    ).not.toBeInTheDocument();
  });

  it.each([false, true])(
    'closes on a genuine outside click (menu open: %s)',
    async (menuOpen) => {
      await openDrawer();
      if (menuOpen) await openMenu();
      const backdrop = document.querySelector('[data-workbench-backdrop]');
      if (!(backdrop instanceof HTMLElement))
        throw new Error('Missing backdrop');
      pointerClick(backdrop);
      expect(
        screen.queryByRole('dialog', { name: 'Views' }),
      ).not.toBeInTheDocument();
    },
  );
});
