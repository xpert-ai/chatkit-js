import { useContext } from 'react';
import { ParentMessengerContext } from '../providers/ParentMessenger';
import { StreamContext } from '../providers/stream/context';
import type { ExecuteResourceAction, MessageScope } from './gateway';

export type PersonalCardBinding = {
  scope: MessageScope;
  execute: ExecuteResourceAction;
  append?: (text: string) => Promise<void>;
};

/** Bind the persisted conversation to its own SDK and draft, independently of view navigation. */
export function usePersonalCardBinding(): PersonalCardBinding | undefined {
  const stream = useContext(StreamContext);
  const editor = useContext(ParentMessengerContext);
  if (!stream?.conversationId || !stream.runtimeScopeReady) return undefined;
  return {
    scope: {
      conversationId: stream.conversationId,
      assistantId: stream.assistantId,
    },
    execute: (request, options) =>
      stream.client.resourceCards.execute(request, options),
    append: editor
      ? (text) =>
          editor.updateComposer({ text: '「' + text + '」 ', appendText: true })
      : undefined,
  };
}
