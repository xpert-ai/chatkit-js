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
  /** The first parent message that exposed this execution. */
  anchorMessageId?: string;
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
    const native = (message.agentRuns ?? []).filter(
      (info) => info.transcriptVersion !== undefined && belongs(info.id),
    );
    for (const run of native) {
      if (!runs.has(run.id))
        runs.set(run.id, {
          id: run.id,
          info: identities.get(run.id)!,
          anchorMessageId: message.id,
          segments: [],
        });
    }
    if (
      native.length &&
      !message.agentRuns?.some(
        (info) => belongs(info.id) && info.transcriptVersion === undefined,
      )
    )
      continue;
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
      if (
        info &&
        info.transcriptVersion === undefined &&
        isWorkbenchInvocation(info)
      ) {
        const run: ExternalAssistantRun = runs.get(node.id) ?? {
          id: node.id,
          info,
          anchorMessageId: message.id,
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

/**
 * Remove execution-owned transcript material from the parent message.
 *
 * The server can split one execution over several assistant messages. Filtering
 * from the global run index keeps those fragments in the right-hand transcript
 * and leaves only the parent answer plus one group entry in the main chat.
 */
export function hideExternalAssistantContent(
  message: AssistantMessageWithAgentRuns,
  runs: ExternalAssistantRun[],
  messageRunIds: readonly string[],
): AssistantMessageWithAgentRuns {
  if (messageRunIds.length === 0) return message;

  const hidden = new Set(messageRunIds);
  const runById = new Map(runs.map((run) => [run.id, run]));
  const allAgentRuns = message.agentRuns ?? [];

  // Sub-agent invocations keep their run metadata and dispatch boundary in the
  // parent transcript. The assistant content is still removed below, which
  // lets AssistantContent replace the dispatch with an inline execution row at
  // the original tool-call position. External assistants keep the old
  // right-hand-only presentation and are removed from the parent render tree.
  const isSubAgent = (id: string) => {
    const info =
      runById.get(id)?.info ?? allAgentRuns.find((run) => run.id === id);
    return info?.invocationKind === 'sub_agent';
  };
  const hiddenExternalIds = new Set(
    [...hidden].filter((id) => !isSubAgent(id)),
  );

  // A nested run can be represented by a partial event without invocationKind.
  // Hide descendants only when their ancestry is explicit in the trusted run
  // records. Labels and tool names never participate in this decision.
  let changed = true;
  while (changed) {
    changed = false;
    for (const run of allAgentRuns) {
      const parent = run.parentId ?? run.parentExecutionId;
      if (parent && hidden.has(parent) && !hidden.has(run.id)) {
        hidden.add(run.id);
        changed = true;
      }
    }
  }

  const dispatches = new Map<string, string>();
  for (const id of hidden) {
    const info =
      runById.get(id)?.info ?? allAgentRuns.find((run) => run.id === id);
    const parent = info?.parentId ?? info?.parentExecutionId;
    if (info?.sourceToolCallId && parent)
      dispatches.set(`${parent}:${info.sourceToolCallId}`, id);
  }

  const shouldHide = (item: unknown) => {
    if (!item || typeof item !== 'object') return false;
    const value = item as {
      executionId?: unknown;
      parentExecutionId?: unknown;
      id?: unknown;
      type?: unknown;
      data?: unknown;
    };
    if (typeof value.executionId === 'string' && hidden.has(value.executionId))
      return true;
    if (
      typeof value.parentExecutionId === 'string' &&
      hidden.has(value.parentExecutionId)
    )
      return true;

    // Remove only successful/running dispatch receipts. Failed or malformed
    // delegation remains visible so the parent can explain the failure.
    if (value.type !== 'component' || typeof value.id !== 'string')
      return false;
    const executionId =
      typeof value.executionId === 'string' ? value.executionId : undefined;
    const dispatched = executionId
      ? dispatches.get(`${executionId}:${value.id}`)
      : undefined;
    if (!dispatched) return false;
    if (isSubAgent(dispatched)) return false;
    const data = value.data;
    if (!data || typeof data !== 'object') return true;
    if ('error' in data && data.error) return false;
    if (!('status' in data)) return true;
    return data.status === 'running' || data.status === 'success';
  };

  const content = Array.isArray(message.content)
    ? message.content.filter((item) => !shouldHide(item))
    : message.content;
  const reasoning = message.reasoning?.filter((item) => !shouldHide(item));
  const agentRuns = message.agentRuns?.filter(
    (run) => !hiddenExternalIds.has(run.id),
  );
  const rootExecutionIds = message.rootExecutionIds?.filter(
    (id) => !hiddenExternalIds.has(id),
  );

  return {
    ...message,
    ...(content !== message.content ? { content } : {}),
    ...(reasoning !== message.reasoning ? { reasoning } : {}),
    ...(agentRuns !== message.agentRuns ? { agentRuns } : {}),
    ...(rootExecutionIds !== message.rootExecutionIds
      ? { rootExecutionIds }
      : {}),
  };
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
