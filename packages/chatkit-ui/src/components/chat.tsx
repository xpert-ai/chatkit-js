import { getPetAssetsBaseUrl } from '@xpert-ai/chatkit-types';
import { PetAssetsContext } from './pet/PetAssets';
import { ChatView } from './chat/ChatView';
import { SendTransitionProvider } from './chat/messages/SendTransition';
import type { ReactNode } from 'react';
import { usePublicProjectConversation } from './chat/usePublicProjectConversation';
import {
  useWorkbenchRuntime,
  type ReadOnlyWorkbenchRuntime,
} from '../workbench/WorkbenchRuntime';
import { useAssistantConversation } from './chat/useAssistantConversation';
import { useGroupConversation } from './group/useGroupConversation';
import {
  GroupConversationProvider,
  useGroupConversationState,
} from './group/GroupConversationProvider';
import type { ChatViewModel } from './chat/ChatViewModel';
import type { ChatProps } from './chat/types';
export type { ChatProps, ChatReferenceRequest } from './chat/types';

type RuntimeProps = ChatProps & {
  children: (view: ChatViewModel) => ReactNode;
};
function AssistantRuntime({ children, ...props }: RuntimeProps) {
  return children(useAssistantConversation(props));
}
function GroupRuntime({ children, ...props }: RuntimeProps) {
  const shared = useGroupConversationState();
  return shared ? (
    <GroupChatRuntime {...props}>{children}</GroupChatRuntime>
  ) : (
    <GroupConversationProvider {...props}>
      <GroupChatRuntime {...props}>{children}</GroupChatRuntime>
    </GroupConversationProvider>
  );
}
function GroupChatRuntime({ children, ...props }: RuntimeProps) {
  return children(useGroupConversation(props));
}

function ReadOnlyRuntime({ runtime }: { runtime: ReadOnlyWorkbenchRuntime }) {
  const view = usePublicProjectConversation(
    runtime.client.projects,
    runtime.projectId,
  );
  return <ChatView view={view} />;
}

/** Each runtime supplies the same chat view without opening a private stream for groups or visitors. */
export function Chat(props: ChatProps) {
  const runtime = useWorkbenchRuntime();
  if (runtime?.readOnly) return <ReadOnlyRuntime runtime={runtime} />;
  const Runtime = props.options?.group ? GroupRuntime : AssistantRuntime;
  return (
    <PetAssetsContext.Provider value={getPetAssetsBaseUrl(props.options?.pet)}>
      <SendTransitionProvider key={props.options?.group?.id ?? 'assistant'}>
        <Runtime key={props.options?.group?.id ?? 'assistant'} {...props}>
          {(view) => <ChatView view={view} surface={props.surface} />}
        </Runtime>
      </SendTransitionProvider>
    </PetAssetsContext.Provider>
  );
}
