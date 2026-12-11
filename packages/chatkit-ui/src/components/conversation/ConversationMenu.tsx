import * as React from 'react';
import {
  Clock,
  ChevronDown,
  Copy,
  Download,
  GitBranch,
  Folder,
  Loader2,
  MessageCirclePlus,
  MoreHorizontal,
  Pencil,
  Pin,
  PinOff,
  Archive,
  ArchiveRestore,
  Share,
  Trash2,
} from '@xpert-ai/chatkit-primitives/components/ui/icons';
import { useWorkbench } from '../../workbench/context';
import type { ThreadItem } from '../../hooks/useThreads';
import { useMediaQuery } from '../../hooks/useMediaQuery';
import { cn } from '../../lib/utils';
import { Button } from '../ui/button';
import { Input } from '../ui/input';
import { ToolbarButton } from '../ui/toolbar-button';
import {
  menuItemHighlightClassName,
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuPortal,
  DropdownMenuSub,
  DropdownMenuSubContent,
  DropdownMenuSubTrigger,
  DropdownMenuTrigger,
} from '../ui/dropdown-menu';
import {
  Dialog,
  DialogBody,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '../ui/dialog';
import { ConversationShareDialog } from '../sharing/ConversationShareDialog';
import type {
  ConversationActionAvailability,
  ConversationActionContext,
} from './conversation-actions';
import { visibleMessageText } from './conversation-transcript';
import { useConversationMenu } from './useConversationMenu';

export const conversationMenuItemClassName = cn(
  'min-h-[calc(2.25rem*var(--chat-density-scale,1))] gap-[calc(0.5rem*var(--chat-density-scale,1))] px-[calc(0.75rem*var(--chat-density-scale,1))] py-[calc(0.375rem*var(--chat-density-scale,1))]',
  menuItemHighlightClassName,
);

export type ConversationMenuProps = {
  context: ConversationActionContext;
  target: ThreadItem;
  placement?: 'header' | 'history' | 'floating';
  triggerTitle?: string;
  extraItems?: React.ReactNode;
  moreButtonRef?: React.Ref<HTMLButtonElement>;
  onMenuCloseAutoFocus?: (event: Event) => void;
};

/** One menu, confirmation flow and action policy for the header and history rows. */
export function ConversationMenu(props: ConversationMenuProps) {
  return (
    <ConversationMenuSession
      key={`${props.context.scopeKey}:${props.target.recordId}:${props.target.id}`}
      {...props}
    />
  );
}

function ConversationMenuSession({
  context,
  target,
  placement = 'header',
  triggerTitle = target.title,
  extraItems,
  moreButtonRef,
  onMenuCloseAutoFocus,
}: ConversationMenuProps) {
  const workbench = useWorkbench();
  const schedule =
    target.recordId === context.activeConversationId &&
    target.id === context.activeThreadId
      ? workbench.openScheduleForm
      : undefined;
  const menu = useConversationMenu(context, target);
  const narrow = useMediaQuery('(max-width: 639px)');
  const { t, actions } = menu;
  const titleId = React.useId();
  const label =
    placement === 'floating'
      ? `${t('workbench.floatingChat.conversations')}: ${triggerTitle}`
      : placement === 'header'
        ? t('chat.moreActions')
        : t('conversationMenu.actionsFor', { title: target.title });
  const hasActions = Object.values(actions).some(
    (action) => !Array.isArray(action) && action.visible,
  );
  if (!hasActions && !extraItems && !schedule) return null;
  const action = (
    name: string,
    availability: ConversationActionAvailability,
    icon: React.ReactNode,
    onSelect: () => void,
    destructive = false,
  ) =>
    availability.visible ? (
      <DropdownMenuItem
        key={name}
        className={conversationMenuItemClassName}
        variant={destructive ? 'destructive' : 'default'}
        disabled={availability.disabled}
        textValue={t(name)}
        onSelect={onSelect}
      >
        {icon}
        <span className="min-w-0 flex-1">{t(name)}</span>
        {availability.reason && (
          <span className="text-xs text-muted-foreground">
            {t(`conversationMenu.${availability.reason}`)}
          </span>
        )}
      </DropdownMenuItem>
    ) : null;
  const exploration = actions.sideChat.visible || actions.branch.visible;
  const reuse = actions.share.visible || actions.export.visible;
  return (
    <>
      <DropdownMenu
        modal={placement !== 'floating'}
        open={menu.open}
        onOpenChange={menu.onOpenChange}
      >
        <DropdownMenuTrigger asChild>
          <ToolbarButton
            ref={(node) => {
              menu.triggerRef.current = node;
              if (typeof moreButtonRef === 'function') moreButtonRef(node);
              else if (moreButtonRef) moreButtonRef.current = node;
            }}
            type="button"
            // Extra items manage their own availability (e.g. terminate during reconnect).
            disabled={!context.ready && !extraItems && !schedule}
            aria-label={label}
            title={placement === 'floating' ? triggerTitle : undefined}
            data-header-control={placement === 'floating' ? '' : undefined}
            className={cn(
              placement === 'floating' && 'chatkit-floating-chat-title',
              placement === 'history' &&
                'relative z-10 shrink-0 opacity-0 group-hover:opacity-100 group-focus-within:opacity-100 [@media(hover:none)]:opacity-100 data-[state=open]:opacity-100',
            )}
          >
            {placement === 'floating' ? (
              <>
                <Folder className="shrink-0" aria-hidden="true" />
                <span className="truncate">{triggerTitle}</span>
                <ChevronDown className="shrink-0" aria-hidden="true" />
              </>
            ) : (
              <MoreHorizontal size={16} />
            )}
          </ToolbarButton>
        </DropdownMenuTrigger>
        <DropdownMenuContent
          align={placement === 'floating' ? 'start' : 'end'}
          side={placement === 'floating' ? 'top' : 'bottom'}
          sideOffset={8}
          data-floating-chat-menu={placement === 'floating' ? '' : undefined}
          className={cn(
            'min-w-64 max-w-[calc(100vw-2rem)]',
            placement === 'floating' && 'chatkit-floating-chat-menu',
          )}
          onCloseAutoFocus={(event) => {
            if (menu.dialog) event.preventDefault();
            onMenuCloseAutoFocus?.(event);
          }}
        >
          {action('conversationMenu.rename', actions.rename, <Pencil />, () =>
            menu.openDialog('rename'),
          )}
          {action(
            menu.detail?.sidebar?.pinned
              ? 'conversationMenu.unpin'
              : 'conversationMenu.pin',
            actions.pin,
            menu.detail?.sidebar?.pinned ? <PinOff /> : <Pin />,
            () => {
              void menu.changeSidebar('pinned');
            },
          )}
          {action(
            menu.detail?.sidebar?.archived
              ? 'conversationMenu.unarchive'
              : 'conversationMenu.archive',
            actions.archive,
            menu.detail?.sidebar?.archived ? <ArchiveRestore /> : <Archive />,
            () => {
              void menu.changeSidebar('archived');
            },
          )}
          {actions.rename.visible && exploration && <DropdownMenuSeparator />}
          {action(
            'conversationMenu.sideChat',
            actions.sideChat,
            <MessageCirclePlus />,
            () => {
              void menu.sideChat();
            },
          )}
          {narrow &&
            action(
              'conversationMenu.branch',
              actions.branch,
              <GitBranch />,
              () => menu.openDialog('branch'),
            )}
          {!narrow && actions.branch.visible && (
            <DropdownMenuSub>
              <DropdownMenuSubTrigger
                className={conversationMenuItemClassName}
                disabled={actions.branch.disabled}
              >
                <GitBranch />
                {t('conversationMenu.branch')}
              </DropdownMenuSubTrigger>
              <DropdownMenuPortal>
                <DropdownMenuSubContent className="max-w-[calc(100vw-2rem)]">
                  <DropdownMenuItem
                    className={conversationMenuItemClassName}
                    onSelect={() => {
                      const latest = actions.replies.at(-1);
                      if (latest?.id) void menu.branch(latest.id);
                    }}
                  >
                    {t('conversationMenu.branchLatest')}
                  </DropdownMenuItem>
                  <DropdownMenuItem
                    className={conversationMenuItemClassName}
                    onSelect={() => menu.openDialog('branch')}
                  >
                    {t('conversationMenu.branchChoose')}
                  </DropdownMenuItem>
                </DropdownMenuSubContent>
              </DropdownMenuPortal>
            </DropdownMenuSub>
          )}
          {schedule &&
            action(
              'conversationMenu.addSchedule',
              { visible: true, disabled: false },
              <Clock />,
              () => schedule(target.id, target.title),
            )}
          {(actions.rename.visible || exploration || schedule) && reuse && (
            <DropdownMenuSeparator />
          )}
          {action('conversationMenu.share', actions.share, <Share />, () =>
            menu.openDialog('share'),
          )}
          {narrow &&
            action(
              'conversationMenu.copyExport',
              actions.export,
              <Copy />,
              () => menu.openDialog('export'),
            )}
          {!narrow && actions.export.visible && (
            <DropdownMenuSub>
              <DropdownMenuSubTrigger
                className={conversationMenuItemClassName}
                disabled={actions.export.disabled}
              >
                <Copy />
                <span className="flex-1">
                  {t('conversationMenu.copyExport')}
                </span>
                {actions.export.reason && (
                  <span className="text-xs text-muted-foreground">
                    {t(`conversationMenu.${actions.export.reason}`)}
                  </span>
                )}
              </DropdownMenuSubTrigger>
              <DropdownMenuPortal>
                <DropdownMenuSubContent className="max-w-[calc(100vw-2rem)]">
                  {(['markdown', 'text', 'download'] as const).map((format) => (
                    <DropdownMenuItem
                      className={conversationMenuItemClassName}
                      key={format}
                      disabled={menu.busy}
                      onSelect={(event) => {
                        event.preventDefault();
                        void menu.exportTranscript(
                          format === 'text' ? 'text' : 'markdown',
                          format === 'download',
                        );
                      }}
                    >
                      {format === 'download' ? <Download /> : <Copy />}
                      {t(`conversationMenu.${format}`)}
                    </DropdownMenuItem>
                  ))}
                  <p className="max-w-64 px-3 py-2 text-xs text-muted-foreground">
                    {t('conversationMenu.textOnly')}
                  </p>
                  {menu.notice && (
                    <p role="status" className="px-3 py-2 text-xs">
                      {menu.notice}
                    </p>
                  )}
                </DropdownMenuSubContent>
              </DropdownMenuPortal>
            </DropdownMenuSub>
          )}
          {extraItems && (
            <>
              <DropdownMenuSeparator />
              {extraItems}
            </>
          )}
          {actions.delete.visible && (
            <>
              {(actions.rename.visible ||
                exploration ||
                reuse ||
                extraItems) && <DropdownMenuSeparator />}
              {action(
                'conversationMenu.delete',
                actions.delete,
                <Trash2 />,
                () => menu.openDialog('delete'),
                true,
              )}
            </>
          )}
          {menu.loading && (
            <div
              role="status"
              className="flex items-center gap-2 px-3 py-2 text-xs text-muted-foreground"
            >
              <Loader2 className="size-3 animate-spin" />
              {t('conversationMenu.loading')}
            </div>
          )}
          {menu.error && !menu.dialog && (
            <div className="px-3 py-2">
              <p role="alert" className="text-xs text-destructive">
                {menu.error}
              </p>
              <Button
                size="sm"
                variant="ghost"
                onClick={() => void menu.reload()}
              >
                {t('history.retry')}
              </Button>
            </div>
          )}
        </DropdownMenuContent>
      </DropdownMenu>
      {menu.dialog === 'share' && !actions.share.disabled && (
        <ConversationShareDialog
          client={context.client}
          conversationId={target.recordId}
          threadId={target.id}
          open
          onOpenChange={menu.closeDialog}
          onCloseAutoFocus={menu.restoreFocus}
        />
      )}
      <Dialog
        open={!!menu.dialog && menu.dialog !== 'share'}
        onOpenChange={menu.closeDialog}
      >
        <DialogContent
          layout="sectioned"
          onCloseAutoFocus={menu.restoreFocus}
          onEscapeKeyDown={(event) => {
            if (menu.busy) event.preventDefault();
          }}
          onPointerDownOutside={(event) => {
            if (menu.busy) event.preventDefault();
          }}
        >
          <DialogHeader>
            <DialogTitle>
              {t(
                menu.dialog === 'export'
                  ? 'conversationMenu.copyExport'
                  : `conversationMenu.${menu.dialog ?? 'error'}Title`,
              )}
            </DialogTitle>
            <DialogDescription>
              {menu.dialog === 'delete'
                ? t('conversationMenu.deleteDescription', {
                    title: target.title,
                  })
                : menu.dialog === 'branch'
                  ? t('conversationMenu.branchDescription')
                  : menu.dialog === 'rename'
                    ? t('conversationMenu.renameDescription')
                    : target.title}
            </DialogDescription>
          </DialogHeader>
          <DialogBody className="pt-[max(4px,calc(0.25rem*var(--chat-density-scale,1)))]">
            {menu.dialog === 'export' && (
              <div className="space-y-[calc(0.5rem*var(--chat-density-scale,1))]">
                {(['markdown', 'text', 'download'] as const).map((format) => (
                  <Button
                    key={format}
                    variant="outline"
                    className="w-full justify-start"
                    disabled={actions.export.disabled}
                    onClick={() => {
                      void menu.exportTranscript(
                        format === 'text' ? 'text' : 'markdown',
                        format === 'download',
                      );
                    }}
                  >
                    {format === 'download' ? <Download /> : <Copy />}
                    {t(`conversationMenu.${format}`)}
                  </Button>
                ))}
                <p className="text-xs text-muted-foreground">
                  {t('conversationMenu.textOnly')}
                </p>
                {menu.notice && <p role="status">{menu.notice}</p>}
              </div>
            )}
            {menu.dialog === 'rename' && (
              <form
                id={titleId}
                onSubmit={(event) => {
                  event.preventDefault();
                  void menu.rename();
                }}
              >
                <label htmlFor={`${titleId}-input`} className="sr-only">
                  {t('chat.conversationTitle.label')}
                </label>
                <Input
                  id={`${titleId}-input`}
                  autoFocus
                  value={menu.draft}
                  disabled={menu.busy}
                  aria-invalid={!!menu.error}
                  onChange={(event) => menu.setDraft(event.target.value)}
                  onKeyDown={(event) => {
                    if (
                      event.key === 'Enter' &&
                      (event.nativeEvent.isComposing || event.keyCode === 229)
                    )
                      event.preventDefault();
                  }}
                />
              </form>
            )}
            {menu.dialog === 'branch' && (
              <ul className="space-y-[calc(0.5rem*var(--chat-density-scale,1))]">
                {[...actions.replies].reverse().map((message) => (
                  <li key={message.id}>
                    <Button
                      variant="outline"
                      disabled={menu.busy || actions.branch.disabled}
                      className="h-auto w-full justify-start whitespace-normal text-left"
                      onClick={() => {
                        if (message.id) void menu.branch(message.id);
                      }}
                    >
                      <span className="line-clamp-3">
                        {visibleMessageText(message).slice(0, 300) ||
                          t('conversationMenu.reply')}
                      </span>
                    </Button>
                  </li>
                ))}
              </ul>
            )}
            {menu.error && (
              <p role="alert" className="mt-2 text-sm text-destructive">
                {menu.error}
              </p>
            )}
          </DialogBody>
          <DialogFooter>
            <Button
              variant="ghost"
              disabled={menu.busy}
              onClick={() => menu.closeDialog(false)}
            >
              {t('conversationMenu.cancel')}
            </Button>
            {menu.dialog === 'rename' && (
              <Button
                type="submit"
                form={titleId}
                disabled={actions.rename.disabled}
              >
                {menu.busy && <Loader2 className="size-4 animate-spin" />}
                {t('chat.conversationTitle.save')}
              </Button>
            )}
            {menu.dialog === 'delete' && (
              <Button
                variant="destructive"
                disabled={actions.delete.disabled}
                onClick={() => void menu.remove()}
              >
                {menu.busy && <Loader2 className="size-4 animate-spin" />}
                {t('conversationMenu.deleteConfirm')}
              </Button>
            )}
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
