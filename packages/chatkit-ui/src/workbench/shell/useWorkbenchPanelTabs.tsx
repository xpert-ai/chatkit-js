import * as React from 'react';
import { MessageSquare } from '@xpert-ai/chatkit-primitives/components/ui/icons';
import type {
  XpertExtensionViewManifest,
  XpertViewQuery,
} from '@xpert-ai/xpert-sdk';
import { useChatkitTranslation } from '../../i18n/useChatkitTranslation';
import { useWorkbenchChat } from '../floating-chat/context';
import { RemoteViewTab } from '../remote-view/RemoteViewTab';
import { WorkbenchTab } from '../WorkbenchTab';

export const MAIN_CHAT_VIEW_KEY = 'chatkit.native.main-chat';

/** The host, tab and ARIA panel must follow the same selection in both modes. */
export function useWorkbenchPanelTabs({
  mainChatHost,
  activeViewKey,
  views,
  locale,
  onSelect,
  viewQueries = {},
  onCloseView,
  onCloseActive,
}: {
  mainChatHost?: React.Ref<HTMLDivElement>;
  activeViewKey: string | null;
  views: XpertExtensionViewManifest[];
  locale: string;
  onSelect: (key: string) => void;
  viewQueries?: Record<string, XpertViewQuery>;
  onCloseView?: (key: string) => Promise<boolean>;
  onCloseActive?: () => void;
}) {
  const { t } = useChatkitTranslation();
  const mainChat = useWorkbenchChat();
  const mainChatTabId = React.useId();
  const chatTab = mainChatHost && (
    <WorkbenchTab
      key={MAIN_CHAT_VIEW_KEY}
      label={mainChat?.metadata?.title?.trim() || t('workbench.mainChat')}
      icon={<MessageSquare size={16} />}
      selected={activeViewKey === MAIN_CHAT_VIEW_KEY}
      id={mainChatTabId}
      panelId={`${mainChatTabId}-panel`}
      onSelect={() => onSelect(MAIN_CHAT_VIEW_KEY)}
    />
  );
  const viewTabs = views.map((view) => {
    const selected = view.key === activeViewKey;
    return (
      <RemoteViewTab
        key={view.key}
        view={view}
        resourceId={viewQueries[view.key]?.selectionId}
        resourceTitle={
          typeof viewQueries[view.key]?.parameters?.contentTitle === 'string'
            ? String(viewQueries[view.key]?.parameters?.contentTitle)
            : undefined
        }
        locale={locale}
        selected={selected}
        onSelect={() => onSelect(view.key)}
        onClose={
          onCloseView
            ? () => {
                void onCloseView(view.key);
              }
            : selected
              ? onCloseActive
              : undefined
        }
      />
    );
  });
  const chatPanel = mainChatHost && (
    <div
      id={`${mainChatTabId}-panel`}
      role="tabpanel"
      aria-labelledby={mainChatTabId}
      hidden={activeViewKey !== MAIN_CHAT_VIEW_KEY}
      className="h-full min-h-0"
    >
      <div
        ref={activeViewKey === MAIN_CHAT_VIEW_KEY ? mainChatHost : undefined}
        className="contents"
      />
    </div>
  );
  return { chatTab, viewTabs, chatPanel };
}
