import { parseResourceCardContent } from '@xpert-ai/chatkit-types';
import { applyResourceCard } from '../../../lib/stream-resource-card';
import type { ChatKitMessageContentPart, ChatKitAIMessage, StateType } from '../types';

function matches(part: ChatKitMessageContentPart, widgetId: string) {
  return (
    part.type === 'component' &&
    part.id === widgetId &&
    typeof part.data === 'object' &&
    part.data !== null &&
    'type' in part.data &&
    part.data.type === 'Widget'
  );
}

export function widgetPart(message: ChatKitAIMessage, widgetId: string) {
  return Array.isArray(message.content)
    ? message.content.find((part) => matches(part, widgetId))
    : undefined;
}

// The read may be older than streamed text or another Widget's action.
export function reconcileWidget(
  state: StateType,
  messageId: string,
  widgetId: string,
  part: ChatKitMessageContentPart,
  fresh?: ChatKitAIMessage,
): StateType {
  if (!matches(part, widgetId)) return state;
  const index = state.messages.findIndex((message) => message.id === messageId);
  const current = state.messages[index];
  if (!current || !Array.isArray(current.content)) return state;
  const position = current.content.findIndex((item) => matches(item, widgetId));
  if (position < 0) return state;
  const content = current.content.slice();
  content[position] = part;
  const messages = state.messages.slice();
  messages[index] = { ...current, content };
  if (fresh?.id === messageId && Array.isArray(fresh.content)) {
    for (const item of fresh.content) {
      const card = parseResourceCardContent(item);
      if (!card || card.data.resource.id !== widgetId) continue;
      if (!content.some((old) => parseResourceCardContent(old)?.id === card.id))
        continue;
      return {
        ...state,
        messages: applyResourceCard(messages, { ...card, messageId }),
      };
    }
  }
  return { ...state, messages };
}
