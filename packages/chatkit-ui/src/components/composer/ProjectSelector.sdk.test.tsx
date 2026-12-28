import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
} from '@testing-library/react';
import { it, expect, vi } from 'vitest';
import { Client } from '@xpert-ai/xpert-sdk';
import { ProjectActionsContext } from '../../providers/ProjectActions';
import { ProjectSelector } from './ProjectSelector';

vi.mock('../../providers/Theme', () => ({
  useTheme: () => ({
    theme: { radius: 'sharp', density: 'compact', colorScheme: 'dark' },
  }),
}));
vi.mock('../../i18n/useChatkitTranslation', () => ({
  useChatkitTranslation: () => ({
    i18n: { language: 'en' },
    t: (key: string) => key,
  }),
}));
const app = { applicationKey: 'example:recruitment', projectTypeKey: 'hiring' };
const general = { applicationKey: 'platform', projectTypeKey: 'general' };
const shared = {
  applicationTitle: 'Application',
  available: true,
  binding: { kind: 'project' as const },
};
const items = [
  { ...app, ...shared, title: 'Hiring', creation: 'application' as const },
  { ...general, ...shared, title: 'General' },
];
const allowed = ['assistant.project.directory.read', 'project.create.manual'];
const direct = [
  'assistant.project.directory.read',
  'project.create',
  'project.create.manual',
  'project.types.read',
];
function fixture(defaultProjectType = app) {
  const client = new Client({ apiUrl: 'https://example.test/api/ai' });
  const types = vi
    .spyOn(client.projects, 'types')
    .mockResolvedValue({ items, defaultProjectType });
  const project = { id: 'B', name: 'B', status: 'active' as const };
  const create = vi.spyOn(client.projects, 'create').mockResolvedValue(project);
  const assistants = vi.spyOn(client.projects, 'assistants').mockResolvedValue({
    projectType: app,
    assistants: [{ id: 'main', name: 'Entry' }],
  });
  vi.spyOn(client.projects, 'list').mockResolvedValue({
    items: [{ id: 'A', name: 'Existing project', status: 'active' }],
    total: 1,
  });
  const change = vi.fn();
  const selector = (actions = allowed, createProjectTypes?: (typeof app)[]) => (
    <ProjectActionsContext.Provider
      value={(action) => actions.includes(action)}
    >
      <ProjectSelector
        client={client}
        xpertId="main"
        activeProjectId="A"
        createProjectTypes={createProjectTypes}
        createEnabled
        autoNewEnabled
        onProjectChange={change}
      />
    </ProjectActionsContext.Provider>
  );
  return { client, project, types, create, assistants, selector, change };
}
async function open() {
  fireEvent.click(
    screen.getByRole('button', { name: 'composer.projects.select' }),
  );
  await screen.findByText('Existing project', {
    selector: 'button[data-slot=composer-project-item] span',
  });
}
async function submit(title = 'Hiring', changeTo?: string) {
  await open();
  const start = await screen.findByRole('button', {
    name: title ? 'composer.projects.new · ' + title : 'composer.projects.new',
  });
  await waitFor(() => expect(start).toBeEnabled());
  fireEvent.click(start);
  if (changeTo) {
    fireEvent.keyDown(
      screen.getByRole('combobox', { name: 'composer.projects.type' }),
      { key: 'ArrowDown' },
    );
    fireEvent.keyDown(
      await screen.findByRole('option', { name: 'Application / ' + changeTo }),
      { key: 'Enter' },
    );
  }
  fireEvent.change(
    screen.getByRole('textbox', { name: 'composer.projects.namePlaceholder' }),
    { target: { value: ' B ' } },
  );
  await waitFor(() =>
    expect(
      screen.getByRole('button', { name: 'composer.projects.create' }),
    ).toBeEnabled(),
  );
  await act(async () => {
    fireEvent.click(
      screen.getByRole('button', { name: 'composer.projects.create' }),
    );
  });
}
it('uses the standard create endpoint for an installed type inside a Project without enabling auto-new', async () => {
  const { selector, types, create, change, assistants } = fixture();
  render(selector());
  await submit();
  expect(types).toHaveBeenCalledExactlyOnceWith({
    xpertId: 'main',
    purpose: 'creation',
    signal: expect.any(AbortSignal),
  });
  expect(assistants).toHaveBeenCalledExactlyOnceWith({ xpertId: 'main' });
  expect(create).toHaveBeenCalledExactlyOnceWith(
    { name: 'B', projectType: app, xpertIds: ['main'] },
    { entryXpertId: 'main', signal: expect.any(AbortSignal) },
  );
  await waitFor(() =>
    expect(change).toHaveBeenCalledWith('B', {
      mode: 'existing',
      projectId: 'B',
    }),
  );
});
it('opens creation for an App-only catalog without a default', async () => {
  const { selector, types, create } = fixture();
  types.mockResolvedValue({ items: [items[0]] });
  render(selector());
  await submit();
  expect(create).toHaveBeenCalledWith(
    {
      name: 'B',
      projectType: app,

      xpertIds: ['main'],
    },
    expect.objectContaining({ entryXpertId: 'main' }),
  );
  expect(create).toHaveBeenCalledOnce();
});
it('skips unavailable and disallowed types when selecting a fallback', async () => {
  const { selector, types, create } = fixture();
  const archived = { ...app, projectTypeKey: 'archived' };
  types.mockResolvedValue({
    items: [
      { ...items[0], ...archived, available: false, title: 'Archived' },
      { ...items[0], projectTypeKey: 'other', title: 'Other' },
      ...items,
    ],
  });
  render(selector(allowed, [archived, app]));
  await submit();
  expect(create).toHaveBeenCalledWith(
    expect.objectContaining({ projectType: app }),
    expect.anything(),
  );
});
it('keeps General as the implicit default when the catalog offers it', async () => {
  const { selector, types, create } = fixture();
  types.mockResolvedValue({ items });
  render(selector());
  await submit('General');
  expect(create).toHaveBeenCalledWith(
    expect.objectContaining({ projectType: general }),
    expect.anything(),
  );
});
it('keeps creation disabled when no type is available', async () => {
  const { selector, types, create } = fixture();
  types.mockResolvedValue({
    items: [{ ...items[0], available: false }],
  });
  render(selector());
  await open();
  expect(
    screen.getByRole('button', { name: 'composer.projects.new' }),
  ).toBeDisabled();
  expect(create).not.toHaveBeenCalled();
});
it('routes the user-selected type instead of assuming the current App', async () => {
  const { selector, create } = fixture();
  render(selector());
  await submit('Hiring', 'General');
  expect(create).toHaveBeenCalledWith(
    {
      name: 'B',
      projectType: general,
      xpertIds: ['main'],
    },
    expect.objectContaining({ entryXpertId: 'main' }),
  );
  expect(create).toHaveBeenCalledOnce();
});
it('supports an ordinary Assistant without a declared type after a successful empty catalog', async () => {
  const { selector, types, create } = fixture();
  types.mockResolvedValue({ items: [] });
  render(selector());
  await submit('');
  expect(create).toHaveBeenCalledWith(
    {
      name: 'B',
      projectType: general,
      xpertIds: ['main'],
    },
    expect.objectContaining({ entryXpertId: 'main' }),
  );
  expect(create).toHaveBeenCalledOnce();
});
it('keeps a direct grant on the same SDK path and never retries a conflict as a single-expert project', async () => {
  const { selector, types, create, change } = fixture();
  create.mockRejectedValue({ status: 409 });
  render(selector(direct));
  await submit();
  await screen.findByText('composer.projects.createUnknown');
  expect(types).toHaveBeenCalledExactlyOnceWith({
    xpertId: 'main',
    signal: expect.any(AbortSignal),
  });
  expect(create).toHaveBeenCalledOnce();
  expect(change).not.toHaveBeenCalled();
});
it('retains the existing create payload and grant for older servers', async () => {
  const { selector, create, change } = fixture(general);
  render(selector(direct.filter((key) => key !== 'project.create.manual')));
  await submit('General');
  expect(change).toHaveBeenCalledWith('B', {
    mode: 'existing',
    projectId: 'B',
  });
  expect(create).toHaveBeenCalledExactlyOnceWith(
    { name: 'B', projectType: general, xpertIds: ['main'] },
    { signal: expect.any(AbortSignal) },
  );
});
it('requires a live manual grant and preserves discovery on catalog failure', async () => {
  const { selector, types } = fixture();
  const { rerender } = render(selector([allowed[0]]));
  await open();
  expect(types).not.toHaveBeenCalled();
  expect(
    document.querySelector('[data-slot=composer-project-create]'),
  ).toBeNull();
  types.mockRejectedValue(new Error('offline'));
  rerender(selector());
  await screen.findByText('composer.projects.loadError');
  await screen.findByText('Existing project', {
    selector: 'button[data-slot=composer-project-item] span',
  });
  expect(
    document.querySelector('[data-slot=composer-project-create]'),
  ).toBeDisabled();
  expect(
    document.querySelector('[data-slot=composer-project-auto-new]'),
  ).toBeNull();
});
it('ignores a late result after revocation', async () => {
  const { selector, create, change, project } = fixture(general);
  let resolve!: (value: typeof project) => void;
  create.mockReturnValueOnce(
    new Promise((done) => {
      resolve = done;
    }),
  );
  const { rerender } = render(selector());
  await submit('General');
  rerender(selector([allowed[0]]));
  await act(async () => resolve(project));
  expect(change).not.toHaveBeenCalled();
  expect(create).toHaveBeenCalledOnce();
});

const preview = {
  projectType: app,
  assistants: [
    { id: 'main', name: 'A1' },
    { id: 'review', name: 'A2', requires: ['stats'] },
    { id: 'stats', name: 'A3' },
  ],
  roles: [
    { key: 'reviewer', title: 'Review', xpertIds: ['review'] },
    { key: 'group', title: 'Team', xpertIds: ['main', 'review'] },
    { key: 'empty', title: 'Vacant', xpertIds: [] },
  ],
};
async function openHiring() {
  await open();
  fireEvent.click(
    await screen.findByRole('button', {
      name: 'composer.projects.new · Hiring',
    }),
  );
  fireEvent.change(
    screen.getByRole('textbox', { name: 'composer.projects.namePlaceholder' }),
    { target: { value: ' B ' } },
  );
  return screen.getByRole('button', { name: 'composer.projects.create' });
}

it('selects by role and expert in one form, locks dependencies and submits only selected IDs', async () => {
  const { selector, types, create, assistants, change } = fixture();
  assistants.mockResolvedValue(preview);
  types.mockResolvedValue({
    items: [items[0], { ...items[1], available: false }],
  });
  render(selector(allowed));
  const submit = await openHiring();
  expect(screen.getByRole('dialog')).toBeInTheDocument();
  const role = await screen.findByRole('checkbox', { name: 'Review' });
  expect(assistants).toHaveBeenCalledExactlyOnceWith({ xpertId: 'main' });
  expect(screen.queryByRole('combobox')).toBeNull();
  expect(screen.queryByText('composer.projects.initialSop')).toBeNull();
  expect(screen.getByRole('checkbox', { name: /A1/ })).toBeDisabled();
  expect(screen.getByRole('checkbox', { name: /Vacant/ })).toBeDisabled();
  expect(screen.getByRole('checkbox', { name: /A3/ })).toBeDisabled();
  expect(role).toBeChecked();
  fireEvent.click(role);
  expect(screen.getByRole('checkbox', { name: 'A2' })).not.toBeChecked();
  expect(screen.getByRole('checkbox', { name: 'Team' })).toBePartiallyChecked();
  fireEvent.click(screen.getByRole('checkbox', { name: 'A3' }));
  fireEvent.click(screen.getByRole('checkbox', { name: 'A2' }));
  expect(role).toBeChecked();
  expect(screen.getByRole('checkbox', { name: /A3/ })).toBeChecked();
  fireEvent.click(role);
  expect(screen.getByRole('checkbox', { name: 'A3' })).not.toBeChecked();
  fireEvent.click(submit);
  await waitFor(() => expect(change).toHaveBeenCalledOnce());
  expect(create).toHaveBeenCalledExactlyOnceWith(
    {
      projectType: app,

      name: 'B',
      xpertIds: ['main'],
    },
    expect.objectContaining({ entryXpertId: 'main' }),
  );
});

it('blocks mismatched previews, retries and cancels without creating a project', async () => {
  const { selector, create, assistants, change } = fixture();
  assistants
    .mockResolvedValueOnce({ ...preview, projectType: general })
    .mockResolvedValue(preview);
  render(selector(direct));
  const submit = await openHiring();
  await screen.findByText('composer.projects.teamError');
  expect(submit).toBeDisabled();
  const form = submit.closest('form');
  if (!form) throw new Error('Missing creation form');
  fireEvent.submit(form);
  fireEvent.click(screen.getByText('composer.projects.retry'));
  await screen.findByText('A2');
  expect(submit).toBeEnabled();
  fireEvent.click(screen.getByText('composer.projects.cancel'));
  expect(screen.queryByRole('alert')).toBeNull();
  expect(change).not.toHaveBeenCalled();
  expect(create).not.toHaveBeenCalled();
});

it('discards late app previews when the user chooses a general project', async () => {
  const { selector, create, assistants } = fixture();
  let resolve!: (data: typeof preview) => void;
  assistants.mockReturnValue(
    new Promise((done) => {
      resolve = done;
    }),
  );
  render(selector(allowed));
  const submit = await openHiring();
  expect(submit).toBeDisabled();
  fireEvent.keyDown(screen.getByRole('combobox'), { key: 'ArrowDown' });
  fireEvent.keyDown(
    await screen.findByRole('option', { name: 'Application / General' }),
    { key: 'Enter' },
  );
  await act(async () => resolve(preview));
  expect(screen.queryByText('A2')).toBeNull();
  fireEvent.click(submit);
  await waitFor(() =>
    expect(create).toHaveBeenCalledExactlyOnceWith(
      {
        projectType: general,
        xpertIds: ['main'],
        name: 'B',
      },
      expect.objectContaining({ entryXpertId: 'main' }),
    ),
  );
});

it('keeps the draft on explicit rejection and freezes after an uncertain write', async () => {
  const { selector, create, change } = fixture();
  create
    .mockRejectedValueOnce({ status: 403 })
    .mockRejectedValueOnce(new Error('offline'));
  render(selector());
  await submit();
  await screen.findByText('composer.projects.createError');
  expect(
    screen.getByRole('textbox', { name: 'composer.projects.namePlaceholder' }),
  ).toHaveValue(' B ');
  fireEvent.click(
    screen.getByRole('button', { name: 'composer.projects.create' }),
  );
  await screen.findByText('composer.projects.createUnknown');
  expect(change).not.toHaveBeenCalled();
});
