import type { ToolCall } from '@langchain/core/messages/tool';

export const WIDGET_INTERACTION = 'widget_interaction';

export function parseWidgetInteraction(call: ToolCall) {
  if (call.name !== WIDGET_INTERACTION || !call.id) return null;
  const { widgetId, messageId } = call.args ?? {};
  if (
    typeof widgetId !== 'string' ||
    !widgetId ||
    typeof messageId !== 'string' ||
    !messageId
  )
    return null;
  return { widgetId, messageId, toolCallId: call.id };
}

export type InlineWait = NonNullable<ReturnType<typeof parseWidgetInteraction>> & {
  threadId: string;
  executionId: string;
};

export function widgetWake(
  wait: InlineWait | null,
  threadId: string | null | undefined,
  messageId: string,
  widgetId: string,
) {
  if (
    !wait ||
    !threadId ||
    threadId !== wait.threadId ||
    wait.messageId !== messageId ||
    wait.widgetId !== widgetId
  )
    return null;
  return {
    input: {},
    executionId: wait.executionId,
    command: {
      resume: {
        toolMessages: [
          {
            tool_call_id: wait.toolCallId,
            name: WIDGET_INTERACTION,
            content: JSON.stringify({ widgetId }),
          },
        ],
      },
    },
  };
}
