import {
  parseFileActivityContent,
  parseResourceCardContent,
} from '@xpert-ai/chatkit-types';
import type {
  ChatkitMessage,
  TMessageContentComplex,
  TMessageContentReasoning,
} from '@xpert-ai/chatkit-types';
import {
  buildAssistantRenderTree,
  type AgentRunRenderNode,
  type AssistantMessageWithAgentRuns,
} from '../../lib/agent-run-render-tree';
import {
  isWorkbenchInvocation,
  mergeAgentRunInfo,
  readContentExecutionId,
  type AgentRunInfo,
} from '../../lib/agent-runs';
import type { useStreamContext } from '../../providers/Stream';

export const EXTERNAL_ASSISTANTS_VIEW_KEY =
  'chatkit.native.external-assistants';

export type ExternalAssistantRun = {
  id: string;
  info: AgentRunInfo;
  segments: { node: AgentRunRenderNode; message: ChatkitMessage }[];
};

export function agentRunScope({
  assistantId,
  conversationId,
  threadId,
  apiUrl,
  organizationId,
}: Pick<
  ReturnType<typeof useStreamContext>,
  'assistantId' | 'conversationId' | 'threadId' | 'apiUrl' | 'organizationId'
>) {
  return JSON.stringify([
    apiUrl,
    organizationId,
    assistantId,
    conversationId,
    threadId,
  ]);
}

export function toWorkbenchMessages(
  messages: ReturnType<typeof useStreamContext>['messages'],
): AssistantMessageWithAgentRuns[] {
  return messages.map(
    (message) =>
      ({
        ...message,
        type:
          message.type === 'ai'
            ? 'assistant'
            : message.type === 'human'
              ? 'user'
              : message.type,
      }) as AssistantMessageWithAgentRuns,
  );
}

export function collectExternalAssistantRuns(
  messages: AssistantMessageWithAgentRuns[],
): ExternalAssistantRun[] {
  // Branch copies keep original IDs for inline rendering only. Never poll or control them.
  const replies = messages.filter(
    (message) => message.type === 'assistant' && !message.historical,
  );
  const identities = new Map<string, AgentRunInfo>();
  for (const message of replies) {
    for (const info of message.agentRuns ?? []) {
      if (!info.isRoot)
        identities.set(
          info.id,
          mergeAgentRunInfo(identities.get(info.id), info),
        );
    }
  }
  if (![...identities.values()].some(isWorkbenchInvocation)) return [];
  const runs = new Map<string, ExternalAssistantRun>();
  const belongs = (id?: string) => {
    const info = id && identities.get(id);
    return !!info && isWorkbenchInvocation(info);
  };
  for (const message of replies) {
    if (
      !message.agentRuns?.some((item) => belongs(item.id)) &&
      !(
        Array.isArray(message.content) &&
        message.content.some((item) => belongs(readContentExecutionId(item)))
      )
    )
      continue;
    const visit = (node: AgentRunRenderNode) => {
      const info = identities.get(node.id);
      if (info && isWorkbenchInvocation(info)) {
        const run: ExternalAssistantRun = runs.get(node.id) ?? {
          id: node.id,
          info,
          segments: [],
        };
        const index = run.segments.findIndex(
          (segment) => segment.message.id === message.id,
        );
        if (index < 0) run.segments.push({ node, message });
        else run.segments[index] = { node, message };
        runs.set(node.id, run);
      }
      node.children.forEach(visit);
    };
    buildAssistantRenderTree(message).units.forEach((unit) => {
      if (unit.type === 'agent') visit(unit.node);
    });
  }
  return [...runs.values()];
}

/** Project one execution into the same message contract used by the main chat. */
export function toExternalAssistantMessages(
  run: ExternalAssistantRun,
): AssistantMessageWithAgentRuns[] {
  const messages: AssistantMessageWithAgentRuns[] = [];
  const inputs = run.info.inputs;
  // Only the prompt belongs in the transcript; custom parameters stay in run inputs.
  const inputText =
    inputs == null
      ? ''
      : typeof inputs === 'string'
        ? inputs
        : typeof inputs === 'object' &&
            'input' in inputs &&
            typeof inputs.input === 'string'
          ? inputs.input
          : '';
  if (inputText) {
    messages.push({ id: `${run.id}:input`, type: 'user', content: inputText });
  }

  const worker = run.info.worker;
  // Background steps are scoped to this run and never become parent message content.
  if (worker?.returnMode === 'async' && worker.items?.length) {
    const content: TMessageContentComplex[] = worker.items.map(
      (item): TMessageContentComplex =>
        item.kind === 'message'
          ? { type: 'text', text: item.text, executionId: run.id }
          : {
              type: 'component',
              id: item.id,
              executionId: run.id,
              data: {
                category: 'Tool',
                tool: item.name,
                title: item.name,
                status:
                  item.status === 'succeeded'
                    ? 'success'
                    : item.status === 'failed'
                      ? 'error'
                      : item.status,
              },
            },
    );
    messages.push({
      id: run.id + ':activity',
      type: 'assistant',
      executionId: run.id,
      content,
    });
    return messages;
  }
  for (const { node, message } of run.segments) {
    const entries: {
      item: TMessageContentComplex;
      source: 'content' | 'reasoning';
      index: number;
    }[] = [];
    const agentRuns: AgentRunInfo[] = [];
    const executionIds = new Set<string>();
    const visit = (current: AgentRunRenderNode) => {
      executionIds.add(current.id);
      if (current !== node) agentRuns.push(current.info);
      for (const entry of current.entries) {
        if (
          run.info.invocationKind === 'sub_agent' &&
          entry.source === 'reasoning'
        )
          continue;
        const item =
          typeof entry.item === 'string'
            ? { type: 'text' as const, text: entry.item }
            : entry.item;
        entries.push({
          ...entry,
          // Selected expert becomes the transcript root. Descendants keep their
          // execution identity so tools/sub-agents/nested experts still group.
          item:
            current === node
              ? { ...item, executionId: run.id, parentExecutionId: undefined }
              : item,
        });
      }
      current.children.forEach(visit);
    };
    visit(node);
    entries.sort((a, b) => a.index - b.index);
    // These receipts live outside the render tree. Keep the emitting execution and
    // persisted message ID for the host's existing open and download actions.
    const receipts: TMessageContentComplex[] = [];
    for (const part of Array.isArray(message.content) ? message.content : []) {
      const receipt =
        parseResourceCardContent(part) ?? parseFileActivityContent(part);
      if (receipt?.executionId && executionIds.has(receipt.executionId))
        receipts.push(receipt);
    }
    messages.push({
      id: `${run.id}:${message.id}`,
      type: 'assistant',
      executionId: run.id,
      status: message.status,
      content: [
        ...entries
          .filter((entry) => entry.source === 'content')
          .map((entry) => entry.item),
        ...receipts,
      ],
      reasoning: entries
        .filter((entry) => entry.source === 'reasoning')
        .map((entry) => entry.item as TMessageContentReasoning),
      agentRuns,
    });
  }
  return messages;
}
