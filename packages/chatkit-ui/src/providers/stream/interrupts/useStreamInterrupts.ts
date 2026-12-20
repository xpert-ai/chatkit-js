import type {
  ClientToolMessageInput,
  ClientToolResponse,
  HITLResponse,
} from '@xpert-ai/chatkit-types';
import {
  parseWidgetInteraction,
  WIDGET_INTERACTION,
} from './inline-widget';
import { useCallback, useRef } from 'react';
import { useInlineWidget } from './useInlineWidget';
import { createConversationThreadSearchWhere } from '../../../lib/conversation-runtime-capabilities';
import { buildHITLResumeRunInput, useHITLInterrupts } from '../../../lib/hitl';
import type { useStreamHost } from '../host/useStreamHost';
import { getLatestAssistantMessageTarget } from '../messages/reducer';
import type { useStreamMessages } from '../messages/useStreamMessages';
import type { useStreamRunState } from '../runs/useStreamRunState';
import type { useStreamScope } from '../scope/useStreamScope';
import { isAbortError } from '../transport/errors';
import {
  collectClientToolRequests,
  normalizeToolMessagesResponse,
  resolveClientToolCallResponse,
  normalizeRequestUserInputToolCall,
  getToolCallIdentity,
} from './client-tools';
import type { useStreamUserInput } from './useStreamUserInput';

type StreamInterruptsOptions = Pick<
  ReturnType<typeof useStreamScope>,
  | 'conversationIdRef'
  | 'activeThreadIdRef'
  | 'clientRef'
  | 'updateConversationId'
> &
  Pick<ReturnType<typeof useStreamMessages>, 'valuesRef'> &
  Pick<
    ReturnType<typeof useStreamRunState>,
    | 'lastExecutionIdRef'
    | 'submitRef'
    | 'lastStreamOptionsRef'
    | 'rememberActiveRunId'
    | 'setError'
  > &
  Pick<ReturnType<typeof useStreamHost>, 'isParentAvailable' | 'sendCommand'> &
  Pick<
    ReturnType<typeof useStreamUserInput>,
    'waitForRequestUserInput' | 'hasPendingUserInput'
  > & {
    assistantId: string;
    resumeContext?: Record<string, unknown>;
  };

export function useStreamInterrupts({
  conversationIdRef,
  activeThreadIdRef,
  clientRef,
  assistantId,
  resumeContext,
  updateConversationId,
  valuesRef,
  lastExecutionIdRef,
  submitRef,
  lastStreamOptionsRef,
  rememberActiveRunId,
  setError,
  isParentAvailable,
  sendCommand,
  waitForRequestUserInput,
  hasPendingUserInput,
}: StreamInterruptsOptions) {
  const restoredInputRef = useRef<string | null>(null);
  const getResumeOptions = useCallback(() => {
    const retained = lastStreamOptionsRef.current;
    // A reload discards in-memory submission options while the host still supplies its request context.
    return retained.context || !resumeContext ? retained : { ...retained, context: resumeContext };
  }, [lastStreamOptionsRef, resumeContext]);
  const submitHITLResponse = useCallback(
    async (response: HITLResponse, executionId?: string) => {
      let conversationId = conversationIdRef.current?.trim() || null;
      if (!conversationId) {
        const activeThreadId = activeThreadIdRef.current?.trim() || null;
        if (activeThreadId) {
          const activeClient = clientRef.current;
          if (!activeClient) {
            throw new Error('Missing Xpert client for HITL resume');
          }
          const conversationResult = await activeClient.conversations.search({
            where: createConversationThreadSearchWhere(activeThreadId, {
              xpertId: assistantId,
            }),
            limit: 1,
          });
          conversationId = conversationResult.items?.[0]?.id?.trim() ?? null;
          updateConversationId(conversationId);
        }
      }
      if (!conversationId) {
        throw new Error('Missing conversation context for HITL resume');
      }

      const latestTarget = getLatestAssistantMessageTarget(
        valuesRef.current.messages ?? [],
      );
      const resumeInput = buildHITLResumeRunInput({
        response,
        conversationId,
        executionId:
          executionId ??
          latestTarget.executionId ??
          lastExecutionIdRef.current ??
          undefined,
        aiMessageId: latestTarget.aiMessageId,
      });

      return (
        submitRef.current?.(resumeInput, getResumeOptions()) ??
        Promise.resolve()
      );
    },
    [
      activeThreadIdRef,
      assistantId,
      clientRef,
      conversationIdRef,
      getResumeOptions,
      lastExecutionIdRef,
      submitRef,
      updateConversationId,
      valuesRef,
    ],
  );

  const rememberHITLExecutionId = useCallback(
    (executionId: string) => {
      rememberActiveRunId(executionId);
    },
    [rememberActiveRunId],
  );

  const {
    pendingHITLRequest,
    clearPendingHITLRequest,
    submitHITLDecision,
    hydratePendingHITLRequestFromOperation: hydrateHITL,
    handleHITLInterrupt,
  } = useHITLInterrupts({
    submitResponse: submitHITLResponse,
    setError,
    onExecutionId: rememberHITLExecutionId,
  });

  const { setInlineWait, inlineWait, completeInlineWidget, inlineWidgetRetry } =
    useInlineWidget({ activeThreadIdRef, clientRef, submitRef, getResumeOptions, setError });

  const handleInterrupt = useCallback(
    async (data: unknown, restoredExecutionId?: string) => {
      const requests = collectClientToolRequests(data);

      const toolMessages: ClientToolMessageInput[] = [];
      for (const request of requests) {
        const calls = request.clientToolCalls ?? [];
        for (const call of calls) {
          if (call.name === WIDGET_INTERACTION) {
            const widget = parseWidgetInteraction(call);
            const threadId = activeThreadIdRef.current;
            const executionId = restoredExecutionId ?? lastExecutionIdRef.current;
            if (widget && threadId && executionId) {
              setInlineWait({ ...widget, threadId, executionId });
            }
            continue;
          }
          let response: unknown;
          try {
            response = await resolveClientToolCallResponse(call, {
              isParentAvailable,
              sendCommand,
              waitForRequestUserInput,
              appToolScope: { client: clientRef.current, threadId: activeThreadIdRef.current },
            });
            if (!response) {
              continue;
            }
          } catch (requestError) {
            if (isAbortError(requestError)) {
              continue;
            }
            setError(requestError);
            continue;
          }

          const toolMessage = normalizeToolMessagesResponse(response);
          if (!toolMessage) continue;

          toolMessages.push(toolMessage);
        }
      }

      if (toolMessages.length > 0) {
        await submitRef.current?.(
          {
            input: {},
            command: {
              resume: {
                toolMessages: toolMessages,
              } as ClientToolResponse,
            },
            executionId:
              restoredExecutionId ?? lastExecutionIdRef.current ?? undefined,
          },
          getResumeOptions(),
        );
      }

      await handleHITLInterrupt(data);
    },
    [
      activeThreadIdRef,
      clientRef,
      lastExecutionIdRef,
      submitRef,
      handleHITLInterrupt,
      setInlineWait,
      getResumeOptions,
      isParentAvailable,
      sendCommand,
      setError,
      waitForRequestUserInput,
    ],
  );
  // Restore only built-in inputs and inline widget waits. Never execute unrelated client tools while loading history.
  const hydratePendingHITLRequestFromOperation = useCallback(
    (operation: unknown, executionId?: string | null) => {
      const hitl = hydrateHITL(operation, executionId);
      const calls = collectClientToolRequests(operation).flatMap(
        (request) => request.clientToolCalls ?? [],
      );
      if (calls.length === 1 && parseWidgetInteraction(calls[0])) {
        void handleInterrupt(operation, executionId ?? undefined).catch(setError);
        return true;
      }
      setInlineWait(null);
      if (
        !calls.length ||
        calls.some((call) => !normalizeRequestUserInputToolCall(call))
      ) {
        restoredInputRef.current = null;
        return hitl;
      }
      const identity = `${executionId ?? ''}:${calls.map(getToolCallIdentity).join('|')}`;
      if (!hasPendingUserInput() && restoredInputRef.current !== identity) {
        restoredInputRef.current = identity;
        void handleInterrupt(operation, executionId ?? undefined).catch(
          setError,
        );
      }
      return true;
    },
    [hydrateHITL, hasPendingUserInput, handleInterrupt, setError, setInlineWait],
  );
  return {
    inlineWait,
    completeInlineWidget,
    inlineWidgetRetry,
    clearPendingHITLRequest,
    hydratePendingHITLRequestFromOperation,
    handleInterrupt,
    pendingHITLRequest,
    submitHITLDecision,
  };
}
