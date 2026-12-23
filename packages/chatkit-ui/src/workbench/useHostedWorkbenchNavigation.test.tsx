import * as React from 'react';
import { act, renderHook, waitFor } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import type { ChatKitWorkbenchOptions } from '@xpert-ai/chatkit-types';
import type {
  XpertExtensionViewManifest,
  XpertViewQuery,
} from '@xpert-ai/xpert-sdk';
import { EditorLifecycle } from './editors/editor-lifecycle';
import {
  useHostedWorkbenchNavigation,
  useWorkbenchViewNavigation,
} from './useHostedWorkbenchNavigation';

const local = vi.hoisted(() =>
  vi.fn(() => ({ remember: vi.fn(), forget: vi.fn() })),
);
const parent = vi.hoisted(() => ({
  isParentAvailable: false,
  sendCommand: vi.fn(),
}));
vi.mock('./resource-cards/useResourceCardNavigation', () => ({
  useResourceCardNavigation: local,
}));
vi.mock('../hooks/useParentMessenger', () => ({
  useParentMessenger: () => parent,
}));
const views = [{ key: 'markdown' }] as XpertExtensionViewManifest[];

it('keeps native focus on a late URL echo but honors history and explicit refocus', async () => {
  const first = { viewKey: 'a' };
  const second = { viewKey: 'b' };
  const restore = vi.fn(() => true);
  const onNavigationChange = vi.fn();
  const state = (
    view: typeof first,
    currentView: typeof first | null,
    requestId?: string,
  ) => ({
    projectId: 'project',
    scopeKey: 'scope',
    ready: true,
    currentView,
    canPublish: currentView !== null,
    options: {
      navigation: { projectId: 'project', view, requestId },
      onNavigationChange,
    },
    restore,
    onError: vi.fn(),
    close: vi.fn(),
  });
  const f = renderHook(useHostedWorkbenchNavigation, {
    initialProps: state(first, first),
  });
  restore.mockClear();
  f.rerender(state(first, second));
  await waitFor(() => expect(onNavigationChange).toHaveBeenCalledTimes(1));
  f.rerender(state(first, null));
  f.rerender(state(second, null));
  expect(restore).not.toHaveBeenCalled();
  f.rerender(state(first, null));
  expect(restore).toHaveBeenLastCalledWith(first);
  f.rerender(state(second, null));
  expect(restore).toHaveBeenLastCalledWith(second);
  f.rerender(state(second, null, 'menu-click'));
  expect(restore).toHaveBeenCalledTimes(3);
});

function fixture(
  view:
    | (NonNullable<ChatKitWorkbenchOptions['navigation']>['view'] & {
        selectionId: string;
      })
    | null = {
    viewKey: 'markdown',
    selectionId: 'next',
  },
) {
  const editors = new EditorLifecycle();
  let finish!: (ready: boolean) => void;
  const save = new Promise<boolean>((resolve) => {
    finish = resolve;
  });
  const handle = {
    tabKey: 'markdown',
    resourceId: 'old',
    dirty: true,
    prepare: vi.fn(() => save),
  };
  editors.register('editor', handle);
  const onError = vi.fn(),
    onNavigationChange = vi.fn();
  const options: ChatKitWorkbenchOptions = {
    navigation: { projectId: 'project', view },
    onNavigationChange,
  };
  const hook = renderHook(
    ({ scopeKey }) => {
      const [queries, setQueries] = React.useState<
        Record<string, XpertViewQuery>
      >({ markdown: { selectionId: 'old' } });
      const [open, setOpen] = React.useState(true);
      const [expanded, setExpanded] = React.useState(false);
      const [activeViewKey, selectView] = React.useState('markdown');
      useWorkbenchViewNavigation({
        editors,
        unsavedMessage: 'Unsaved changes',
        enabled: true,
        options,
        historyScope: 'history',
        projectId: 'project',
        scopeKey,
        ready: true,
        open,
        expanded,
        activeViewKey,
        views,
        queries,
        setQueries,
        selectView,
        setOpen,
        setExpanded,
        onError,
      });
      return { queries, open, expanded, setExpanded };
    },
    { initialProps: { scopeKey: 'scope-1' } },
  );
  return {
    ...hook,
    onError,
    onNavigationChange,
    prepare: handle.prepare,
    complete(ready: boolean) {
      if (ready) editors.register('editor', { ...handle, dirty: false });
      finish(ready);
    },
  };
}

describe('hosted navigation with collaborative editors', () => {
  it('preserves resource identity when maximizing and reporting a resource tab layout', async () => {
    const contentId = 'c46ba277-61ca-4606-8689-487cdacb7c0f';
    const view = {
      viewKey: 'markdown',
      selectionId: contentId,
      parameters: { contentId },
      layout: 'maximized' as const,
    };
    const f = fixture(view);
    await waitFor(() => expect(f.result.current.expanded).toBe(true));
    expect(f.prepare).not.toHaveBeenCalled();
    expect(f.onNavigationChange).not.toHaveBeenCalled();
    act(() => f.result.current.setExpanded(false));
    await waitFor(() =>
      expect(f.onNavigationChange).toHaveBeenCalledWith({
        projectId: 'project',
        view: { ...view, layout: 'split' },
      }),
    );
    expect(f.result.current.queries.markdown.selectionId).toBe('old');
  });

  it('maximizes only after the editor saves and reports a manual layout change', async () => {
    const f = fixture({
      viewKey: 'markdown',
      selectionId: 'next',
      layout: 'maximized',
    });
    expect(f.result.current.expanded).toBe(false);
    await act(async () => f.complete(true));
    await waitFor(() => expect(f.result.current.expanded).toBe(true));
    expect(f.onNavigationChange).not.toHaveBeenCalled();
    act(() => f.result.current.setExpanded(false));
    await waitFor(() =>
      expect(f.onNavigationChange).toHaveBeenCalledWith({
        projectId: 'project',
        view: { viewKey: 'markdown', selectionId: 'next', layout: 'split' },
      }),
    );
  });

  it('does not maximize or replace a document when saving is blocked', async () => {
    const f = fixture({
      viewKey: 'markdown',
      selectionId: 'next',
      layout: 'maximized',
    });
    await act(async () => f.complete(false));
    await waitFor(() => expect(f.onError).toHaveBeenCalled());
    expect(f.result.current.expanded).toBe(false);
    expect(f.result.current.queries.markdown.selectionId).toBe('old');
  });

  it('selects an already mounted dirty resource without requesting a save on URL echo', async () => {
    const f = fixture({ viewKey: 'markdown', selectionId: 'old' });
    await act(async () => {});
    expect(f.prepare).not.toHaveBeenCalled();
    expect(f.onError).not.toHaveBeenCalled();
    expect(f.result.current.queries.markdown.selectionId).toBe('old');
  });

  it('still gates an explicit reload of the same dirty resource', async () => {
    const f = fixture({
      viewKey: 'markdown',
      selectionId: 'old',
      parameters: { reload: 1 },
    });
    expect(f.prepare).toHaveBeenCalledTimes(1);
    await act(async () => f.complete(false));
    await waitFor(() => expect(f.onError).toHaveBeenCalledTimes(1));
    expect(f.result.current.queries.markdown.parameters).toBeUndefined();
  });
  it('awaits save before replaying a document address and disables competing local history', async () => {
    const f = fixture();
    expect(f.result.current.queries.markdown.selectionId).toBe('old');
    expect(local).toHaveBeenLastCalledWith(
      expect.objectContaining({ enabled: false }),
    );
    await act(async () => f.complete(true));
    await waitFor(() =>
      expect(f.result.current.queries.markdown.selectionId).toBe('next'),
    );
    expect(f.onError).not.toHaveBeenCalled();
  });

  it.each(['replace', 'close'] as const)(
    'keeps the document and restores its host address when %s cannot save',
    async (action) => {
      const f = fixture(action === 'close' ? null : undefined);
      await act(async () => f.complete(false));
      await waitFor(() => expect(f.onError).toHaveBeenCalled());
      expect(f.result.current.queries.markdown.selectionId).toBe('old');
      expect(f.result.current.open).toBe(true);
      await waitFor(() =>
        expect(f.onNavigationChange).toHaveBeenCalledWith({
          projectId: 'project',
          view: { viewKey: 'markdown', selectionId: 'old' },
        }),
      );
    },
  );

  it('does not apply a completed save to a superseded authorized scope', async () => {
    const f = fixture();
    f.rerender({ scopeKey: 'scope-2' });
    await act(async () => f.complete(false));
    await waitFor(() => expect(f.onError).toHaveBeenCalledTimes(1));
    expect(f.result.current.queries.markdown.selectionId).toBe('old');
  });
});
