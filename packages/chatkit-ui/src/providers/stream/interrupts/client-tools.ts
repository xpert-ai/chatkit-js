import { resolveAppClientTool } from '../../../components/thread/messages/mcp-app/bridge/app-tools';
import type { ToolCall } from '@langchain/core/messages/tool';
import {
  REQUEST_USER_INPUT_TOOL_NAME,
  isRequestUserInputForm,
  isRequestUserInputQuestions,
  isClientToolRequest,
  isLangGraphInterruptPayload,
  type ClientToolMessageInput,
  type ClientToolRequest,
  type LangGraphInterruptPayload,
} from '@xpert-ai/chatkit-types';
import type React from 'react';
import { createMessageId } from '../../../lib/utils';
import type { ParentMessenger } from '../../ParentMessenger';
import { findLatestAssistantMessageIndex } from '../messages/reducer';
import type {
  ChatKitAIMessage,
  PendingRequestUserInput,
  StateType,
} from '../types';

export function normalizeClientToolRequest(
  value: unknown,
): ClientToolRequest | null {
  return isClientToolRequest(value) ? value : null;
}

export function normalizeRequestUserInputParams(
  value: unknown,
): PendingRequestUserInput['params'] | null {
  return isRequestUserInputForm(value) || isRequestUserInputQuestions(value)
    ? value
    : null;
}

export function normalizeRequestUserInputToolCall(
  call: ToolCall,
): PendingRequestUserInput['params'] | null {
  if (call.name !== REQUEST_USER_INPUT_TOOL_NAME) {
    return null;
  }

  return normalizeRequestUserInputParams(call.args);
}

export function collectClientToolRequests(
  payload: unknown,
): ClientToolRequest[] {
  if (!isLangGraphInterruptPayload(payload)) return [];

  const requests: ClientToolRequest[] = [];
  const interruptPayload: LangGraphInterruptPayload = payload;
  for (const task of interruptPayload.tasks) {
    for (const interrupt of task.interrupts) {
      const request = normalizeClientToolRequest(interrupt.value);
      if (request) requests.push(request);
    }
  }

  return requests;
}

export function getToolCallIdentity(call: ToolCall): string {
  return typeof call.id === 'string' && call.id.trim()
    ? call.id
    : `${call.name}:${JSON.stringify(call.args ?? {})}`;
}

export function mergeClientToolCalls(
  existing: unknown,
  incoming: ToolCall[],
): ToolCall[] {
  const calls = Array.isArray(existing) ? ([...existing] as ToolCall[]) : [];
  const seen = new Set(calls.map(getToolCallIdentity));

  for (const call of incoming) {
    const key = getToolCallIdentity(call);
    if (seen.has(key)) continue;
    seen.add(key);
    calls.push(call);
  }

  return calls;
}

export function collectClientToolCalls(payload: unknown): ToolCall[] {
  return collectClientToolRequests(payload).flatMap(
    (request) => request.clientToolCalls ?? [],
  );
}

export function rememberClientToolCalls(
  setValues: React.Dispatch<React.SetStateAction<StateType>>,
  calls: ToolCall[],
) {
  if (calls.length === 0) return;

  setValues((prev) => {
    const messages = prev.messages ?? [];
    const lastAssistantIndex = findLatestAssistantMessageIndex(messages);

    if (lastAssistantIndex < 0) {
      return {
        ...prev,
        messages: [
          ...messages,
          {
            id: createMessageId(),
            type: 'ai',
            content: '',
            clientToolCalls: calls,
          } as ChatKitAIMessage,
        ],
      };
    }

    const nextMessages = [...messages];
    const lastAssistantMessage = nextMessages[lastAssistantIndex] as
      | (ChatKitAIMessage & { clientToolCalls?: ToolCall[] })
      | undefined;

    if (!lastAssistantMessage) return prev;

    nextMessages[lastAssistantIndex] = {
      ...lastAssistantMessage,
      clientToolCalls: mergeClientToolCalls(
        lastAssistantMessage.clientToolCalls,
        calls,
      ),
    } as ChatKitAIMessage;

    return { ...prev, messages: nextMessages };
  });
}

export function normalizeToolMessagesResponse(
  response: unknown,
): ClientToolMessageInput | null {
  if (!response) return null;
  if (typeof response === 'object' && response !== null) {
    const raw = response as ClientToolMessageInput;
    return {
      tool_call_id: raw.tool_call_id,
      name: raw.name,
      content: raw.content,
      status: raw.status,
      artifact: raw.artifact,
    };
  }
  return null;
}

export async function resolveClientToolCallResponse(
  call: ToolCall,
  {
    isParentAvailable,
    sendCommand,
    waitForRequestUserInput,
    appToolScope,
  }: {
    appToolScope?: {
      client: object | null | undefined;
      threadId: string | null | undefined;
    };
    isParentAvailable: boolean;
    sendCommand: ParentMessenger['sendCommand'];
    waitForRequestUserInput: (
      call: ToolCall,
      params: PendingRequestUserInput['params'],
    ) => Promise<ClientToolMessageInput>;
  },
): Promise<unknown | null> {
  if (call.name === REQUEST_USER_INPUT_TOOL_NAME) {
    const params = normalizeRequestUserInputParams(call.args);
    return params ? waitForRequestUserInput(call, params) : null;
  }

  const appResponse = await resolveAppClientTool(
    appToolScope?.client,
    appToolScope?.threadId,
    call,
  );
  if (appResponse) return appResponse;

  if (!isParentAvailable) {
    return null;
  }

  return sendCommand('onClientToolCall', {
    name: call.name,
    params: call.args,
    id: call.id,
  });
}
