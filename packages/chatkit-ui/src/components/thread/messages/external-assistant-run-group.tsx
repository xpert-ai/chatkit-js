import * as React from 'react';
import {
  ChevronRight,
  Layers,
} from '@xpert-ai/chatkit-primitives/components/ui/icons';
import type { ExternalAssistantRun } from '../../../workbench/external-assistant/external-assistant-runs';
import {
  getAgentRunTitle,
  isFailedRunStatus,
  isRunningRunStatus,
  normalizeRunStatus,
} from '../../../lib/agent-run-render-tree';
import { useChatkitTranslation } from '../../../i18n/useChatkitTranslation';
import { cn } from '../../../lib/utils';
import { ExternalAssistantAvatar } from './external-assistant-run-row';

export function ExternalAssistantRunGroup({
  runs,
  onOpen,
}: {
  runs: ExternalAssistantRun[];
  onOpen: (executionId: string) => void;
}) {
  const { t } = useChatkitTranslation();
  if (runs.length === 0) return null;

  const running = runs.filter((run) => {
    const status = normalizeRunStatus(run.info.status);
    return (
      isRunningRunStatus(status) || status === 'pending' || status === 'waiting'
    );
  }).length;
  const failed = runs.filter((run) =>
    isFailedRunStatus(run.info.status),
  ).length;
  const completed = Math.max(0, runs.length - running - failed);
  const label = t('workbench.externalAssistants.groupSummary', {
    total: runs.length,
    completed,
    running,
    failed,
  });
  const firstTitle =
    getAgentRunTitle(runs[0].info, t('message.agentRun.defaultTitle')) ??
    t('message.agentRun.defaultTitle');
  const firstActionLabel = t('workbench.externalAssistants.openRun', {
    name: firstTitle,
  });

  return (
    <>
      <button
        type="button"
        onClick={() => onOpen(runs[0].id)}
        aria-label={firstActionLabel}
        aria-description={label}
        data-external-assistant-run-group=""
        className={cn(
          'flex min-w-0 items-center gap-2 rounded-chat-item px-2 py-1.5',
          'text-left text-sm text-muted-foreground transition-colors',
          'hover:bg-muted/60 hover:text-foreground focus-visible:outline-none',
          'focus-visible:ring-2 focus-visible:ring-ring',
        )}
      >
        <ExternalAssistantAvatar info={runs[0].info} />
        <Layers className="h-4 w-4 shrink-0" aria-hidden="true" />
        <span className="min-w-0 flex-1 truncate">{label}</span>
        <ChevronRight className="h-4 w-4 shrink-0" aria-hidden="true" />
      </button>
      {runs.slice(1).map((run) => {
        const title =
          getAgentRunTitle(run.info, t('message.agentRun.defaultTitle')) ??
          t('message.agentRun.defaultTitle');
        return (
          <span key={run.id} className="sr-only">
            <button
              type="button"
              data-external-assistant-run-action={run.id}
              onClick={() => onOpen(run.id)}
              aria-label={t('workbench.externalAssistants.openRun', {
                name: title,
              })}
            />
          </span>
        );
      })}
    </>
  );
}
