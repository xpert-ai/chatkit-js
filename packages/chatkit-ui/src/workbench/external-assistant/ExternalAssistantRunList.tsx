import * as React from 'react';
import { RunWindow } from './RunWindow';
import type { TMessageContentComplex } from '@xpert-ai/chatkit-types';
import type { AgentRunInfo } from '../../lib/agent-runs';
import {
  getAgentRunDuration,
  getAgentRunTitle,
  isRunningRunStatus,
  normalizeRunStatus,
} from '../../lib/agent-run-render-tree';
import { useChatkitTranslation } from '../../i18n/useChatkitTranslation';
import { cn } from '../../lib/utils';
import { ExternalAssistantCancelButton } from '../../components/thread/messages/external-assistant-cancel-button';
import { ExternalAssistantAvatar } from '../../components/thread/messages/external-assistant-run-row';
import { formatStepDuration } from '../../components/thread/messages/agent-run-group';
import type { ExternalAssistantRun } from './external-assistant-runs';

function parseTimestamp(value: unknown) {
  if (typeof value !== 'string') return null;
  const timestamp = Date.parse(value);
  return Number.isFinite(timestamp) ? timestamp : null;
}

function readContentText(item: TMessageContentComplex | string) {
  if (typeof item === 'string') return item;
  if (item.type === 'text' && typeof item.text === 'string') {
    return item.text;
  }
  if (item.type === 'agent_event') {
    return item.title ?? item.message ?? item.event ?? '';
  }
  if (item.type !== 'component' || !item.data || typeof item.data !== 'object')
    return '';

  const data = item.data as Record<string, unknown>;
  for (const key of ['title', 'message', 'tool']) {
    if (typeof data[key] === 'string' && data[key].trim())
      return data[key] as string;
  }
  return '';
}

function cleanActivity(value: string) {
  const text = value.trim().replace(/\s+/g, ' ');
  if (!text) return null;
  return text.length > 160 ? `${text.slice(0, 157)}…` : text;
}

export function getExternalAssistantRunActivity(run: ExternalAssistantRun) {
  if (run.info.lastActivity)
    return cleanActivity(run.info.lastActivity.preview);
  const activities: string[] = [];
  for (const item of run.info.worker?.items ?? []) {
    activities.push(item.kind === 'message' ? item.text : item.name);
  }
  for (const segment of run.segments) {
    for (const entry of segment.node.entries) {
      const text = readContentText(entry.item);
      if (text) activities.push(text);
    }
  }
  for (let index = activities.length - 1; index >= 0; index -= 1) {
    const activity = cleanActivity(activities[index]);
    if (activity) return activity;
  }
  return null;
}

export function getExternalAssistantRunLastActivityAt(
  run: ExternalAssistantRun,
) {
  const timestamps = [
    run.info.lastActivity?.createdAt,
    run.info.updatedAt,
    run.info.endedAt,
    run.info.startedAt,
    run.info.createdAt,
  ]
    .map(parseTimestamp)
    .filter((value): value is number => value !== null);
  for (const segment of run.segments) {
    const message = segment.message as {
      updatedAt?: string;
      createdAt?: string;
    };
    for (const value of [message.updatedAt, message.createdAt]) {
      const timestamp = parseTimestamp(value);
      if (timestamp !== null) timestamps.push(timestamp);
    }
  }
  return timestamps.length ? Math.max(...timestamps) : null;
}

function isActiveRun(info: AgentRunInfo) {
  const status = normalizeRunStatus(info.status);
  return (
    isRunningRunStatus(status) || status === 'pending' || status === 'waiting'
  );
}

function formatRelativeTime(timestamp: number, language: string, now: number) {
  const seconds = Math.max(0, Math.round((now - timestamp) / 1000));
  if (seconds < 60)
    return new Intl.RelativeTimeFormat(language, { numeric: 'auto' }).format(
      0,
      'second',
    );
  if (seconds < 3_600)
    return new Intl.RelativeTimeFormat(language, { numeric: 'auto' }).format(
      -Math.round(seconds / 60),
      'minute',
    );
  if (seconds < 86_400)
    return new Intl.RelativeTimeFormat(language, { numeric: 'auto' }).format(
      -Math.round(seconds / 3_600),
      'hour',
    );
  return new Intl.RelativeTimeFormat(language, { numeric: 'auto' }).format(
    -Math.round(seconds / 86_400),
    'day',
  );
}

function getRunTimeLabel(
  run: ExternalAssistantRun,
  language: string,
  now: number,
) {
  if (isActiveRun(run.info)) {
    const duration = getAgentRunDuration(run.info, now);
    return duration === null ? '—' : formatStepDuration(duration);
  }
  const timestamp = getExternalAssistantRunLastActivityAt(run);
  if (timestamp !== null) return formatRelativeTime(timestamp, language, now);
  const duration = getAgentRunDuration(run.info, now);
  return duration === null ? '—' : formatStepDuration(duration);
}

function RunListItem({
  run,
  now,
  onOpen,
  onCancel,
  cancelPending,
  cancelRequested,
}: {
  run: ExternalAssistantRun;
  now: number;
  onOpen: (id: string) => void;
  onCancel?: () => void;
  cancelPending?: boolean;
  cancelRequested?: boolean;
}) {
  const { t, i18n } = useChatkitTranslation();
  const title =
    getAgentRunTitle(run.info, t('message.agentRun.defaultTitle')) ??
    t('message.agentRun.defaultTitle');
  const activity = getExternalAssistantRunActivity(run);
  const timeLabel = getRunTimeLabel(run, i18n.language, now);

  const normalizedStatus = normalizeRunStatus(run.info.status);
  const statusKey =
    normalizedStatus === 'succeeded'
      ? 'success'
      : normalizedStatus === 'failed' || normalizedStatus === 'fail'
        ? 'error'
        : normalizedStatus;
  const statusLabel = t(`message.agentRun.status.${statusKey}`, {
    defaultValue: run.info.status ?? statusKey,
  });
  const task = run.info.backgroundTask;
  const activityLabel = task
    ? [
        statusLabel,
        task.verdict
          ? t('workbench.externalAssistants.verdict.' + task.verdict)
          : undefined,
      ]
        .filter(Boolean)
        .join(' · ')
    : (activity ?? t('workbench.externalAssistants.noRecentActivity'));

  return (
    <div
      className="flex min-w-0 items-start gap-2"
      data-external-assistant-run-row=""
      data-invocation-kind={run.info.invocationKind}
    >
      <button
        type="button"
        onClick={() => onOpen(run.id)}
        aria-label={t('workbench.externalAssistants.openRun', { name: title })}
        aria-description={activityLabel}
        className={cn(
          'group flex min-w-0 flex-1 items-start gap-3 rounded-chat-item px-2 py-2 text-left transition-colors',
          'hover:bg-muted/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
        )}
      >
        <ExternalAssistantAvatar info={run.info} className="size-7" />
        <span className="min-w-0 flex-1">
          <span className="block truncate text-sm font-medium text-foreground">
            {title}
          </span>
          <span
            className="mt-0.5 block truncate text-sm text-muted-foreground"
            title={activity ?? undefined}
          >
            {activityLabel}
          </span>
        </span>
        <time
          className="shrink-0 pt-0.5 text-sm tabular-nums text-muted-foreground"
          title={activity ?? undefined}
        >
          {timeLabel}
        </time>
        <span className="sr-only">{statusLabel}</span>
      </button>
      {onCancel &&
        run.info.invocationKind === 'external_assistant' &&
        isActiveRun(run.info) && (
          <ExternalAssistantCancelButton
            name={title}
            onCancel={onCancel}
            pending={cancelPending}
            requested={cancelRequested}
          />
        )}
    </div>
  );
}

export function ExternalAssistantRunList({
  runs,
  scrollRef,
  onOpen,
  onCancel,
  cancelRequest,
}: {
  runs: ExternalAssistantRun[];
  scrollRef?: React.RefObject<HTMLDivElement | null>;
  onOpen: (id: string) => void;
  onCancel?: (run: ExternalAssistantRun) => void;
  cancelRequest?: (id: string) =>
    | {
        pending?: boolean;
        error?: string;
      }
    | undefined;
}) {
  const { t } = useChatkitTranslation();
  const [now, setNow] = React.useState(Date.now);
  const orderedRuns = React.useMemo(
    () =>
      runs
        .map((run) => ({
          run,
          time: getExternalAssistantRunLastActivityAt(run) ?? -Infinity,
        }))
        .sort((left, right) => right.time - left.time)
        .map((item) => item.run),
    [runs],
  );
  const active = React.useMemo(
    () => orderedRuns.filter((run) => isActiveRun(run.info)),
    [orderedRuns],
  );
  const completed = React.useMemo(
    () => orderedRuns.filter((run) => !isActiveRun(run.info)),
    [orderedRuns],
  );

  React.useEffect(() => {
    if (!active.length) return;
    const timer = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, [active.length]);

  const renderGroup = (
    label: string,
    items: ExternalAssistantRun[],
    key: string,
  ) =>
    items.length ? (
      <section key={key} data-external-assistant-run-group={key}>
        <h3 className="px-2 pb-2 pt-1 text-sm font-medium text-muted-foreground">
          {label}
        </h3>
        <RunWindow
          count={items.length}
          scrollRef={
            key === 'active' &&
            items.some((item) => cancelRequest?.(item.id)?.error)
              ? undefined
              : scrollRef
          }
        >
          {(start, end) =>
            items.slice(start, end).map((run) => {
              const request = cancelRequest?.(run.id);
              return (
                <React.Fragment key={run.id}>
                  <RunListItem
                    run={run}
                    now={now}
                    onOpen={onOpen}
                    onCancel={onCancel ? () => onCancel(run) : undefined}
                    cancelPending={request?.pending}
                    cancelRequested={Boolean(request && !request.error)}
                  />
                  {request?.error && (
                    <p role="alert" className="px-2 text-sm text-destructive">
                      {request.error}
                    </p>
                  )}
                </React.Fragment>
              );
            })
          }
        </RunWindow>
      </section>
    ) : null;

  return (
    <div className="mx-auto max-w-3xl space-y-5">
      {renderGroup(
        t('workbench.externalAssistants.activeGroup', { count: active.length }),
        active,
        'active',
      )}
      {renderGroup(
        t('workbench.externalAssistants.completedGroup', {
          count: completed.length,
        }),
        completed,
        'completed',
      )}
      {!runs.length && (
        <p className="text-sm text-muted-foreground">
          {t('workbench.externalAssistants.empty')}
        </p>
      )}
    </div>
  );
}
