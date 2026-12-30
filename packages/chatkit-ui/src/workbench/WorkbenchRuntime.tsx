import { createContext, useContext } from 'react';
import type { StreamContextType } from '../providers/stream/types';
import type { parseChatMessagePayload } from './message-command-payload';

/** Workbench consumes conversation capabilities, independently of its transport. */
export type WorkbenchRuntime = Pick<
  StreamContextType,
  | 'client'
  | 'apiUrl'
  | 'assistantId'
  | 'projectId'
  | 'organizationId'
  | 'threadId'
  | 'conversationId'
  | 'conversation'
  | 'messages'
  | 'runtimeScopeReady'
  | 'viewDiscoveryReady'
  | 'historyLoad'
  | 'historyMessagePagination'
  | 'loadMoreConversationMessages'
  | 'agentActivity'
  | 'reconcileAgentRun'
  | 'isLoading'
> & {
  readOnly?: false;
  apiKey?: string;
  authenticated?: boolean;
  submit?: StreamContextType['submit'];
  reset?: StreamContextType['reset'];
  refreshClientSecret?: StreamContextType['refreshClientSecret'];
  group?: {
    id: string;
    sendMessage: (
      message: ReturnType<typeof parseChatMessagePayload>,
    ) => Promise<undefined | false>;
  };
};

// Public sessions have no live conversation, submission or private history transport.
export type ReadOnlyWorkbenchRuntime = {
  readOnly: true;
  apiUrl: string;
  assistantId: string;
  organizationId: string;
  projectId: string;
  runtimeScopeReady: true;
  client: Pick<WorkbenchRuntime['client'], 'viewHosts' | 'projects'>;
};
export const WorkbenchRuntimeContext = createContext<
  WorkbenchRuntime | ReadOnlyWorkbenchRuntime | null
>(null);
export const useWorkbenchRuntime = () => useContext(WorkbenchRuntimeContext);
