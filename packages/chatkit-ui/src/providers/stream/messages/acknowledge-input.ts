import type { ChatKitAIMessage } from '../types';

export type InputMessageAcknowledgement = {
  id: string;
  clientMessageId: string;
  createdAt?: string;
  updatedAt?: string;
};

/** Collapse only the server-confirmed identity pair, preserving local composer metadata. */
export function acknowledgeInputMessage(
  messages: ChatKitAIMessage[],
  acknowledgement: InputMessageAcknowledgement,
): ChatKitAIMessage[] {
  const { id, clientMessageId, createdAt, updatedAt } = acknowledgement;
  const local = messages.find(
    (message) => message.type === 'human' && message.id === clientMessageId,
  );
  const persisted = messages.find(
    (message) => message.type === 'human' && message.id === id,
  );
  const target = local ?? persisted;
  if (!target) return messages;
  const merged = {
    ...persisted,
    ...target,
    id,
    ...(createdAt ? { createdAt } : {}),
    ...(updatedAt ? { updatedAt } : {}),
  };
  return messages.flatMap((message) => {
    if (message === target) return [merged];
    if (
      message.type === 'human' &&
      (message.id === clientMessageId || message.id === id)
    )
      return [];
    return [message];
  });
}
