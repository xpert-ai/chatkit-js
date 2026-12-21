import * as React from 'react';
import type { AssistantMessageWithAgentRuns } from '../../lib/agent-run-render-tree';
import type { WorkbenchRuntime } from '../WorkbenchRuntime';
import {
  collectExternalAssistantRuns,
  toWorkbenchMessages,
  type ExternalAssistantRun,
} from '../external-assistant/external-assistant-runs';
import { useExternalAssistantRunSync } from './legacy/useExternalAssistantRunSync';
import { useAgentRunIndex } from './useAgentRunIndex';

export function indexRunLinks(
  messages: AssistantMessageWithAgentRuns[],
  runs: ExternalAssistantRun[],
) {
  const externalAssistantMessageRunIds = new Map<string, string[]>();
  const externalAssistantAnchorRunIds = new Map<string, string[]>();
  const continuationSources = new Map<string, ExternalAssistantRun>();
  const followUps = new Map<string, ExternalAssistantRun>();
  const append = (
    index: Map<string, string[]>,
    messageId: string,
    id: string,
  ) => {
    const ids = index.get(messageId) ?? [];
    if (!ids.includes(id)) ids.push(id);
    index.set(messageId, ids);
  };
  for (const run of runs) {
    for (const { message } of run.segments)
      append(externalAssistantMessageRunIds, message.id, run.id);
    const anchor = run.anchorMessageId ?? run.segments[0]?.message.id;
    if (anchor) append(externalAssistantAnchorRunIds, anchor, run.id);
    const { worker, invocationKind } = run.info;
    if (
      invocationKind === 'sub_agent' &&
      worker?.returnMode === 'async' &&
      worker.continuationExecutionId
    ) {
      followUps.set(worker.continuationExecutionId, run);
    }
  }
  // A follow-up can stream several assistant messages. Link the first one only,
  // without adding another call, changing the original anchor or matching text.
  for (const message of messages) {
    if (!followUps.size) break;
    if (
      message.historical ||
      message.type !== 'assistant' ||
      !message.executionId ||
      !message.id
    )
      continue;
    const source = followUps.get(message.executionId);
    if (!source) continue;
    continuationSources.set(message.id, source);
    followUps.delete(message.executionId);
  }
  return {
    externalAssistantMessageRunIds,
    externalAssistantAnchorRunIds,
    continuationSources,
  };
}

export function useWorkbenchAgentRuns(
  stream: WorkbenchRuntime,
  externalAssistantsEnabled: boolean,
) {
  const workbenchMessages = React.useMemo(
    () => toWorkbenchMessages(stream.messages ?? []),
    [stream.messages],
  );
  const sourceRuns = React.useMemo(
    () => collectExternalAssistantRuns(workbenchMessages),
    [workbenchMessages],
  );
  const externalRuns = useAgentRunIndex({
    client: stream.client,
    threadId: stream.threadId,
    source: sourceRuns,
    activity: React.useMemo(
      () =>
        stream.agentActivity?.filter((item) => !item.backgroundTask) ??
        stream.agentActivity,
      [stream.agentActivity],
    ),
    awaitSnapshot: true,
    primaryRunning: stream.isLoading,
    active: externalAssistantsEnabled && !stream.group,
    onUpdate: stream.reconcileAgentRun,
  });
  useExternalAssistantRunSync({
    client: stream.client,
    threadId: stream.threadId,
    runs: externalRuns,
    active: externalAssistantsEnabled && externalRuns.length > 0,
    statusOnly: true,
    onRunUpdate: stream.reconcileAgentRun,
  });
  const runLinks = React.useMemo(
    () => indexRunLinks(workbenchMessages, externalRuns),
    [workbenchMessages, externalRuns],
  );
  return { workbenchMessages, externalRuns, runLinks };
}
