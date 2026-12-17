import { act, renderHook } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { contentTabKey } from './content/tab-identity';
import { EditorLifecycle } from './editors/editor-lifecycle';
import { useEditorTabClose } from './editors/useEditorTabClose';
import { manifest } from './remote-view/RemoteViewFrame.test-fixture';
import { useWorkbenchViewTabs } from './useWorkbenchViewTabs';

const source = manifest.key;
const adjacent = 'other-view';
const board = 'board';
const resource = contentTabKey(board, {
  parameters: { contentId: 'cef1b690-fde3-4cc0-982a-e930e6206d8d' },
});

function setup() {
  const select = vi.fn();
  const editors = new EditorLifecycle();
  const initialProps = { projectId: 'first', includeSource: true };
  const hook = renderHook(
    ({ projectId, includeSource }) => {
      const tabs = useWorkbenchViewTabs({
        views: [
          ...(includeSource ? [manifest] : []),
          { ...manifest, key: adjacent },
          { ...manifest, key: board, workbench: { openMode: 'on-demand' } },
        ],
        projectId,
        scope: 'workspace',
        enabled: true,
        ready: true,
        queries: {},
        setQueries: vi.fn(),
        onOpen: vi.fn(),
        onSelect: select,
      });
      const close = useEditorTabClose({
        editors,
        closeView: tabs.closeView,
        activeKey: resource,
        adjacent: () => adjacent,
        select,
        forget: vi.fn(),
        closeWorkbench: vi.fn(),
        onError: vi.fn(),
      });
      return { ...tabs, close };
    },
    { initialProps },
  );
  return { ...hook, select, editors };
}

describe('resource tab return navigation', () => {
  it('returns to the opening view across intervening tabs and forgets it on close', async () => {
    const { result, select } = setup();
    act(() => result.current.selectView(resource, source));
    await act(() => result.current.close(resource));
    expect(select).toHaveBeenLastCalledWith(source);
    act(() => result.current.selectView(resource));
    await act(() => result.current.close(resource));
    expect(select).toHaveBeenLastCalledWith(adjacent);
  });

  it('does not revive a closed or inaccessible source', async () => {
    const { result, select, rerender } = setup();
    act(() => result.current.selectView(resource, source));
    act(() => {
      result.current.closeView(source);
      result.current.selectView(source);
    });
    await act(() => result.current.close(resource));
    expect(select).toHaveBeenLastCalledWith(adjacent);
    act(() => result.current.selectView(resource, source));
    rerender({ projectId: 'first', includeSource: false });
    await act(() => result.current.close(resource));
    expect(select).toHaveBeenLastCalledWith(adjacent);
  });

  it('does not carry navigation to a different project or a singleton tab', () => {
    const { result, rerender } = setup();
    act(() => result.current.selectView(resource, source));
    rerender({ projectId: 'second', includeSource: true });
    act(() => {
      result.current.selectView(resource);
      expect(result.current.closeView(resource)).toBeNull();
      result.current.selectView(adjacent, source);
      expect(result.current.closeView(adjacent)).toBeNull();
    });
  });

  it('keeps the resource open when saving fails', async () => {
    const { result, select, editors } = setup();
    act(() => result.current.selectView(resource, source));
    editors.register(resource, {
      tabKey: resource,
      dirty: true,
      prepare: async () => false,
    });
    await act(() => result.current.close(resource));
    expect(select).toHaveBeenLastCalledWith(resource);
    expect(result.current.scopedViews.some((v) => v.key === resource)).toBe(true);
    editors.register(resource, null);
    await act(() => result.current.close(resource));
    expect(select).toHaveBeenLastCalledWith(source);
  });
});
