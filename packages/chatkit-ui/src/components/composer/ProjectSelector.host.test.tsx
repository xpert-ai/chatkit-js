import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
} from '@testing-library/react';
import { it, expect, vi } from 'vitest';
import { Client } from '@xpert-ai/xpert-sdk';
import type {
  HostProjectCreation,
  ProjectCreationRequest,
  ProjectCreationCatalog,
  ProjectTeamRequest,
  ProjectTeamPreview,
} from '@xpert-ai/chatkit-types';
import { ProjectActionsContext } from '../../providers/ProjectActions';
import { ParentMessengerContext } from '../../providers/ParentMessenger';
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
const allowed = ['assistant.project.directory.read', 'project.create.host'];
const direct = [
  'assistant.project.directory.read',
  'project.create',
  'project.types.read',
];
function fixture(defaultProjectType = app) {
  const client = new Client({ apiUrl: 'https://example.test/api/ai' });
  const types = vi
    .spyOn(client.projects, 'types')
    .mockResolvedValue({ items, defaultProjectType });
  const create = vi
    .spyOn(client.projects, 'create')
    .mockResolvedValue({ id: 'direct', name: 'B', status: 'active' });
  vi.spyOn(client.projects, 'list').mockResolvedValue({
    items: [{ id: 'A', name: 'Existing project', status: 'active' }],
    total: 1,
  });
  const hostCreation = {
    listTypes: vi
      .fn<
        (request: { assistantId: string }) => Promise<ProjectCreationCatalog>
      >()
      .mockResolvedValue({ items, defaultProjectType }),
    create: vi
      .fn<(request: ProjectCreationRequest) => Promise<{ id: string }>>()
      .mockResolvedValue({ id: 'B' }),
  };
  const change = vi.fn();
  function callback(
    host: typeof hostCreation & {
      previewTeam?: (
        request: ProjectTeamRequest,
      ) => Promise<ProjectTeamPreview>;
    },
  ): HostProjectCreation {
    return (request) => {
      switch (request.action) {
        case 'types':
          return host.listTypes({ assistantId: request.assistantId });
        case 'preview':
          return (
            host.previewTeam?.({
              assistantId: request.assistantId,
              projectType: request.projectType,
            }) ??
            Promise.resolve({
              projectType: app,
              assistants: [{ id: 'main', name: 'entry' }],
            })
          );
        case 'create': {
          const { assistantId, kind, name, projectType, xpertIds } = request;
          return host.create({
            assistantId,
            kind,
            name,
            projectType,
            ...(xpertIds && { xpertIds }),
          });
        }
        default:
          throw new Error('Unexpected View operation');
      }
    };
  }
  const selector = (
    actions = allowed,
    host:
      | Parameters<typeof callback>[0]
      | HostProjectCreation
      | null = hostCreation,
    createProjectTypes?: (typeof app)[],
  ) => (
    <ProjectActionsContext.Provider
      value={(action) => actions.includes(action)}
    >
      <ProjectSelector
        client={client}
        xpertId="main"
        activeProjectId="A"
        hostCreation={
          host && typeof host === 'object'
            ? callback(host)
            : (host ?? undefined)
        }
        createProjectTypes={createProjectTypes}
        createEnabled
        autoNewEnabled
        onProjectChange={change}
      />
    </ProjectActionsContext.Provider>
  );
  return { client, types, create, hostCreation, selector, change };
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
it('uses signed-in host creation from a Project without expanding SDK permissions or auto-new', async () => {
  const { selector, types, create, change, hostCreation } = fixture();
  render(selector());
  await submit();
  expect(hostCreation.listTypes).toHaveBeenCalledWith({ assistantId: 'main' });
  expect(hostCreation.create).toHaveBeenCalledWith({
    assistantId: 'main',
    name: 'B',
    projectType: app,
    kind: 'application',
    xpertIds: ['main'],
  });
  await waitFor(() =>
    expect(change).toHaveBeenCalledWith('B', {
      mode: 'existing',
      projectId: 'B',
    }),
  );
  expect(create).not.toHaveBeenCalled();
  expect(types).not.toHaveBeenCalled();
});
it('opens creation for an App-only host catalog without a default', async () => {
  const { selector, hostCreation, create } = fixture();
  hostCreation.listTypes.mockResolvedValue({ items: [items[0]] });
  render(selector());
  await submit();
  expect(hostCreation.create).toHaveBeenCalledWith({
    assistantId: 'main',
    name: 'B',
    projectType: app,
    kind: 'application',
    xpertIds: ['main'],
  });
  expect(create).not.toHaveBeenCalled();
});
it('skips unavailable and disallowed host types when selecting a fallback', async () => {
  const { selector, hostCreation } = fixture();
  const archived = { ...app, projectTypeKey: 'archived' };
  hostCreation.listTypes.mockResolvedValue({
    items: [
      { ...items[0], ...archived, available: false, title: 'Archived' },
      { ...items[0], projectTypeKey: 'other', title: 'Other' },
      ...items,
    ],
  });
  render(selector(allowed, hostCreation, [archived, app]));
  await submit();
  expect(hostCreation.create).toHaveBeenCalledWith(
    expect.objectContaining({ projectType: app, kind: 'application' }),
  );
});
it('keeps General as the implicit default when the host offers it', async () => {
  const { selector, hostCreation } = fixture();
  hostCreation.listTypes.mockResolvedValue({ items });
  render(selector());
  await submit('General');
  expect(hostCreation.create).toHaveBeenCalledWith(
    expect.objectContaining({ projectType: general, kind: 'general' }),
  );
});
it('keeps creation disabled when no host type is available', async () => {
  const { selector, hostCreation } = fixture();
  hostCreation.listTypes.mockResolvedValue({
    items: [{ ...items[0], available: false }],
  });
  render(selector());
  await open();
  expect(
    screen.getByRole('button', { name: 'composer.projects.new' }),
  ).toBeDisabled();
  expect(hostCreation.create).not.toHaveBeenCalled();
});
it('routes the user-selected type instead of assuming the current App', async () => {
  const { selector, hostCreation, create } = fixture();
  render(selector());
  await submit('Hiring', 'General');
  expect(hostCreation.create).toHaveBeenCalledWith({
    assistantId: 'main',
    name: 'B',
    projectType: general,
    kind: 'general',
  });
  expect(create).not.toHaveBeenCalled();
});
it('supports an ordinary Assistant without a declared type after a successful empty catalog', async () => {
  const { selector, hostCreation, create } = fixture();
  hostCreation.listTypes.mockResolvedValue({ items: [] });
  render(selector());
  await submit('');
  expect(hostCreation.create).toHaveBeenCalledWith({
    assistantId: 'main',
    name: 'B',
    projectType: general,
    kind: 'general',
  });
  expect(create).not.toHaveBeenCalled();
});
it('uses the registered target on a direct grant and never falls back to a single expert on error', async () => {
  const { selector, create, change, hostCreation } = fixture();
  hostCreation.create.mockRejectedValue(new Error('installation changed'));
  render(selector(direct));
  await submit();
  await screen.findByText('composer.projects.createUnknown');
  expect(hostCreation.listTypes).not.toHaveBeenCalled();
  expect(hostCreation.create).toHaveBeenCalledOnce();
  expect(change).not.toHaveBeenCalled();
  expect(create).not.toHaveBeenCalled();
});
it('delegates general creation even on direct grants when hosted', async () => {
  const { selector, create, change, hostCreation } = fixture(general);
  render(selector(direct));
  await submit('General');
  expect(change).toHaveBeenCalledWith('B', {
    mode: 'existing',
    projectId: 'B',
  });
  expect(hostCreation.create).toHaveBeenCalledWith({
    assistantId: 'main',
    kind: 'general',
    name: 'B',
    projectType: general,
  });
  expect(create).not.toHaveBeenCalled();
});
it('retains standalone SDK creation without a host', async () => {
  const { selector, create, change } = fixture(general);
  render(selector(direct, null));
  await submit('General');
  expect(change).toHaveBeenCalledWith('direct', {
    mode: 'existing',
    projectId: 'direct',
  });
  expect(create).toHaveBeenCalledOnce();
});
it('requires both the host and a live handoff action and preserves discovery on catalog failure', async () => {
  const { selector, hostCreation } = fixture();
  const { rerender } = render(selector([allowed[0]]));
  await open();
  expect(hostCreation.listTypes).not.toHaveBeenCalled();
  expect(
    document.querySelector('[data-slot=composer-project-create]'),
  ).toBeNull();
  rerender(selector(allowed, null));
  expect(
    document.querySelector('[data-slot=composer-project-create]'),
  ).toBeNull();
  hostCreation.listTypes.mockRejectedValue(new Error('offline'));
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
it('bridges manual general creation and ignores late responses after revocation', async () => {
  const { selector, create, change } = fixture(general);
  const host: HostProjectCreation = JSON.parse('"[ChatKitMethod]"');
  let resolve!: (value: { id: string }) => void;
  const sendCommand = vi
    .fn()
    .mockResolvedValueOnce({ items, defaultProjectType: general })
    .mockReturnValueOnce(
      new Promise((done) => {
        resolve = done;
      }),
    );
  const register = vi.fn(() => vi.fn());
  const content = (actions: string[]) => (
    <ParentMessengerContext.Provider
      value={{
        isParentAvailable: true,
        sendCommand,
        sendEvent: vi.fn(),
        updateComposer: vi.fn(),
        focusComposer: vi.fn(),
        registerOnSetOptions: register,
        registerOnSetPetEnabled: register,
        registerOnSetComposerValue: register,
        registerOnSetRuntimeCapabilities: register,
        registerOnFocusComposer: register,
      }}
    >
      {selector(actions, host)}
    </ParentMessengerContext.Provider>
  );
  const { rerender } = render(content(allowed));
  await submit('General');
  expect(sendCommand).toHaveBeenCalledWith('onProjectCreation', {
    action: 'types',
    assistantId: 'main',
  });
  expect(sendCommand).toHaveBeenCalledWith('onProjectCreation', {
    action: 'create',
    assistantId: 'main',
    name: 'B',
    projectType: general,
    kind: 'general',
  });
  rerender(content([allowed[0]]));
  await act(async () => resolve({ id: 'B' }));
  expect(change).not.toHaveBeenCalled();
  expect(create).not.toHaveBeenCalled();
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
  const { selector, hostCreation, change } = fixture();
  const previewTeam = vi.fn().mockResolvedValue(preview);
  hostCreation.listTypes.mockResolvedValue({
    items: [items[0], { ...items[1], available: false }],
  });
  render(selector(allowed, { ...hostCreation, previewTeam }));
  const submit = await openHiring();
  expect(screen.getByRole('dialog')).toBeInTheDocument();
  const role = await screen.findByRole('checkbox', { name: 'Review' });
  expect(previewTeam).toHaveBeenCalledExactlyOnceWith({
    assistantId: 'main',
    projectType: app,
  });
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
  expect(hostCreation.create).toHaveBeenCalledExactlyOnceWith({
    assistantId: 'main',
    projectType: app,
    kind: 'application',
    name: 'B',
    xpertIds: ['main'],
  });
});

it('blocks mismatched previews, retries and cancels without creating a project', async () => {
  const { selector, hostCreation, change } = fixture();
  const previewTeam = vi
    .fn()
    .mockResolvedValueOnce({ ...preview, projectType: general })
    .mockResolvedValue(preview);
  render(selector(direct, { ...hostCreation, previewTeam }));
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
  expect(hostCreation.create).not.toHaveBeenCalled();
});

it('discards late app previews when the user chooses a general project', async () => {
  const { selector, hostCreation } = fixture();
  let resolve!: (data: typeof preview) => void;
  const previewTeam = vi.fn().mockReturnValue(
    new Promise((done) => {
      resolve = done;
    }),
  );
  render(selector(allowed, { ...hostCreation, previewTeam }));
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
    expect(hostCreation.create).toHaveBeenCalledExactlyOnceWith({
      assistantId: 'main',
      projectType: general,
      kind: 'general',
      name: 'B',
    }),
  );
});

it('preserves the draft after host cancellation and reports real errors', async () => {
  const { selector, hostCreation, change } = fixture();
  hostCreation.create
    .mockRejectedValueOnce({ name: 'AbortError' })
    .mockRejectedValueOnce(new Error('denied'));
  render(selector());
  await submit();
  expect(screen.queryByRole('alert')).toBeNull();
  expect(
    screen.getByRole('textbox', { name: 'composer.projects.namePlaceholder' }),
  ).toHaveValue(' B ');
  fireEvent.click(
    screen.getByRole('button', { name: 'composer.projects.create' }),
  );
  await screen.findByText('composer.projects.createUnknown');
  expect(change).not.toHaveBeenCalled();
});
