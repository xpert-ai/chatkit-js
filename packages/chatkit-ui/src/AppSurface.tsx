import { useEffect, type ComponentProps } from 'react';
import { A2UIProvider } from '@xpert-ai/a2ui-react';
import { Chat } from './components/chat';
import { ProjectCreationChat } from './components/chat/ProjectCreationChat';
import { GroupConversationProvider } from './components/group/GroupConversationProvider';
import { useParentMessenger } from './hooks/useParentMessenger';
import { AssistantInfoProvider } from './providers/AssistantInfo';
import { WorkbenchShell } from './workbench/WorkbenchShell';
import type { WorkbenchShellProps } from './workbench/shell/types';

/** Keep the full editor, transcript and workbench graph off the session bootstrap path. */
export default function AppSurface({
  chatKey,
  chatProps,
  shellProps,
  workbenchEnabled,
}: {
  chatKey: string;
  chatProps: ComponentProps<typeof ProjectCreationChat>;
  shellProps: Omit<WorkbenchShellProps, 'children'>;
  workbenchEnabled: boolean;
}) {
  const { isParentAvailable, sendCommand, markSurfaceReady } =
    useParentMessenger();
  // Child effects have installed the stream, composer and workbench handlers.
  useEffect(() => markSurfaceReady?.(), [markSurfaceReady]);
  const { options, clientSecret, refreshClientSecret } = chatProps;
  const group = options?.group;
  const ChatComponent = group ? Chat : ProjectCreationChat;
  const chat = <ChatComponent key={chatKey} {...chatProps} />;
  return (
    <A2UIProvider
      onAction={(action) => {
        if (isParentAvailable)
          sendCommand('onWidgetAction', {
            action: action.actionId,
            widgetItem: action.context,
          });
      }}
    >
      {group ? (
        <GroupConversationProvider
          key={group.id}
          workbench
          options={options}
          clientSecret={clientSecret}
          refreshClientSecret={refreshClientSecret}
        >
          <WorkbenchShell {...shellProps}>{chat}</WorkbenchShell>
        </GroupConversationProvider>
      ) : (
        <AssistantInfoProvider
          initialViewThread={
            options?.workbench?.enabled &&
            options.workbench.navigation?.view?.viewKey
              ? options.initialThread
              : undefined
          }
        >
          {workbenchEnabled ? (
            <WorkbenchShell {...shellProps}>{chat}</WorkbenchShell>
          ) : (
            chat
          )}
        </AssistantInfoProvider>
      )}
    </A2UIProvider>
  );
}
