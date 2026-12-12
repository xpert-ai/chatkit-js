import { useEffect, useRef, useState } from 'react';
import type { ThreadControlView } from '@xpert-ai/xpert-sdk';
import type { ChatKitAIMessage } from '../../providers/stream/types';
import { getMessageCompletionStatus } from '../../lib/message-status';
import { markdownToText } from '../../components/conversation/conversation-transcript';

export type CompletedTurn = { id: string; summary: string };
type Options = {
  threadId: string | null;
  runId: string | null;
  running: boolean;
  blocked: boolean;
  controlState?: ThreadControlView['state'];
  messages: ChatKitAIMessage[];
};

function latestReply(messages: ChatKitAIMessage[]) {
  for (let index = messages.length - 1; index >= 0; index -= 1) {
    if (['ai', 'assistant'].includes(messages[index].type))
      return messages[index];
  }
  return undefined;
}

/** Use visible reply text only; tool results and reasoning are never notification copy. */
export function completedTurnSummary(message: ChatKitAIMessage): string {
  let text = '';
  if (typeof message.content === 'string') text = message.content;
  else {
    let segment = '';
    for (const part of message.content) {
      if (part.type === 'text' && typeof part.text === 'string') {
        segment += part.text;
        text = segment;
      } else segment = '';
    }
  }
  return markdownToText(text).replace(/\s+/g, ' ').trim().slice(0, 500);
}

/** Only announce a run observed in progress, never a completed history snapshot. */
export function useCompletedTurn({
  threadId,
  runId,
  running,
  blocked,
  controlState,
  messages,
}: Options) {
  const observed = useRef<{
    threadId: string | null;
    runId: string | null;
    baselineId?: string;
    baselineStatus?: string;
  } | null>(null);
  const [completion, setCompletion] = useState<
    (CompletedTurn & { threadId: string | null; runId: string | null }) | null
  >(null);
  useEffect(() => {
    setCompletion((previous) =>
      previous &&
      (previous.threadId !== threadId ||
        (runId !== null && previous.runId !== runId))
        ? null
        : previous,
    );
    let current = observed.current;
    if (
      current &&
      ((current.threadId !== null && current.threadId !== threadId) ||
        (current.runId !== null && runId !== null && current.runId !== runId))
    ) {
      observed.current = current = null;
      setCompletion(null);
    }
    const reply = latestReply(messages);
    if (running) {
      if (blocked) return;
      if (!current) {
        observed.current = {
          threadId,
          runId,
          baselineId: reply?.id,
          baselineStatus: reply?.status,
        };
      } else {
        current.threadId = threadId;
        current.runId = runId;
      }
      setCompletion(null);
      return;
    }
    if (!current || blocked || !reply) return;
    if (controlState && controlState !== 'completed' && controlState !== 'idle')
      return;
    const belongsToRun =
      !!runId &&
      (reply.executionId === runId || reply.rootExecutionIds?.includes(runId));
    // Servers without execution IDs still have to deliver a new, completed reply.
    const newReply =
      reply.id !== current.baselineId ||
      (reply.id === current.baselineId &&
        getMessageCompletionStatus(current.baselineStatus) !== 'completed');
    if (!belongsToRun && (reply.executionId || !newReply)) return;
    if (
      reply.status &&
      getMessageCompletionStatus(reply.status) !== 'completed'
    )
      return;
    if (
      getMessageCompletionStatus(reply.status) !== 'completed' &&
      !(belongsToRun && controlState === 'completed')
    )
      return;
    setCompletion({
      threadId,
      runId,
      id: `${threadId ?? ''}:${runId ?? reply.id ?? ''}`,
      summary: completedTurnSummary(reply),
    });
    observed.current = null;
  }, [threadId, runId, running, blocked, controlState, messages]);
  return !running &&
    !blocked &&
    completion?.threadId === threadId &&
    (runId === null || completion.runId === runId)
    ? completion
    : null;
}
