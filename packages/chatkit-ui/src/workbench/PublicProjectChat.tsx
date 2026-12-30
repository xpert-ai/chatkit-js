import * as React from 'react';
import type { Client, PublicProjectTranscript } from '@xpert-ai/xpert-sdk';
import {
  ArrowUp,
  Bot,
  PanelRight,
  RefreshCw,
} from '@xpert-ai/chatkit-primitives/components/ui/icons';
import { ChatComposerDock, ChatLayout } from '../components/chat/ChatLayout';
import { ChatHeader } from '../components/chat/header/ChatHeader';
import { ComposerSurface } from '../components/chat/composer/ComposerSurface';
import { HistorySidebar } from '../components/history/HistorySidebar';
import { ReadonlyMessageList } from '../components/sharing/ReadonlyMessageList';
import { ToolbarButton } from '../components/ui/toolbar-button';
import type { ThreadItem } from '../hooks/useThreads';
import { useChatkitTranslation } from '../i18n/useChatkitTranslation';
import { usePublicProjectHistory } from './usePublicProjectHistory';

type History = ReturnType<typeof usePublicProjectHistory>;

function ExecutionSummary({
  execution,
}: {
  execution: NonNullable<PublicProjectTranscript['execution']>;
}) {
  const { t, i18n } = useChatkitTranslation();
  const format = new Intl.DateTimeFormat(i18n.language, {
    dateStyle: 'medium',
    timeStyle: 'medium',
  });
  return (
    <details className="mx-[var(--density-padding)] my-[var(--density-gap)] rounded-chat-item border bg-muted/40 p-[var(--density-padding)] text-sm">
      <summary className="cursor-pointer font-medium">
        <span>{t('workbench.publicHistory.summary')}</span>
        <time
          dateTime={execution.startedAt}
          className="ms-[var(--density-gap)] text-xs font-normal text-muted-foreground"
        >
          {format.format(new Date(execution.startedAt))}
        </time>
      </summary>
      <dl className="mt-[var(--density-gap)] grid grid-cols-[auto_1fr] gap-x-[var(--density-padding)] gap-y-[var(--density-gap)] text-muted-foreground">
        <dt>{t('workbench.publicHistory.start')}</dt>
        <dd>{format.format(new Date(execution.startedAt))}</dd>
        {execution.completedAt && (
          <>
            <dt>{t('workbench.publicHistory.end')}</dt>
            <dd>{format.format(new Date(execution.completedAt))}</dd>
          </>
        )}
      </dl>
    </details>
  );
}

function HistoryContent({ history }: { history: History }) {
  const { t } = useChatkitTranslation();
  const { directory, denied, current, transcript, available } = history;
  const failed = directory === 'error' || transcript.state === 'error';
  if (denied || failed) {
    return (
      <div
        role="alert"
        className="m-auto flex flex-col items-center gap-[var(--density-gap)] p-[var(--density-padding)] text-center text-sm"
      >
        {denied ? t('workbench.publicHistory.denied') : t('history.loadFailed')}
        <button
          type="button"
          onClick={history.refresh}
          className="rounded-chat-item border px-[var(--density-padding)] py-[var(--density-gap)] hover:bg-accent hover:text-accent-foreground"
        >
          {t('history.retry')}
        </button>
      </div>
    );
  }
  if (current && transcript.state === 'ready') {
    const { execution, messages } = transcript.data;
    return (
      <div className="mx-auto w-full min-w-0 max-w-3xl">
        {execution && <ExecutionSummary execution={execution} />}
        {messages.length ? (
          <ReadonlyMessageList messages={messages} />
        ) : (
          <p
            role="status"
            className="p-[var(--density-padding)] text-center text-sm text-muted-foreground"
          >
            {t(
              execution
                ? 'workbench.publicHistory.noMessages'
                : 'chat.emptyHistory',
            )}
          </p>
        )}
      </div>
    );
  }
  return (
    <p
      role="status"
      className="m-auto p-[var(--density-padding)] text-center text-sm text-muted-foreground"
    >
      {directory === 'loading' || current
        ? t('history.loading')
        : t(available ? 'history.empty' : 'workbench.publicHistory.private')}
    </p>
  );
}

/** The original chat controls with no form, upload adapter, editor or command transport. */
export function PublicProjectChat({
  projects,
  projectId,
  onOpenWorkbench,
}: {
  projects: Client['projects'];
  projectId: string;
  onOpenWorkbench?: () => void;
}) {
  const { t, i18n } = useChatkitTranslation();
  const history = usePublicProjectHistory(projects, projectId);
  const [query, setQuery] = React.useState('');
  // A workflow can run the same step many times. The standard sidebar only
  // reveals the calendar day on hover, which cannot distinguish those runs.
  const taskTime = React.useMemo(
    () =>
      new Intl.DateTimeFormat(i18n.language, {
        dateStyle: 'medium',
        timeStyle: 'medium',
      }),
    [i18n.language],
  );
  const counts = new Map<string, number>();
  for (const { kind, title } of history.items) {
    if (kind === 'task')
      counts.set(title.trim(), (counts.get(title.trim()) ?? 0) + 1);
  }
  const threads: ThreadItem[] = history.items.map((item, index) => {
    const label = item.title.trim();
    const updated = new Date(item.updatedAt);
    const repeated = item.kind === 'task' && (counts.get(label) ?? 0) > 1;
    return {
      id: item.id,
      recordId: item.id,
      projectId,
      projectName: history.projectName,
      title:
        (repeated && label && Number.isFinite(updated.getTime())
          ? `${label} · ${taskTime.format(updated)}`
          : label) ||
        (item.kind === 'task'
          ? t('workbench.publicHistory.task', {
              number: history.items.length - index,
            })
          : t('history.threadFallback')),
      status: 'idle',
      lastMessageAt: updated,
    };
  });
  const title = threads.find(
    (thread) => thread.id === history.current?.id,
  )?.title;
  const needle = query.trim().toLocaleLowerCase();
  const filtered = threads.filter((thread) =>
    thread.title.toLocaleLowerCase().includes(needle),
  );
  const locked = t('workbench.publicHistory.locked');
  return (
    <ChatLayout
      scrollable={false}
      enabled={false}
      dropHint=""
      dropTitle=""
      onFiles={() => false}
    >
      <ChatHeader
        showIdentity
        avatar={
          <Bot
            className="size-[calc(1.5rem*var(--chat-density-scale,1))] shrink-0 text-muted-foreground"
            aria-hidden="true"
          />
        }
        title={title || history.assistantName || t('workbench.mainChat')}
        subtitle={
          <p className="truncate text-xs text-muted-foreground">
            {[history.assistantName, history.projectName]
              .filter(Boolean)
              .join(' · ')}
          </p>
        }
        actions={
          <>
            {history.available ? (
              <HistorySidebar
                description={t('workbench.publicHistory.browse')}
                currentThreadId={history.current?.id}
                threads={filtered}
                query={query}
                onQueryChange={setQuery}
                onRefresh={history.refresh}
                onSelectThread={(thread) => history.select(thread.id)}
                showDelete={false}
              />
            ) : (
              <ToolbarButton
                type="button"
                aria-label={t('history.refresh')}
                onClick={history.refresh}
                disabled={history.directory === 'loading'}
              >
                <RefreshCw />
              </ToolbarButton>
            )}
            {onOpenWorkbench && (
              <ToolbarButton
                type="button"
                aria-label={t('workbench.publicHistory.open')}
                title={t('workbench.publicHistory.open')}
                onClick={onOpenWorkbench}
              >
                <PanelRight />
              </ToolbarButton>
            )}
          </>
        }
      />
      <div
        key={history.current?.id}
        data-slot="public-history-transcript"
        className="flex min-h-0 flex-1 flex-col overflow-y-auto"
      >
        <HistoryContent history={history} />
      </div>
      <ChatComposerDock>
        <ComposerSurface
          paddedBottom={false}
          actions={
            <div className="flex justify-end px-[var(--density-padding)] pb-[var(--density-gap)]">
              <ToolbarButton
                type="button"
                disabled
                aria-label={t('chat.send')}
                className="bg-primary text-primary-foreground"
              >
                <ArrowUp />
              </ToolbarButton>
            </div>
          }
        >
          <textarea
            aria-label={locked}
            placeholder={locked}
            readOnly
            disabled
            rows={1}
            className="block w-full resize-none bg-transparent px-[var(--density-padding)] py-[var(--density-gap)] text-sm placeholder:text-muted-foreground disabled:cursor-not-allowed"
          />
        </ComposerSurface>
      </ChatComposerDock>
    </ChatLayout>
  );
}
