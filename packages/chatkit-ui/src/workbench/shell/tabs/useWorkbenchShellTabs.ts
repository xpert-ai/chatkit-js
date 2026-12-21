import { BACKGROUND_TASKS_VIEW_KEY } from '../../agent-runs/background-task';
import * as React from 'react';
import { createMessageId } from '../../../lib/utils';
import { EXTERNAL_ASSISTANTS_VIEW_KEY } from '../../external-assistant/external-assistant-runs';
import { contentViewKey } from '../../content/tab-identity';
import type { useNativeWorkbench } from '../../native/useNativeWorkbench';
import {
  NEW_TAB_PREFIX,
  type useWorkbenchPages,
} from '../../useWorkbenchPages';
import { useWorkbenchTabOrder } from '../../useWorkbenchTabOrder';
import type { useWorkbenchViews } from '../../useWorkbenchViews';
import type { useWorkbenchViewTabs } from '../../useWorkbenchViewTabs';
import { MAIN_CHAT_VIEW_KEY } from '../../WorkbenchPanel';
import { sideChatViewKey } from '../../side-chat/types';
import type { useWorkbenchSideChat } from '../side-chat/useWorkbenchSideChat';

type WorkbenchShellTabsOptions = {
  native: ReturnType<typeof useNativeWorkbench>;
  backgroundOpen?: boolean;
  externalViewOpen: boolean;
  sideChats: ReturnType<typeof useWorkbenchSideChat>;
  previews: ReturnType<typeof useWorkbenchPages>['previews'];
  storePreview: ReturnType<typeof useWorkbenchPages>['openPreview'];
  scopedViews: ReturnType<typeof useWorkbenchViewTabs>['scopedViews'];
  newTabs: ReturnType<typeof useWorkbenchPages>['newTabs'];
  startPageScope: string;
  mainChatInWorkbench: boolean;
  activeViewKey: string | null;
  setActiveViewKey: React.Dispatch<React.SetStateAction<string | null>>;
  loading: ReturnType<typeof useWorkbenchViews>['loading'];
  views: ReturnType<typeof useWorkbenchViews>['views'];
  closeNewTab: ReturnType<typeof useWorkbenchPages>['closeNewTab'];
  addNewTab: ReturnType<typeof useWorkbenchPages>['addNewTab'];
  setOpen: (open: boolean) => void;
  fallbackReady: boolean;
};

export function useWorkbenchShellTabs({
  native,
  backgroundOpen,
  externalViewOpen,
  sideChats,
  previews,
  storePreview,
  scopedViews,
  newTabs,
  startPageScope,
  mainChatInWorkbench,
  activeViewKey,
  setActiveViewKey,
  loading,
  views,
  closeNewTab,
  addNewTab,
  setOpen,
  fallbackReady,
}: WorkbenchShellTabsOptions) {
  const availableTabKeys = React.useMemo(
    () => [
      ...native.tabs.map((tab) => tab.key),
      ...(backgroundOpen ? [BACKGROUND_TASKS_VIEW_KEY] : []),
      ...(externalViewOpen ? [EXTERNAL_ASSISTANTS_VIEW_KEY] : []),
      ...sideChats.sessions
        .filter((session) => session.opened)
        .map((session) => sideChatViewKey(session.threadId)),
      ...previews.map((preview) => preview.key),
      ...scopedViews.map((view) => view.key),
      ...newTabs,
    ],
    [
      native.tabs,
      backgroundOpen,
      externalViewOpen,
      sideChats.sessions,
      previews,
      scopedViews,
      newTabs,
    ],
  );

  const {
    keys: viewTabKeys,
    replace: replaceTab,
    insertBefore: insertTabBefore,
  } = useWorkbenchTabOrder(startPageScope, availableTabKeys);

  const tabKeys = React.useMemo(
    () =>
      mainChatInWorkbench ? [MAIN_CHAT_VIEW_KEY, ...viewTabKeys] : viewTabKeys,
    [mainChatInWorkbench, viewTabKeys],
  );

  const createNewTab = React.useCallback(() => {
    const key = `${NEW_TAB_PREFIX}${createMessageId()}`;
    addNewTab(key);
    setActiveViewKey(key);
    setOpen(true);
  }, [addNewTab, setActiveViewKey, setOpen]);

  const openPreview = React.useCallback(
    (preview: Parameters<typeof storePreview>[0]) => {
      storePreview(preview);
      setActiveViewKey(preview.key);
      setOpen(true);
    },
    [storePreview, setActiveViewKey, setOpen],
  );

  // Wait for scope restoration and manifests before choosing the empty-panel fallback.
  React.useEffect(() => {
    if (fallbackReady && tabKeys.length === 0) createNewTab();
  }, [fallbackReady, tabKeys.length, createNewTab]);

  const previousView = React.useRef<{ scope: string; key: string | null }>({
    scope: startPageScope,
    key: null,
  });

  React.useLayoutEffect(() => {
    if (activeViewKey !== MAIN_CHAT_VIEW_KEY) {
      previousView.current = { scope: startPageScope, key: activeViewKey };
    }
    if (!mainChatInWorkbench && activeViewKey === MAIN_CHAT_VIEW_KEY) {
      const previous = previousView.current;
      setActiveViewKey(
        previous.scope === startPageScope &&
          previous.key &&
          viewTabKeys.includes(previous.key)
          ? previous.key
          : (viewTabKeys[0] ?? null),
      );
    } else if (mainChatInWorkbench && !tabKeys.includes(activeViewKey ?? '')) {
      // Available on-demand manifests are not open tabs. Preserve a pending
      // restored selection, but fall back to Chat once an empty workspace is ready.
      const pendingView = Boolean(
        activeViewKey &&
        views.some((view) => view.key === contentViewKey(activeViewKey)),
      );
      const next =
        viewTabKeys[0] ??
        (fallbackReady && !loading && !pendingView ? MAIN_CHAT_VIEW_KEY : null);
      if (next) setActiveViewKey(next);
    }
  }, [
    mainChatInWorkbench,
    activeViewKey,
    startPageScope,
    viewTabKeys,
    tabKeys,
    loading,
    views,
    fallbackReady,
  ]);

  const replaceNewTab = (from: string | undefined, to: string) => {
    if (!from) return;
    replaceTab(from, to);
    closeNewTab(from);
  };

  const adjacentTab = React.useCallback(
    (key: string) => {
      const index = tabKeys.indexOf(key);
      return tabKeys[index - 1] ?? tabKeys[index + 1] ?? null;
    },
    [tabKeys],
  );
  const closeSideChatTab = React.useCallback(
    (id: string) => {
      const key = sideChatViewKey(id);
      sideChats.closeSideChat(id);
      setActiveViewKey((active) =>
        active === key ? adjacentTab(key) : active,
      );
    },
    [adjacentTab, sideChats.closeSideChat, setActiveViewKey],
  );
  const sideChatActions = {
    ...sideChats,
    closeSideChat: closeSideChatTab,
    archiveSideChat: async (id: string, archived = true) => {
      await sideChats.archiveSideChat(id, archived);
      if (archived) closeSideChatTab(id);
    },
    deleteSideChat: async (id: string) => {
      await sideChats.deleteSideChat(id);
      closeSideChatTab(id);
    },
  };
  return {
    sideChatActions,
    tabKeys,
    adjacentTab,
    replaceNewTab,
    insertTabBefore,
    createNewTab,
    openPreview,
    closeSideChatTab,
  };
}
