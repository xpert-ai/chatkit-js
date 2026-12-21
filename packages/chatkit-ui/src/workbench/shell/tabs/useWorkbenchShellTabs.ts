import * as React from 'react';
import { createMessageId } from '../../../lib/utils';
import { EXTERNAL_ASSISTANTS_VIEW_KEY } from '../../external-assistant/external-assistant-runs';
import { isNativeView } from '../native-view';
import { contentViewKey } from '../../content/tab-identity';
import type { useNativeWorkbench } from '../../native/useNativeWorkbench';
import {
  isWorkbenchNewTab,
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
  externalViewOpen: boolean;
  sideChats: ReturnType<typeof useWorkbenchSideChat>;
  previews: ReturnType<typeof useWorkbenchPages>['previews'];
  storePreview: ReturnType<typeof useWorkbenchPages>['openPreview'];
  scopedViews: ReturnType<typeof useWorkbenchViewTabs>['scopedViews'];
  newTabs: ReturnType<typeof useWorkbenchPages>['newTabs'];
  startPageScope: string;
  mainChatInWorkbench: boolean;
  splitReady: boolean;
  open: boolean;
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
  externalViewOpen,
  sideChats,
  previews,
  storePreview,
  scopedViews,
  newTabs,
  startPageScope,
  mainChatInWorkbench,
  splitReady,
  open,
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

  // Only a visible split panel needs a default remote tab.
  React.useEffect(() => {
    if (!splitReady || !views.length) return;
    setActiveViewKey((current) =>
      isNativeView(current) ||
      isWorkbenchNewTab(current) ||
      current?.startsWith('chatkit.preview.') ||
      (current && scopedViews.some((view) => view.key === current))
        ? current
        : (scopedViews[0]?.key ?? null),
    );
  }, [splitReady, views, scopedViews, setActiveViewKey]);

  const previousView = React.useRef<{ scope: string; key: string | null }>({
    scope: startPageScope,
    key: null,
  });

  React.useLayoutEffect(() => {
    if (activeViewKey === MAIN_CHAT_VIEW_KEY) {
      if (mainChatInWorkbench) return;
      // Restore only a tab the user actually left. Discovery order is not
      // navigation intent, and a closed panel must stay closed.
      const previous = previousView.current;
      if (
        previous.scope === startPageScope &&
        previous.key &&
        viewTabKeys.includes(previous.key)
      ) {
        setActiveViewKey(previous.key);
      } else if (open && viewTabKeys.length) {
        createNewTab();
      } else {
        setActiveViewKey(null);
      }
      return;
    }
    const valid = activeViewKey && viewTabKeys.includes(activeViewKey);
    previousView.current = {
      scope: startPageScope,
      key: valid ? activeViewKey : null,
    };
    if (!mainChatInWorkbench || valid || !fallbackReady || loading) return;
    // Allow a restored resource to finish opening before choosing Chat.
    const pendingView =
      activeViewKey &&
      views.some((view) => view.key === contentViewKey(activeViewKey));
    if (!pendingView) setActiveViewKey(MAIN_CHAT_VIEW_KEY);
  }, [
    mainChatInWorkbench,
    activeViewKey,
    startPageScope,
    viewTabKeys,
    open,
    createNewTab,
    setActiveViewKey,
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
