import { BACKGROUND_TASKS_VIEW_KEY } from '../../agent-runs/background-task';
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
  backgroundOpen?: boolean;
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
  sideChatsReady: boolean;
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
  splitReady,
  open,
  activeViewKey,
  setActiveViewKey,
  sideChatsReady,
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

  const valid = !!activeViewKey && viewTabKeys.includes(activeViewKey);
  // An unopened on-demand manifest is not a pending resource tab.
  const source = activeViewKey && !valid ? contentViewKey(activeViewKey) : null;
  const pendingResource =
    source &&
    source !== activeViewKey &&
    views.some((view) => view.key === source);
  // Show Chat immediately, but leave the selection unset while an authorized
  // saved side chat can still claim it. Only committed tabs affect history.
  const panelViewKey =
    mainChatInWorkbench && fallbackReady && !valid && !pendingResource
      ? MAIN_CHAT_VIEW_KEY
      : activeViewKey;
  const previousView = React.useRef<{ scope: string; key: string } | null>(
    null,
  );
  const showingChat =
    mainChatInWorkbench && panelViewKey === MAIN_CHAT_VIEW_KEY;
  const wasShowingChat = React.useRef(false);

  React.useLayoutEffect(() => {
    const leftChat = wasShowingChat.current && !mainChatInWorkbench;
    wasShowingChat.current = showingChat;
    if (showingChat) {
      if (activeViewKey !== MAIN_CHAT_VIEW_KEY) {
        // A revoked tab must not become the restore target if it reappears.
        previousView.current = null;
        if (sideChatsReady) setActiveViewKey(MAIN_CHAT_VIEW_KEY);
        else if (activeViewKey) setActiveViewKey(null);
      }
      return;
    }
    if (activeViewKey === MAIN_CHAT_VIEW_KEY || (leftChat && !activeViewKey)) {
      // Restore only a tab the user actually left. Discovery order is not
      // navigation intent, and a closed panel must stay closed.
      const previous = previousView.current;
      if (
        previous?.scope === startPageScope &&
        viewTabKeys.includes(previous.key)
      ) {
        setActiveViewKey(previous.key);
      } else if (open) {
        // Reserve the start page even if the first auto tab has yet to arrive.
        createNewTab();
      } else {
        setActiveViewKey(null);
      }
      return;
    }
    previousView.current = valid
      ? { scope: startPageScope, key: activeViewKey }
      : null;
    if (fallbackReady && sideChatsReady && tabKeys.length === 0) createNewTab();
  }, [
    mainChatInWorkbench,
    activeViewKey,
    showingChat,
    valid,
    startPageScope,
    viewTabKeys,
    tabKeys.length,
    open,
    createNewTab,
    setActiveViewKey,
    sideChatsReady,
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
    panelViewKey,
    adjacentTab,
    replaceNewTab,
    insertTabBefore,
    createNewTab,
    openPreview,
    closeSideChatTab,
  };
}
