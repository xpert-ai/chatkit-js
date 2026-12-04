import type { TMessageContentComplex } from '@xpert-ai/chatkit-types';
import { hasAgentRunError, type AgentRunInfo } from './agent-runs';

function timestamp(value: unknown) {
  const parsed =
    value instanceof Date
      ? value.getTime()
      : typeof value === 'string'
        ? Date.parse(value)
        : NaN;
  return Number.isFinite(parsed) ? parsed : undefined;
}

/** Render an unfinished step against its own execution, never the next turn.
 * Missing tool completion is not success. Keep the stored event unchanged.
 */
export function resolveTerminalToolStep(
  item: TMessageContentComplex | string,
  run?: AgentRunInfo,
  messageStatus?: string,
): TMessageContentComplex | string {
  const status = run?.status?.trim().toLowerCase();
  if (
    !run ||
    ![
      'success',
      'succeeded',
      'completed',
      'error',
      'fail',
      'failed',
      'interrupted',
      'canceled',
      'cancelled',
    ].includes(status ?? '') ||
    typeof item === 'string' ||
    item.type !== 'component' ||
    item.data.category !== 'Tool' ||
    !('status' in item.data) ||
    item.data.status !== 'running'
  )
    return item;

  const canceled =
    status === 'canceled' ||
    status === 'cancelled' ||
    (status === 'interrupted' &&
      ['aborted', 'canceled', 'cancelled'].includes(messageStatus ?? ''));
  const hasError =
    hasAgentRunError(run.error) ||
    ('error' in item.data && hasAgentRunError(item.data.error));

  // Graph interruption also represents a resumable human-input wait. It is
  // neither a failed tool receipt nor proof of successful completion. Project
  // a neutral suspension without persisting state or inventing an end time.
  if (status === 'interrupted' && !canceled && !hasError) {
    return {
      ...item,
      data: { ...item.data, executionInterrupted: true },
    };
  }

  const start = timestamp(run.startedAt) ?? timestamp(run.createdAt);
  const measuredEnd =
    start !== undefined &&
    typeof run.elapsedTime === 'number' &&
    Number.isFinite(run.elapsedTime) &&
    run.elapsedTime >= 0
      ? start + run.elapsedTime
      : undefined;
  const end = timestamp(run.endedAt) ?? measuredEnd ?? timestamp(run.updatedAt);
  return {
    ...item,
    data: {
      ...item.data,
      status: canceled && !hasError ? 'canceled' : 'fail',
      ...((!('end_date' in item.data) ||
        timestamp(item.data.end_date) === undefined) &&
      end !== undefined
        ? { end_date: new Date(end).toISOString() }
        : {}),
    },
  };
}
