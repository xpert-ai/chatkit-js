import {
  ChevronLeft,
  ChevronRight,
} from '@xpert-ai/chatkit-primitives/components/ui/icons';
import { useChatkitTranslation } from '../../i18n/useChatkitTranslation';
import { getAgentRunTitle } from '../../lib/agent-run-render-tree';
import type { ExternalAssistantRun } from './external-assistant-runs';

const buttonClass =
  'inline-flex shrink-0 items-center justify-center rounded-chat-item p-[calc(0.375rem*var(--chat-density-scale,1))] text-muted-foreground hover:bg-muted hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring disabled:pointer-events-none disabled:opacity-40';

function parentOf(run: ExternalAssistantRun) {
  return (
    run.info.parentRunId ?? run.info.parentId ?? run.info.parentExecutionId
  );
}

function anchorOf(run: ExternalAssistantRun) {
  return (
    run.info.anchorMessageId ??
    run.anchorMessageId ??
    run.segments[0]?.message.id
  );
}

export function executionPath(
  run: ExternalAssistantRun,
  runs: ExternalAssistantRun[],
) {
  const byId = new Map(runs.map((item) => [item.id, item]));
  const ancestors: ExternalAssistantRun[] = [];
  const seen = new Set([run.id]);
  let parent = parentOf(run);
  while (parent) {
    if (seen.has(parent)) {
      ancestors.length = 0;
      break;
    }
    const item = byId.get(parent);
    if (!item) break;
    seen.add(parent);
    ancestors.unshift(item);
    parent = parentOf(item);
  }
  const root = ancestors[0] ?? run;
  const messageId = run.info.anchorMessageId ?? anchorOf(root) ?? anchorOf(run);
  const rootId = run.info.rootRunId ?? root.id;
  // A graph parent identifies the dispatch batch. A legacy message alone
  // cannot establish that two otherwise unrelated delegates are siblings.
  const batch =
    run.info.parentId ?? run.info.parentExecutionId ?? run.info.parentRunId;
  const siblings = batch
    ? runs
        .filter(
          (item) =>
            (item.info.parentId ??
              item.info.parentExecutionId ??
              item.info.parentRunId) === batch &&
            (!messageId || !anchorOf(item) || anchorOf(item) === messageId),
        )
        .sort(
          (a, b) =>
            (a.info.startedAt ?? a.info.createdAt ?? '').localeCompare(
              b.info.startedAt ?? b.info.createdAt ?? '',
            ) || a.id.localeCompare(b.id),
        )
    : [];
  return { ancestors, siblings, messageId, rootId };
}

export function ExecutionPath({
  run,
  path,
  onSelect,
  onShowMessage,
}: {
  run: ExternalAssistantRun;
  path: ReturnType<typeof executionPath>;
  onSelect: (id: string | null) => void;
  onShowMessage?: (messageId: string, runId: string) => void;
}) {
  const { t } = useChatkitTranslation();
  const { ancestors, siblings, messageId, rootId } = path;
  const index = siblings.findIndex((item) => item.id === run.id);
  const previous = siblings[index - 1];
  const next = siblings[index + 1];
  if (!ancestors.length && siblings.length < 2 && !(onShowMessage && messageId))
    return null;
  return (
    <nav
      aria-label={t('workbench.externalAssistants.path')}
      className="flex min-w-0 max-w-full items-center gap-[calc(0.25rem*var(--chat-density-scale,1))] text-xs text-muted-foreground"
    >
      <div className="flex min-w-0 flex-1 items-center overflow-x-auto">
        {!!ancestors.length && (
          <button
            type="button"
            className={buttonClass}
            onClick={() => onSelect(null)}
            aria-label={t('workbench.externalAssistants.back')}
          >
            {t('workbench.externalAssistants.allRuns')}
          </button>
        )}
        {messageId && onShowMessage && (
          <button
            type="button"
            className={buttonClass}
            onClick={() => onShowMessage(messageId, rootId)}
            title={t('workbench.externalAssistants.showParent')}
          >
            {t('workbench.externalAssistants.mainChat')}
          </button>
        )}
        {ancestors.map((item) => (
          <button
            type="button"
            key={item.id}
            title={
              getAgentRunTitle(item.info, t('message.agentRun.defaultTitle')) ??
              undefined
            }
            className={buttonClass}
            onClick={() => onSelect(item.id)}
          >
            <ChevronRight className="size-3" aria-hidden="true" />
            <span className="max-w-32 truncate">
              {getAgentRunTitle(item.info, t('message.agentRun.defaultTitle'))}
            </span>
          </button>
        ))}
      </div>
      {siblings.length > 1 && index >= 0 && (
        <>
          <button
            type="button"
            className={buttonClass}
            disabled={!previous}
            onClick={() => onSelect(previous.id)}
            aria-label={t('workbench.externalAssistants.previousRun')}
          >
            <ChevronLeft className="size-4" aria-hidden="true" />
          </button>
          <span className="shrink-0 tabular-nums">
            {index + 1} / {siblings.length}
          </span>
          <button
            type="button"
            className={buttonClass}
            disabled={!next}
            onClick={() => onSelect(next.id)}
            aria-label={t('workbench.externalAssistants.nextRun')}
          >
            <ChevronRight className="size-4" aria-hidden="true" />
          </button>
        </>
      )}
    </nav>
  );
}
