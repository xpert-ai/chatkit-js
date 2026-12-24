import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
} from '@testing-library/react';
import { it, expect, vi } from 'vitest';
import { Client } from '@xpert-ai/xpert-sdk';
import type { HostProjectCreation } from '@xpert-ai/chatkit-types';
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
      .fn<HostProjectCreation['listTypes']>()
      .mockResolvedValue({ items, defaultProjectType }),
    create: vi
      .fn<HostProjectCreation['create']>()
      .mockResolvedValue({ id: 'B' }),
  };
  const change = vi.fn();
  const selector = (
    actions = allowed,
    host: HostProjectCreation | null = hostCreation,
    createProjectTypes?: (typeof app)[],
  ) => (
    <ProjectActionsContext.Provider
      value={(action) => actions.includes(action)}
    >
      <ProjectSelector
        client={client}
        xpertId="main"
        activeProjectId="A"
        hostCreation={host ?? undefined}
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
  await screen.findByText('composer.projects.createError');
  expect(hostCreation.listTypes).not.toHaveBeenCalled();
  expect(hostCreation.create).toHaveBeenCalledOnce();
  expect(change).not.toHaveBeenCalled();
  expect(create).not.toHaveBeenCalled();
});
it('keeps direct general project creation on the SDK even with host support', async () => {
  const { selector, create, change, hostCreation } = fixture(general);
  render(selector(direct));
  await submit('General');
  await waitFor(() =>
    expect(change).toHaveBeenCalledWith('direct', {
      mode: 'existing',
      projectId: 'direct',
    }),
  );
  expect(create.mock.calls[0][0]).toEqual({
    name: 'B',
    projectType: general,
    xpertIds: ['main'],
  });
  expect(hostCreation.create).not.toHaveBeenCalled();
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
  const host: HostProjectCreation = JSON.parse(
    '{"listTypes":"[ChatKitMethod]","create":"[ChatKitMethod]"}',
  );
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
  expect(sendCommand).toHaveBeenCalledWith('onProjectCreationTypes', {
    assistantId: 'main',
  });
  expect(sendCommand).toHaveBeenCalledWith('onCreateProject', {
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
