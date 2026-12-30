import * as React from 'react';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '../ui/dialog';
import {
  ChevronRight,
  Clock3,
  Folder,
  History,
  Loader2,
  MessageSquare,
  Plus,
  Pin,
  RefreshCw,
  Search,
} from '@xpert-ai/chatkit-primitives/components/ui/icons';
import { cn } from '../../lib/utils';
import { Button } from '../ui/button';
import { AnimatedDisclosure } from '../ui/animated-disclosure';
import { Input } from '../ui/input';
import { ScrollArea } from '../ui/scroll-area';
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '../ui/select';
import { useChatkitTranslation } from '../../i18n/useChatkitTranslation';
import { Tooltip, TooltipContent, TooltipTrigger } from '../ui/tooltip';
import type {
  ThreadHistoryProject,
  ThreadHistoryScope,
  ThreadItem,
} from '../../hooks/useThreads';
import { HistoryThreadItem } from './HistoryThreadItem';
import { ConversationMenu } from '../conversation/ConversationMenu';
import type { ConversationActionContext } from '../conversation/conversation-actions';

export type HistorySidebarProps = {
  conversationActions?: ConversationActionContext;
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
  showTrigger?: boolean;
  description?: string;
  onCloseAutoFocus?: React.ComponentProps<
    typeof DialogContent
  >['onCloseAutoFocus'];
  threads?: ThreadItem[];
  total?: number;
  currentThreadId?: string;
  onNewThread?: () => void;
  newThreadLabel?: string;
  onRefresh?: () => void | Promise<void>;
  onSelectThread?: (thread: ThreadItem) => void;
  onDeleteThread?: (thread: ThreadItem) => void | Promise<void>;
  isRefreshing?: boolean;
  isLoadingMore?: boolean;
  error?: boolean;
  loadMoreError?: boolean;
  hasMore?: boolean;
  onLoadMore?: () => void;
  query?: string;
  onQueryChange?: (query: string) => void;
  showDelete?: boolean;
  disabled?: boolean;
  scope?: ThreadHistoryScope;
  onScopeChange?: (scope: ThreadHistoryScope) => void;
  projectFilter?: ThreadHistoryProject | null;
  onProjectFilterChange?: (project: ThreadHistoryProject) => void;
  hasCurrentProject?: boolean;
  archived?: boolean;
  onArchivedChange?: (archived: boolean) => void;
};

export function HistorySidebar({
  open: controlledOpen,
  onOpenChange,
  showTrigger = true,
  description,
  onCloseAutoFocus,
  threads = [],
  total = threads.length,
  currentThreadId,
  onNewThread,
  newThreadLabel,
  onRefresh,
  onSelectThread,
  onDeleteThread,
  isRefreshing = false,
  isLoadingMore = false,
  error = false,
  loadMoreError = false,
  hasMore = false,
  onLoadMore,
  query = '',
  onQueryChange,
  showDelete = true,
  disabled = false,
  scope = 'all',
  onScopeChange,
  projectFilter,
  onProjectFilterChange,
  hasCurrentProject = false,
  conversationActions,
  archived = false,
  onArchivedChange,
}: HistorySidebarProps) {
  const { t, i18n } = useChatkitTranslation();
  const [internalOpen, setInternalOpen] = React.useState(false);
  const open = controlledOpen ?? internalOpen;
  const setOpen = (value: boolean) => {
    setInternalOpen(value);
    onOpenChange?.(value);
  };
  const [view, setView] = React.useState<'recent' | 'project'>('project');
  const [collapsed, setCollapsed] = React.useState<Set<string>>(new Set());
  const [deletingId, setDeletingId] = React.useState<string | null>(null);
  const [deleteError, setDeleteError] = React.useState(false);
  const searchRef = React.useRef<HTMLInputElement>(null);
  const groupId = React.useId();
  const language = i18n.resolvedLanguage ?? i18n.language;
  const dateFormat = React.useMemo(
    () => ({
      compact: new Intl.DateTimeFormat(language, {
        month: 'short',
        day: 'numeric',
      }),
      time: new Intl.DateTimeFormat(language, {
        hour: '2-digit',
        minute: '2-digit',
      }),
      full: new Intl.DateTimeFormat(language, {
        dateStyle: 'medium',
        timeStyle: 'short',
      }),
    }),
    [language],
  );
  React.useEffect(() => {
    setCollapsed(new Set());
    setDeleteError(false);
  }, [query, scope, projectFilter?.id, open, archived]);

  const projectLabel = (thread: ThreadItem) =>
    thread.projectId
      ? thread.projectName ||
        t('history.projectFallback', { id: thread.projectId.slice(0, 8) })
      : t('history.scope.noProject');
  const groups = new Map<string, { name: string; threads: ThreadItem[] }>();
  for (const thread of threads) {
    const key = thread.sidebar?.pinned
      ? 'pinned'
      : view === 'recent'
        ? 'recent'
        : (thread.projectId ?? 'no-project');
    const group = groups.get(key) ?? {
      name: key === 'pinned' ? t('history.pinned') : projectLabel(thread),
      threads: [],
    };
    group.threads.push(thread);
    groups.set(key, group);
  }
  const deleteThread = async (thread: ThreadItem) => {
    if (!onDeleteThread || deletingId) return;
    setDeletingId(thread.recordId);
    setDeleteError(false);
    try {
      await onDeleteThread(thread);
    } catch {
      setDeleteError(true);
    } finally {
      setDeletingId(null);
    }
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      {showTrigger && (
        <Tooltip>
          <TooltipTrigger asChild>
            <span className="inline-flex h-8 w-8">
              <DialogTrigger asChild>
                <Button
                  variant="ghost"
                  size="icon"
                  disabled={disabled}
                  className="h-8 w-8 cursor-pointer"
                  aria-label={t('history.threadHistory')}
                >
                  <History size={16} />
                </Button>
              </DialogTrigger>
            </span>
          </TooltipTrigger>
          <TooltipContent side="bottom">
            {t('history.threadHistory')}
          </TooltipContent>
        </Tooltip>
      )}
      <DialogContent
        layout="sectioned"
        closeLabel={t('sheet.close')}
        data-slot="message-history-dialog"
        onCloseAutoFocus={onCloseAutoFocus}
        onOpenAutoFocus={(event) => {
          event.preventDefault();
          searchRef.current?.focus();
        }}
        className="h-[min(40rem,calc(100dvh-2rem))] w-[48rem]"
      >
        <DialogHeader className="relative">
          <div className="min-w-0">
            <DialogTitle className="flex items-center gap-2 pr-8">
              <History size={20} className="text-muted-foreground" />
              {t('history.title')}
            </DialogTitle>
            <DialogDescription className="mt-1">
              {description ?? t('history.description')}
            </DialogDescription>
          </div>
          <div className="absolute right-10 top-2">
            {onRefresh && (
              <Button
                type="button"
                variant="ghost"
                size="icon-sm"
                onClick={() => void onRefresh()}
                disabled={disabled || isRefreshing || isLoadingMore}
                aria-label={t('history.refresh')}
                title={t('history.refresh')}
                aria-busy={isRefreshing}
              >
                <RefreshCw
                  size={16}
                  className={cn(isRefreshing && 'animate-spin')}
                />
              </Button>
            )}
          </div>
        </DialogHeader>

        <div className="space-y-3 border-b px-(--dialog-padding) pb-4">
          <div className="relative">
            <Search className="pointer-events-none absolute left-[calc(0.75rem*var(--chat-density-scale,1))] top-1/2 size-[max(0.875rem,calc(1.0625rem*var(--chat-density-scale,1)))] -translate-y-1/2 text-muted-foreground" />
            <Input
              ref={searchRef}
              type="search"
              value={query}
              onChange={(event) => onQueryChange?.(event.target.value)}
              aria-label={t('history.search')}
              placeholder={t('history.searchPlaceholder')}
              className="h-[calc(2.5rem*var(--chat-density-scale,1))] min-h-8 px-[calc(0.75rem*var(--chat-density-scale,1))] py-[calc(0.25rem*var(--chat-density-scale,1))] pl-[calc(2.25rem*var(--chat-density-scale,1))]"
            />
          </div>
          <div className="flex flex-wrap items-center justify-between gap-2">
            {onArchivedChange && (
              <Select
                value={archived ? 'archived' : 'active'}
                onValueChange={(value) =>
                  onArchivedChange(value === 'archived')
                }
              >
                <SelectTrigger aria-label={t('history.archiveFilter')}>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="active">
                    {t('history.activeChats')}
                  </SelectItem>
                  <SelectItem value="archived">
                    {t('history.archivedChats')}
                  </SelectItem>
                </SelectContent>
              </Select>
            )}
            {onScopeChange && (
              <Select
                value={projectFilter ? 'selected-project' : scope}
                onValueChange={(value) => {
                  if (
                    value === 'all' ||
                    value === 'current-project' ||
                    value === 'no-project'
                  )
                    onScopeChange(value);
                }}
              >
                <SelectTrigger
                  aria-label={t('history.scope.label')}
                  className="max-w-full bg-background *:data-[slot=select-value]:min-w-0"
                >
                  <SelectValue />
                </SelectTrigger>
                <SelectContent
                  position="popper"
                  align="start"
                  className="max-w-[min(28rem,calc(100vw-2rem))]"
                >
                  <SelectGroup>
                    <SelectItem value="all">
                      {t('history.scope.all')}
                    </SelectItem>
                    {projectFilter && (
                      <SelectItem value="selected-project">
                        <span className="truncate" title={projectFilter.name}>
                          {projectFilter.name}
                        </span>
                      </SelectItem>
                    )}
                    <SelectItem
                      value="current-project"
                      disabled={!hasCurrentProject}
                    >
                      {t('history.scope.currentProject')}
                    </SelectItem>
                    <SelectItem value="no-project">
                      {t('history.scope.noProject')}
                    </SelectItem>
                  </SelectGroup>
                </SelectContent>
              </Select>
            )}
            <div
              role="group"
              aria-label={t('history.grouping')}
              className="flex rounded-chat-item bg-muted p-0.5"
            >
              {(['recent', 'project'] as const).map((mode) => (
                <Button
                  variant="ghost"
                  size="sm"
                  key={mode}
                  type="button"
                  aria-pressed={view === mode}
                  onClick={() => setView(mode)}
                  className={cn(
                    'flex items-center gap-1.5 rounded-chat-item px-2.5 py-1.5 text-xs transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
                    view === mode
                      ? 'bg-background text-foreground shadow-sm'
                      : 'text-muted-foreground hover:text-foreground',
                  )}
                >
                  {mode === 'recent' ? (
                    <Clock3 size={14} />
                  ) : (
                    <Folder size={14} />
                  )}
                  {t(`history.${mode}`)}
                </Button>
              ))}
            </div>
          </div>
        </div>

        {(error || deleteError) && (
          <div
            role="alert"
            className="mx-5 mt-3 flex items-center justify-between gap-3 rounded-chat-item bg-destructive/10 px-3 py-2 text-sm text-destructive sm:mx-6"
          >
            <span>
              {t(deleteError ? 'history.deleteFailed' : 'history.loadFailed')}
            </span>
            {error && (
              <Button
                type="button"
                onClick={() => void onRefresh?.()}
                variant="link"
                size="sm"
              >
                {t('history.retry')}
              </Button>
            )}
          </div>
        )}
        <ScrollArea
          className="min-h-0 flex-1"
          aria-busy={isRefreshing || isLoadingMore}
        >
          <div className="px-3 py-3 sm:px-4">
            {threads.length === 0 ? (
              <div
                role="status"
                className="flex flex-col items-center gap-3 px-4 py-16 text-center text-sm text-muted-foreground"
              >
                {isRefreshing ? (
                  <Loader2 className="size-6 animate-spin" />
                ) : (
                  <MessageSquare className="size-8 opacity-50" />
                )}
                {t(
                  isRefreshing
                    ? 'history.loading'
                    : error
                      ? 'history.loadFailed'
                      : query.trim()
                        ? 'history.noResults'
                        : archived
                          ? 'history.archiveEmpty'
                          : 'history.empty',
                )}
              </div>
            ) : (
              Array.from(groups)
                .sort(
                  ([a], [b]) => Number(b === 'pinned') - Number(a === 'pinned'),
                )
                .map(([key, group], index) => (
                  <section
                    key={key}
                    className="mb-[calc(0.75rem*var(--chat-density-scale,1))] last:mb-0"
                  >
                    {(view === 'project' || key === 'pinned') && (
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        aria-expanded={!collapsed.has(key)}
                        aria-controls={`${groupId}-${index}`}
                        onClick={() =>
                          setCollapsed((current) => {
                            const next = new Set(current);
                            if (next.has(key)) next.delete(key);
                            else next.add(key);
                            return next;
                          })
                        }
                        className="mb-[calc(0.25rem*var(--chat-density-scale,1))] flex w-full items-center gap-[calc(0.5rem*var(--chat-density-scale,1))] rounded-chat-item px-[calc(0.5rem*var(--chat-density-scale,1))] py-[calc(0.5rem*var(--chat-density-scale,1))] text-left text-xs font-medium text-muted-foreground hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                      >
                        <ChevronRight
                          size={14}
                          aria-hidden="true"
                          className={cn(
                            'transition-transform motion-reduce:transition-none',
                            !collapsed.has(key) && 'rotate-90',
                          )}
                        />
                        {key === 'pinned' ? (
                          <Pin size={14} className="shrink-0" />
                        ) : (
                          <Folder size={14} className="shrink-0" />
                        )}
                        <span
                          className="min-w-0 flex-1 truncate"
                          title={group.name}
                        >
                          {group.name}
                        </span>
                        <span>{group.threads.length}</span>
                      </Button>
                    )}
                    <AnimatedDisclosure
                      open={
                        !(
                          (view === 'project' || key === 'pinned') &&
                          collapsed.has(key)
                        )
                      }
                      keepMounted
                    >
                      <ul id={`${groupId}-${index}`}>
                        {group.threads.map((thread) => {
                          const updatedAt = thread.lastMessageAt;
                          const validDate =
                            updatedAt && !Number.isNaN(updatedAt.getTime());
                          const active = currentThreadId === thread.id;
                          return (
                            <HistoryThreadItem
                              actions={
                                conversationActions ? (
                                  <ConversationMenu
                                    context={conversationActions}
                                    target={
                                      thread.recordId ===
                                        conversationActions.activeConversationId &&
                                      conversationActions.activeThreadId
                                        ? {
                                            ...thread,
                                            id: conversationActions.activeThreadId,
                                          }
                                        : thread
                                    }
                                    placement="history"
                                  />
                                ) : undefined
                              }
                              key={thread.recordId}
                              thread={thread}
                              active={active}
                              disabled={disabled || Boolean(deletingId)}
                              deleting={deletingId === thread.recordId}
                              project={
                                view === 'recent' && thread.projectId
                                  ? {
                                      id: thread.projectId,
                                      name: projectLabel(thread),
                                    }
                                  : undefined
                              }
                              projectSelected={
                                projectFilter?.id === thread.projectId
                              }
                              onFilterProject={onProjectFilterChange}
                              updatedLabel={
                                validDate
                                  ? updatedAt.toDateString() ===
                                    new Date().toDateString()
                                    ? dateFormat.time.format(updatedAt)
                                    : dateFormat.compact.format(updatedAt)
                                  : undefined
                              }
                              updatedTitle={
                                validDate
                                  ? dateFormat.full.format(updatedAt)
                                  : undefined
                              }
                              onSelect={() => {
                                onSelectThread?.(thread);
                                setOpen(false);
                              }}
                              onDelete={
                                showDelete && onDeleteThread
                                  ? () => void deleteThread(thread)
                                  : undefined
                              }
                            />
                          );
                        })}
                      </ul>
                    </AnimatedDisclosure>
                  </section>
                ))
            )}
            {hasMore && onLoadMore && (
              <div className="px-2 pb-2 pt-3 text-center">
                {loadMoreError && (
                  <p role="alert" className="mb-2 text-xs text-destructive">
                    {t('history.loadMoreFailed')}
                  </p>
                )}
                <Button
                  type="button"
                  variant="ghost"
                  onClick={onLoadMore}
                  disabled={isRefreshing || isLoadingMore}
                >
                  {isLoadingMore && (
                    <Loader2 className="mr-2 size-4 animate-spin" />
                  )}
                  {t(loadMoreError ? 'history.retry' : 'history.loadMore')}
                </Button>
              </div>
            )}
          </div>
        </ScrollArea>
        <DialogFooter className="justify-between">
          <span role="status" className="text-xs text-muted-foreground">
            {isRefreshing
              ? t('history.loading')
              : t('history.count', { count: threads.length, total })}
          </span>
          {onNewThread && (
            <Button
              type="button"
              variant="secondary"
              onClick={() => {
                onNewThread();
                setOpen(false);
              }}
              disabled={disabled}
            >
              <Plus size={15} />
              {newThreadLabel ?? t('history.newThread')}
            </Button>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

export default HistorySidebar;
