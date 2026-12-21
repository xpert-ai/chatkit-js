import type { ChatkitMessage } from '@xpert-ai/chatkit-types';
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
  /** The thread subscription owns revision discovery while connected. */
  liveIndex?: boolean;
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
  // Native runs have their own transcript. No render tree or content ownership inference is needed.
  const anchors = new Map<string, ExternalAssistantRun>();
  let legacy = false;
  for (const message of replies) {
    for (const info of message.agentRuns ?? []) {
      if (info.isRoot || !isWorkbenchInvocation(info)) continue;
      if (info.transcriptVersion === undefined) {
        legacy = true;
        continue;
      }
      const previous = anchors.get(info.id);
      anchors.set(info.id, {
        id: info.id,
        info: mergeAgentRunInfo(previous?.info, info),
        anchorMessageId: previous?.anchorMessageId ?? message.id,
        segments: [],
      });
    }
  }
  if (!legacy) return [...anchors.values()];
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
          info: identities.get(run.id) ?? run,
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

// Retain the old imports for host integrations and compatibility tests.
export {
  hideExternalAssistantContent,
  toExternalAssistantMessages,
} from '../agent-runs/legacy/content-projection';
