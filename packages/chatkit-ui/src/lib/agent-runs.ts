import { z } from 'zod';
import { parseAgentExecutionOutcome } from './agent-execution-outcome';
import type { TAgentExecutionOutcome } from '@xpert-ai/chatkit-types';
import {
  ChatMessageEventTypeEnum,
  hasRuntimePresentation,
  isRuntimeAgentExecution,
  type TMessageContentComplex,
} from '@xpert-ai/chatkit-types';

import { createMessageId } from './utils';
import {
  normalizeChatkitAvatar,
  type ChatkitAvatarData,
} from '../components/ui/chatkit-avatar';

const workerSchema = z.object({
  context: z.enum(['fork', 'task']),
  returnMode: z.enum(['sync', 'async']),
  continuationExecutionId: z.string().trim().min(1).optional(),
  notification: z
    .enum(['running', 'waiting', 'pending', 'received', 'blocked', 'unknown'])
    .optional(),
  incomplete: z.boolean().optional(),
  items: z
    .array(
      z.discriminatedUnion('kind', [
        z.object({
          id: z.string(),
          kind: z.literal('tool'),
          name: z.string(),
          status: z.enum(['running', 'succeeded', 'failed', 'unknown']),
        }),
        z.object({
          id: z.string(),
          kind: z.literal('message'),
          text: z.string(),
        }),
      ]),
    )
    .max(100)
    .optional(),
});
export const agentCallSchema = z.object({
  type: z.literal('agent_call'),
  id: z.string().min(1),
  executionId: z.string().min(1),
  runId: z.string().min(1),
  invocationKind: z.enum(['sub_agent', 'external_assistant']),
  sourceToolCallId: z.string().optional(),
});
const activitySchema = z.object({
  preview: z.string(),
  createdAt: z.string(),
  type: z.enum(['message', 'tool', 'result']),
});
export type AgentRunInfo = {
  backgroundTask?: {
    conversationId: string;
    threadId: string;
    attempt: number;
    verdict?: string;
  };
  transcriptVersion?: number;
  taskTitle?: string;
  parentRunId?: string;
  rootRunId?: string;
  anchorMessageId?: string;
  lastActivity?: z.infer<typeof activitySchema>;
  worker?: z.infer<typeof workerSchema>;
  businessOutcome?: TAgentExecutionOutcome;
  id: string;
  isRoot?: boolean;
  parentId?: string;
  parentExecutionId?: string;
  nodeType?: string;
  category?: string;
  agentKey?: string;
  invocationKind?: 'external_assistant' | 'sub_agent';
  /** Parent execution's Tool component id, supplied by the invocation boundary. */
  sourceToolCallId?: string;
  xpertId?: string;
  model?: string;
  xpertName?: string;
  avatar?: ChatkitAvatarData;
  title?: string;
  status?: string;
  elapsedTime?: number;
  error?: unknown;
  inputs?: unknown;
  runId?: string;
  createdAt?: string;
  updatedAt?: string;
  startedAt?: string;
  endedAt?: string;
};

export type AgentEventContent = TMessageContentComplex & {
  type: 'agent_event';
  event?: string;
  title?: string;
  message?: string;
  status?: string;
  error?: unknown;
  data?: unknown;
};

export function hasAgentRunError(error: unknown): boolean {
  return (
    error !== null &&
    error !== undefined &&
    (typeof error !== 'string' || error.trim().length > 0)
  );
}

export function isAgentEventContent(
  content: TMessageContentComplex,
): content is AgentEventContent {
  return content.type === 'agent_event';
}

export function readContentExecutionId(
  content: TMessageContentComplex | string | undefined,
): string | undefined {
  if (!content || typeof content === 'string') return undefined;
  return typeof content.executionId === 'string' && content.executionId.trim()
    ? content.executionId.trim()
    : undefined;
}

export function readContentParentExecutionId(
  content: TMessageContentComplex | string | undefined,
): string | undefined {
  if (!content || typeof content === 'string') return undefined;
  return typeof content.parentExecutionId === 'string' &&
    content.parentExecutionId.trim()
    ? content.parentExecutionId.trim()
    : undefined;
}

export function readContentAgentKey(
  content: TMessageContentComplex | string | undefined,
): string | undefined {
  if (!content || typeof content === 'string') return undefined;
  return typeof content.agentKey === 'string' && content.agentKey.trim()
    ? content.agentKey.trim()
    : undefined;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value);
}

function readTrimmedString(value: unknown): string | null {
  if (typeof value !== 'string') return null;
  const trimmed = value.trim();
  return trimmed ? trimmed : null;
}

function readOptionalNumber(value: unknown): number | undefined {
  if (typeof value === 'number') {
    return Number.isFinite(value) ? value : undefined;
  }

  if (typeof value !== 'string') return undefined;

  const trimmed = value.trim();
  if (!trimmed) return undefined;

  const numberValue = Number(trimmed);
  return Number.isFinite(numberValue) ? numberValue : undefined;
}

function readNestedName(value: unknown): string | undefined {
  if (!isRecord(value)) return undefined;
  return (
    readTrimmedString(value.title) ?? readTrimmedString(value.name) ?? undefined
  );
}

function readNestedAttempt(value: unknown): string | undefined {
  if (!isRecord(value)) return undefined;
  const attempt = value.attempt;
  if (typeof attempt === 'number' && Number.isFinite(attempt)) {
    return String(attempt);
  }

  return readTrimmedString(attempt) ?? undefined;
}

function getMiddlewareEventId(
  data: Record<string, unknown>,
  executionId: string,
) {
  if (readTrimmedString(data.type) !== 'middleware_event') {
    return null;
  }

  const middlewareKey =
    readTrimmedString(data.middlewareKey) ??
    readTrimmedString(data.middlewareName) ??
    'middleware';
  const phase = readTrimmedString(data.phase) ?? 'event';
  const phaseGroup = phase.split('_')[0] || phase;
  const attempt =
    readNestedAttempt(data.data) ?? readNestedAttempt(data) ?? 'default';

  return `middleware:${executionId}:${middlewareKey}:${phaseGroup}:${attempt}`;
}

export function normalizeAgentRunInfo(
  value: unknown,
  eventType?: ChatMessageEventTypeEnum,
): AgentRunInfo | null {
  if (
    !isRecord(value) ||
    hasRuntimePresentation(value) ||
    isRuntimeAgentExecution(value)
  )
    return null;

  const id = readTrimmedString(value.id);
  if (!id) return null;

  const parentId =
    readTrimmedString(value.parentId) ??
    readTrimmedString(value.parentExecutionId) ??
    undefined;
  const xpertName =
    readTrimmedString(value.xpertName) ??
    (isRecord(value.metadata)
      ? readTrimmedString(value.metadata.assistantName)
      : null) ??
    readNestedName(value.agent) ??
    readNestedName(value.xpert);
  const status =
    eventType === ChatMessageEventTypeEnum.ON_AGENT_START
      ? 'running'
      : (readTrimmedString(value.status) ?? undefined);
  const nodeType =
    readTrimmedString(value.nodeType) ?? readTrimmedString(value.type);
  const category = readTrimmedString(value.category);
  const agentKey = readTrimmedString(value.agentKey);
  const title = readTrimmedString(value.title);
  const elapsedTime = readOptionalNumber(value.elapsedTime);
  const runId = readTrimmedString(value.runId);
  const createdAt = readTrimmedString(value.createdAt);
  const updatedAt = readTrimmedString(value.updatedAt);
  const startedAt = readTrimmedString(value.startedAt);
  const endedAt = readTrimmedString(value.endedAt);
  const metadata = isRecord(value.metadata) ? value.metadata : undefined;
  const label = value.taskTitle ?? metadata?.taskTitle;
  const taskTitle =
    typeof label === 'string' &&
    label.length <= 120 &&
    !/[\p{Cc}\p{Cf}]/u.test(label)
      ? label.trim().replace(/\s+/g, ' ')
      : undefined;
  const parentRunId = readTrimmedString(value.parentRunId);
  const rootRunId = readTrimmedString(value.rootRunId);
  const anchorMessageId = readTrimmedString(value.anchorMessageId);
  const businessOutcome = parseAgentExecutionOutcome(
    value.businessOutcome ?? metadata?.businessOutcome,
  );
  const invocationKind = value.invocationKind ?? metadata?.invocationKind;
  const activity = activitySchema.safeParse(value.lastActivity);
  const worker = workerSchema.safeParse(value.worker ?? metadata?.worker);
  const sourceToolCallId =
    readTrimmedString(value.sourceToolCallId) ??
    readTrimmedString(metadata?.sourceToolCallId);
  const xpertId =
    readTrimmedString(value.xpertId) ??
    (isRecord(value.xpert) ? readTrimmedString(value.xpert.id) : null);
  const model =
    readTrimmedString(value.model) ?? readTrimmedString(metadata?.model);
  const avatar = normalizeChatkitAvatar(
    value.avatar ??
      metadata?.assistantAvatar ??
      (isRecord(value.xpert) ? value.xpert.avatar : undefined),
  );

  return {
    id,
    ...(typeof value.transcriptVersion === 'number'
      ? { transcriptVersion: value.transcriptVersion }
      : {}),
    ...(activity.success ? { lastActivity: activity.data } : {}),
    ...(businessOutcome ? { businessOutcome } : {}),
    ...(value.isRoot === true ? { isRoot: true } : {}),
    ...(invocationKind === 'sub_agent' && worker.success
      ? { worker: worker.data }
      : {}),
    ...(sourceToolCallId ? { sourceToolCallId } : {}),
    ...(invocationKind === 'external_assistant' ||
    invocationKind === 'sub_agent'
      ? { invocationKind }
      : {}),
    ...(xpertId ? { xpertId } : {}),
    ...(model ? { model } : {}),
    ...(parentId ? { parentId, parentExecutionId: parentId } : {}),
    ...(nodeType ? { nodeType } : {}),
    ...(category ? { category } : {}),
    ...(agentKey ? { agentKey } : {}),
    ...(xpertName ? { xpertName } : {}),
    ...(avatar ? { avatar } : {}),
    ...(title ? { title } : {}),
    ...(taskTitle ? { taskTitle } : {}),
    ...(parentRunId ? { parentRunId } : {}),
    ...(rootRunId ? { rootRunId } : {}),
    ...(anchorMessageId ? { anchorMessageId } : {}),
    ...(status ? { status } : {}),
    ...(elapsedTime !== undefined ? { elapsedTime } : {}),
    ...(value.error !== undefined ? { error: value.error } : {}),
    ...(value.inputs !== undefined ? { inputs: value.inputs } : {}),
    ...(runId ? { runId } : {}),
    ...(createdAt ? { createdAt } : {}),
    ...(updatedAt ? { updatedAt } : {}),
    ...(startedAt ? { startedAt } : {}),
    ...(endedAt ? { endedAt } : {}),
  };
}

export function isWorkbenchInvocation(info: AgentRunInfo) {
  return (
    !info.isRoot &&
    (info.invocationKind === 'sub_agent' ||
      info.invocationKind === 'external_assistant')
  );
}

export function mergeAgentRunInfo(
  previous: AgentRunInfo | undefined,
  incoming: AgentRunInfo,
): AgentRunInfo {
  if (!previous) return incoming;
  // A replayed start can arrive after status reconciliation. An interrupted run may resume.
  if (
    previous.id === incoming.id &&
    previous.invocationKind === 'sub_agent' &&
    ['success', 'error', 'failed', 'cancelled', 'canceled'].includes(
      previous.status ?? '',
    ) &&
    ['running', 'pending'].includes(incoming.status ?? '')
  )
    return previous;

  return {
    ...previous,
    ...incoming,
    id: previous.id || incoming.id,
    parentId: incoming.parentId ?? previous.parentId,
    parentExecutionId: incoming.parentExecutionId ?? previous.parentExecutionId,
    nodeType: incoming.nodeType ?? previous.nodeType,
    category: incoming.category ?? previous.category,
    invocationKind: incoming.invocationKind ?? previous.invocationKind,
    worker: incoming.worker
      ? { ...previous.worker, ...incoming.worker }
      : previous.worker,
    sourceToolCallId: incoming.sourceToolCallId ?? previous.sourceToolCallId,
    agentKey: incoming.agentKey ?? previous.agentKey,
    xpertId: incoming.xpertId ?? previous.xpertId,
    model: incoming.model ?? previous.model,
    runId: incoming.runId ?? previous.runId,
    isRoot: incoming.isRoot ?? previous.isRoot,
    createdAt: incoming.createdAt ?? previous.createdAt,
    updatedAt: incoming.updatedAt ?? previous.updatedAt,
    startedAt: incoming.startedAt ?? previous.startedAt,
    endedAt: incoming.endedAt ?? previous.endedAt,
    xpertName: incoming.xpertName ?? previous.xpertName,
    avatar: incoming.avatar ?? previous.avatar,
    title: incoming.title ?? previous.title,
    taskTitle: incoming.taskTitle ?? previous.taskTitle,
    parentRunId: incoming.parentRunId ?? previous.parentRunId,
    rootRunId: incoming.rootRunId ?? previous.rootRunId,
    anchorMessageId: incoming.anchorMessageId ?? previous.anchorMessageId,
    status: incoming.status ?? previous.status,
    businessOutcome: incoming.businessOutcome ?? previous.businessOutcome,
    elapsedTime: incoming.elapsedTime ?? previous.elapsedTime,
    // An omitted field is a partial update; null explicitly clears the error.
    error: incoming.error !== undefined ? incoming.error : previous.error,
    inputs: incoming.inputs ?? previous.inputs,
  };
}

export function isMiddlewareAgentRunInfo(
  info: AgentRunInfo | null | undefined,
) {
  return info?.nodeType?.trim().toLowerCase() === 'middleware';
}

export function upsertAgentRun(
  existing: AgentRunInfo[] | undefined,
  incoming: AgentRunInfo,
) {
  const runs = existing ? [...existing] : [];
  const index = runs.findIndex((run) => run.id === incoming.id);
  if (index >= 0) {
    runs[index] = mergeAgentRunInfo(runs[index], incoming);
    return runs;
  }

  runs.push(incoming);
  return runs;
}

/** Update existing cards across message segments; keep the original array when no card matches. */
export function updateExistingAgentRunOnMessages<
  TMessage extends { agentRuns?: AgentRunInfo[] },
>(messages: TMessage[], incoming: AgentRunInfo): TMessage[] {
  let matched = false;
  const nextMessages = messages.map((message) => {
    if (!message.agentRuns?.some((run) => run.id === incoming.id)) {
      return message;
    }

    matched = true;
    return {
      ...message,
      agentRuns: message.agentRuns.map((run) =>
        run.id === incoming.id ? mergeAgentRunInfo(run, incoming) : run,
      ),
    };
  });
  return matched ? nextMessages : messages;
}

export function createAgentEventContent(
  data: unknown,
): AgentEventContent | null {
  if (!isRecord(data) || hasRuntimePresentation(data)) return null;

  const executionId = readTrimmedString(data.executionId);
  if (!executionId) return null;

  const parentExecutionId =
    readTrimmedString(data.parentExecutionId) ??
    readTrimmedString(data.parentId) ??
    undefined;
  const id =
    readTrimmedString(data.eventId) ??
    readTrimmedString(data.id) ??
    getMiddlewareEventId(data, executionId) ??
    createMessageId();
  const agentKey = readTrimmedString(data.agentKey) ?? undefined;
  const xpertName = readTrimmedString(data.xpertName) ?? undefined;
  const runId = readTrimmedString(data.runId) ?? undefined;
  const createdDate =
    readTrimmedString(data.created_date) ??
    readTrimmedString(data.createdAt) ??
    new Date().toISOString();

  return {
    id,
    type: 'agent_event',
    event:
      readTrimmedString(data.type) ??
      readTrimmedString(data.event) ??
      readTrimmedString(data.name) ??
      undefined,
    title: readTrimmedString(data.title) ?? undefined,
    message: readTrimmedString(data.message) ?? undefined,
    status: readTrimmedString(data.status) ?? undefined,
    ...(data.error !== undefined ? { error: data.error } : {}),
    data,
    executionId,
    ...(parentExecutionId ? { parentExecutionId } : {}),
    ...(agentKey ? { agentKey } : {}),
    ...(xpertName ? { xpertName } : {}),
    ...(runId ? { runId } : {}),
    created_date: createdDate,
  };
}
