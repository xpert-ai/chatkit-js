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
  return run.info.parentId ?? run.info.parentExecutionId;
}

export function ExecutionPath({
  run,
  runs,
  onSelect,
  onShowMessage,
}: {
  run: ExternalAssistantRun;
  runs: ExternalAssistantRun[];
  onSelect: (id: string) => void;
  onShowMessage?: (messageId: string) => void;
}) {
  const { t } = useChatkitTranslation();
  const byId = new Map(runs.map((item) => [item.id, item]));
  const ancestors: ExternalAssistantRun[] = [];
  const seen = new Set([run.id]);
  let parent = parentOf(run);
  while (parent && !seen.has(parent)) {
    const item = byId.get(parent);
    if (!item) break;
    seen.add(parent);
    ancestors.unshift(item);
    parent = parentOf(item);
  }
  const messageId = run.segments[0]?.message.id;
  const siblings = runs.filter(
    (item) =>
      parentOf(item) === parentOf(run) &&
      messageId &&
      item.segments.some((segment) => segment.message.id === messageId),
  );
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
        {messageId && onShowMessage && (
          <button
            type="button"
            className={buttonClass}
            onClick={() => onShowMessage(messageId)}
            title={t('workbench.externalAssistants.showParent')}
          >
            {t('workbench.externalAssistants.mainChat')}
          </button>
        )}
        {ancestors.map((item) => (
          <button
            type="button"
            key={item.id}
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
