import { useGroupQuotes, useGroupSelection } from './useGroupQuotes';
import { useGroupResourceNavigation } from './artifacts/useGroupResourceNavigation';
import { useGroupResourceCardActions } from './artifacts/useGroupResourceCardActions';
import { safeRandomUUID } from '@xpert-ai/chatkit-web-shared';
import {
  editMentions,
  validMentions,
  insertMention,
  hasUnboundMention,
} from './group-mentions';
import { useWorkbench } from '../../workbench/context';
import {
  isTranscriptHidden,
  useWorkbenchChat,
} from '../../workbench/floating-chat/context';
import { useGroupComposer } from './useGroupComposer';
import { useGroupProject } from './useGroupProject';
import { useGroupProjectContinuation } from './useGroupProjectContinuation';
import { getGroupProjectRequiredError } from '../../lib/group-project-error';
import { useGroupHeaderActions } from './useGroupHeaderActions';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from '../ui/dialog';
import { GroupMembers } from './GroupMembers';
import { groupArtifactTabKey } from './artifacts/group-artifact-presentation';
import { GroupArtifacts } from './artifacts/GroupArtifacts';
import { ToolbarButton } from '../ui/toolbar-button';
import { GroupAvatar } from './GroupAvatar';
import { GroupInteractions } from './GroupInteractions';
import { GroupRunStatus } from './GroupRunStatus';
import {
  AssistantPresence,
  AssistantSummaryDialog,
  type AssistantPresenceProps,
} from '../chat/header/AssistantPresence';
import {
  Fragment,
  useEffect,
  useLayoutEffect,
  useId,
  useRef,
  useState,
  type FormEvent,
} from 'react';
import { useChatkitTranslation } from '../../i18n/useChatkitTranslation';
import {
  AtSign,
  Users,
  X,
} from '@xpert-ai/chatkit-primitives/components/ui/icons';
import type {
  ChatGroupMessage,
  ChatGroupSendInput,
  ChatGroupMention,
} from '@xpert-ai/xpert-sdk';
import type { ChatProps } from '../chat/types';
import { Button } from '../ui/button';
import { cn } from '../../lib/utils';
import { useGroupConversationState } from './GroupConversationProvider';
import { useChatDraft } from '../chat/composer/useChatDraft';
import {
  readComposerPartsFromElement,
  getComposerPlainText,
  getComposerSelectionOffsets,
} from '../../lib/composer-parts';
import { ChatkitAvatar, normalizeChatkitAvatar } from '../ui/chatkit-avatar';
import { useTheme } from '../../providers/Theme';
import { getSurfaceThemeStyle } from '../../lib/theme-surfaces';
import { Popover, PopoverContent, PopoverTrigger } from '../ui/popover';
import { Tooltip, TooltipContent, TooltipTrigger } from '../ui/tooltip';

import type { ChatViewModel } from '../chat/ChatViewModel';
import { getGroupMessageListProps } from './getGroupMessageListProps';
import { useSendTransition } from '../chat/messages/SendTransition';
export function useGroupConversation(props: ChatProps): ChatViewModel {
  const groupId = props.options?.group?.id ?? '';

  const { t } = useChatkitTranslation();
  const { theme } = useTheme();
  const draft = useChatDraft();
  const sendTransition = useSendTransition();
  const editor = draft.composerInputRef;
  const text = draft.draft;
  const [mentionIndex, setMentionIndex] = useState(0);
  const [recipientOpen, setRecipientOpen] = useState(false);
  const {
    state,
    connected,
    error,
    setError,
    client,
    send,
    loadMore,
    resourceRequest,
    consumeResourceRequest,
  } = useGroupConversationState()!;
  const group = state.snapshot;
  const [mentions, setMentions] = useState<ChatGroupMention[]>([]);
  const workbench = useWorkbench();
  const workbenchChat = useWorkbenchChat();
  const [mention, setMention] = useState<string | null>(null);
  const [reply, setReply] = useState<ChatGroupMessage | null>(null);
  const [sending, setSending] = useState(false);
  const [membersOpen, setMembersOpen] = useState(false);
  const [artifactsOpen, setArtifactsOpen] = useState(false);
  const [detailsOpen, setDetailsOpen] = useState(false);
  const presenceMotionId = useId();
  const membersTrigger = useRef<HTMLButtonElement>(null);
  const membersOpener = useRef<HTMLElement | null>(null);
  const changeMembersOpen = (open: boolean) => {
    if (open && document.activeElement instanceof HTMLElement)
      membersOpener.current = document.activeElement;
    setMembersOpen(open);
  };
  const pending = useRef<ChatGroupSendInput | null>(null);
  const sendInFlight = useRef(false);
  const viewport = useRef<HTMLDivElement>(null);
  const nearEnd = useRef(true);
  const readingPosition = useRef(0);
  useLayoutEffect(() => {
    if (viewport.current && !isTranscriptHidden(viewport.current))
      viewport.current.scrollTop = nearEnd.current
        ? viewport.current.scrollHeight
        : readingPosition.current;
  }, [workbenchChat?.floating, workbenchChat?.mode]);
  useEffect(() => {
    if (
      nearEnd.current &&
      viewport.current &&
      !isTranscriptHidden(viewport.current)
    )
      viewport.current.scrollTop = viewport.current.scrollHeight;
  }, [state, workbenchChat?.floating, workbenchChat?.mode]);
  const newestSequence = group?.messages.at(-1)?.sequence;
  useEffect(() => {
    const acknowledge = () => {
      if (
        newestSequence &&
        nearEnd.current &&
        document.visibilityState === 'visible' &&
        viewport.current &&
        !isTranscriptHidden(viewport.current)
      )
        void client.groups
          .preferences(groupId, { readSequence: newestSequence })
          .catch(() => undefined);
    };
    acknowledge();
    document.addEventListener('visibilitychange', acknowledge);
    return () => document.removeEventListener('visibilitychange', acknowledge);
  }, [client, groupId, newestSequence]);
  const members = group?.members ?? [];
  const headerVisible =
    props.surface !== 'side' && props.options?.header?.enabled !== false;
  const characterPresentation =
    headerVisible && props.options?.header?.character?.enabled !== false;
  const groupTitle = group?.title ?? t('group.loading');
  const groupStatus = `${t('group.members', { count: members.filter((member) => member.active).length })} · ${connected ? t('group.connected') : t('group.reconnecting')}`;
  const presence: AssistantPresenceProps = {
    avatar: null,
    avatarContent: <GroupAvatar members={members} className="size-full" />,
    name: groupTitle,
    statusText: groupStatus,
    state: 'idle',
    waitingForInput: false,
    reducedMotion: props.options?.header?.character?.reducedMotion,
    motionId: presenceMotionId,
    open: detailsOpen,
    onOpenChange: setDetailsOpen,
  };
  const memberName = (id: string) =>
    members.find((member) => member.id === id)?.name ?? id;
  const boundMentions = validMentions(text, mentions, members);
  const primary = members.find(
    (member) =>
      member.active &&
      member.kind === 'assistant' &&
      member.subjectId === group?.xpertId,
  );
  const recipients = boundMentions.length
    ? [...new Set(boundMentions.map((mention) => mention.participantId))]
    : primary
      ? [primary.id]
      : [];
  const composer = useGroupComposer({
    client,
    groupId,
    options: props.options,
    member:
      recipients.length === 1
        ? members.find(
            (member) =>
              member.id === recipients[0] && member.kind === 'assistant',
          )
        : undefined,
    activityKey: `${group?.revision ?? ''}:${group?.runs.map((run) => `${run.participantId}:${run.status}`).join(',') ?? ''}`,
  });
  const quotes = useGroupQuotes(
    group,
    () => sendInFlight.current,
    () => editor.current?.focus(),
    () => {
      pending.current = null;
    },
  );
  const selection = useGroupSelection(
    text,
    quotes.items,
    recipients,
    members,
    props.surface === 'side',
  );
  const { publicText } = selection;
  const composerKey = JSON.stringify(composer.input);
  useEffect(() => {
    pending.current = null;
  }, [composerKey, selection.reference]);
  const continuation = useGroupProjectContinuation({
    groupId,
    draftKey: JSON.stringify([
      publicText,
      boundMentions,
      reply?.id,
      recipients,
      quotes.stale,
    ]),
    composer: composer.input,
    blocked: composer.blocked || quotes.stale,
    sending,
    onSend: sendInput,
  });
  const groupProject = useGroupProject({
    client,
    group,
    onSaved: (project, resumeSend) => {
      composer.refreshProject();
      if (resumeSend) continuation.ready(project);
    },
    onCancel: continuation.cancel,
  });
  const candidates = members.filter(
    (member) =>
      member.active &&
      member.id !== group?.viewerParticipantId &&
      member.name
        .toLocaleLowerCase()
        .includes((mention ?? '').toLocaleLowerCase()),
  );
  function selectMention(id: string) {
    const member = members.find((member) => member.id === id);
    if (!member) return;
    const next = insertMention(text, boundMentions, member);
    setMentions(next.mentions);
    draft.setComposerText(next.text);
    setMention(null);
    setMentionIndex(0);
    editor.current?.focus();
    pending.current = null;
  }
  function syncEditor(element: HTMLDivElement) {
    const parts = readComposerPartsFromElement(element, new Map());
    setMentions(editMentions(text, getComposerPlainText(parts), mentions));
    draft.commitComposerParts(parts);
    setMention(
      getComposerPlainText(parts).match(/(?:^|\s)@([^\s@]*)$/)?.[1] ?? null,
    );
    setMentionIndex(0);
    pending.current = null;
  }
  function replaceEditorSelection(value: string) {
    const selection =
      editor.current && getComposerSelectionOffsets(editor.current);
    if (!selection) return;
    const next =
      text.slice(0, selection.start) + value + text.slice(selection.end);
    setMentions(editMentions(text, next, mentions));
    draft.setComposerText(next, selection.start + value.length);
    setMention(next.match(/(?:^|\s)@([^\s@]*)$/)?.[1] ?? null);
    setMentionIndex(0);
    pending.current = null;
  }
  const fail = (reason: unknown) =>
    setError(reason instanceof Error ? reason.message : String(reason));
  const openResource = useGroupResourceNavigation({
    client,
    groupId,
    request: resourceRequest,
    consume: consumeResourceRequest,
    onError: () => fail(t('group.artifacts.unavailable')),
  });
  const openResourceCard = useGroupResourceCardActions(client, groupId);
  const headerActions = useGroupHeaderActions({
    options: props.options,
    group,
    membersOpen,
    artifactsOpen,
    onArtifacts: () => setArtifactsOpen(true),
    membersButton: (
      <Tooltip>
        <TooltipTrigger asChild>
          <ToolbarButton
            ref={membersTrigger}
            onClick={() => changeMembersOpen(!membersOpen)}
            aria-haspopup="dialog"
            aria-label={t('group.membersTitle')}
            aria-expanded={membersOpen}
          >
            <Users />
          </ToolbarButton>
        </TooltipTrigger>
        <TooltipContent side="bottom">{t('group.membersTitle')}</TooltipContent>
      </Tooltip>
    ),
    onMembers: () => changeMembersOpen(true),
    onLoadMore: () => void loadMore().catch(fail),
    onNavigateMessage: (id) => {
      nearEnd.current = false;
      document
        .getElementById(`group-message-${id}`)
        ?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    },
    onFocusComposer: () => editor.current?.focus(),
  });
  async function submit(event: FormEvent) {
    event.preventDefault();
    if (!group || !text.trim() || sending || composer.blocked || quotes.stale)
      return;
    if (publicText.length > 32000) {
      setError(t('group.quoteTooLong'));
      return;
    }
    if (hasUnboundMention(publicText, boundMentions)) {
      setError(t('group.selectMention'));
      return;
    }
    const base = {
      ...(composer.input ? { composer: composer.input } : {}),
      text: publicText,
      mentions: boundMentions,
      clientMessageId: pending.current?.clientMessageId ?? safeRandomUUID(),
    };
    const input: ChatGroupSendInput = {
      ...base,
      ...(reply ? { replyToMessageId: reply.id } : {}),
    };
    continuation.cancel();
    await sendInput(input);
  }
  async function sendInput(input: ChatGroupSendInput) {
    if (!group || sendInFlight.current) return;
    sendInFlight.current = true;
    pending.current = input;
    setSending(true);
    const cancelSendTransition = sendTransition?.prepare(input.clientMessageId);
    try {
      await send(input);
      draft.setComposerText('');
      setMentions([]);
      quotes.clear();
      composer.afterSend();
      setReply(null);
      pending.current = null;
      nearEnd.current = true;
    } catch (reason) {
      cancelSendTransition?.();
      const required = getGroupProjectRequiredError(reason);
      if (required?.groupId === group.id) {
        setError(null);
        continuation.remember(input);
        groupProject.request(required.participantIds);
      } else {
        fail(reason);
      }
    } finally {
      sendInFlight.current = false;
      setSending(false);
    }
  }
  return {
    workbench:
      props.surface !== 'side'
        ? {
            title: groupTitle,
            running:
              sending ||
              !!group?.runs.some(
                (run) => run.status === 'busy' || run.status === 'pausing',
              ),
            error: Boolean(error),
            attentionKey:
              group?.interactions
                ?.map((item) => item.id)
                .sort()
                .join(':') || undefined,
          }
        : undefined,
    layout: {
      viewportRef: viewport,
      className: props.className,
      overlay: headerVisible ? (
        <AssistantSummaryDialog
          presence={presence}
          summary={headerActions.summaryProps}
          title={t('group.details')}
          closeLabel={t('group.closeDetails')}
        >
          <div className="flex items-center justify-between gap-3 border-b px-5 pb-4">
            <span className="min-w-0 truncate text-sm text-muted-foreground">
              {members
                .filter((member) => member.active)
                .map((member) => member.name)
                .join(' · ')}
            </span>
            <Button
              variant="outline"
              size="sm"
              onClick={() => {
                setDetailsOpen(false);
                changeMembersOpen(true);
              }}
            >
              <Users className="size-4" />
              {t('group.membersTitle')}
            </Button>
          </div>
        </AssistantSummaryDialog>
      ) : undefined,
      conversationKind: 'group',
      enabled: false,
      dropTitle: t('chat.dropFilesTitle'),
      dropHint: t('chat.dropFilesHint'),
      onFiles: () => false,
      onScroll: (event) => {
        const element = event.currentTarget;
        if (isTranscriptHidden(element)) return;
        readingPosition.current = element.scrollTop;
        nearEnd.current =
          element.scrollHeight - element.scrollTop - element.clientHeight < 100;
      },
    },
    header: {
      visible: headerVisible,
      characterPresentation,
      showIdentity: props.options?.header?.identity?.enabled === true,
      style: { maxWidth: props.options?.layout?.maxWidth ?? 960 },
      avatar: (
        <button
          type="button"
          className="rounded-md outline-offset-4"
          aria-label={t('group.details')}
          aria-haspopup="dialog"
          aria-expanded={detailsOpen}
          onClick={() => setDetailsOpen(true)}
        >
          <GroupAvatar members={members} />
        </button>
      ),
      title: groupTitle,
      subtitle: (
        <p className="text-xs text-muted-foreground" role="status">
          {groupStatus}
        </p>
      ),
      actions: headerActions.actions,
    },
    headerPresence: characterPresentation ? (
      <AssistantPresence {...presence} />
    ) : undefined,
    transcript: {
      chatColumnStyle: { maxWidth: props.options?.layout?.maxWidth ?? 960 },
      before: (
        <>
          {group?.hasMore && (
            <Button variant="ghost" onClick={() => void loadMore().catch(fail)}>
              {t('group.loadMore')}
            </Button>
          )}
        </>
      ),
      empty:
        (group &&
          group.messages.length === 0 &&
          Object.keys(state.live).length === 0 && (
            <div className="flex min-h-64 flex-col items-center justify-center px-6 text-center">
              <Users
                className="mb-4 size-8 text-muted-foreground"
                strokeWidth={1.4}
              />
              <h3 className="text-base font-medium">{group.title}</h3>
              <p className="mt-2 max-w-xs text-sm leading-6 text-muted-foreground">
                {t('group.emptyHint')}
              </p>
              <Button
                variant="outline"
                size="sm"
                className="mt-4"
                onClick={() => changeMembersOpen(true)}
              >
                <Users className="size-3.5" />
                {t('group.invite')}
              </Button>
            </div>
          )) ||
        undefined,
      messageList: group
        ? getGroupMessageListProps({
            t,
            group: group,
            live: state.live,
            client: client,
            onError: fail,
            onOpenResourceCard: openResourceCard,
            recordActions: {
              group,
              execute: (request, options) =>
                client.resourceCards.execute(request, options),
              append: (content) => {
                const prefix = text.trim() ? text + '\n' : '';
                draft.setComposerText(prefix + '「' + content + '」 ');
                editor.current?.focus();
                pending.current = null;
              },
            },
            onOpenResource: workbench.openResource ? openResource : undefined,
            onOpenRuntime: workbench.openGroupAssistant
              ? (messageId, participantId) =>
                  workbench.openGroupAssistant?.({ messageId, participantId })
              : undefined,
            onReply: (message) => {
              setReply(message);
              selectMention(message.communication.senderId);
              pending.current = null;
              editor.current?.focus();
            },
          })
        : { messages: [] },
      after: group && (
        <GroupRunStatus group={group} client={client} onError={fail} />
      ),
    },
    composerBefore: (
      <>
        {groupProject.error}
        {group && (
          <div className="contents" data-chat-auxiliary="">
            <GroupInteractions client={client} group={group} onError={fail} />
          </div>
        )}
        {error && (
          <div
            role="alert"
            className="flex items-center justify-between gap-2 px-4 py-2 text-sm text-destructive"
          >
            <span>{error}</span>
            <button
              onClick={() => setError(null)}
              aria-label={t('group.dismiss')}
            >
              <X className="size-4" />
            </button>
          </div>
        )}
      </>
    ),
    composer: {
      ...composer.controls,
      context: { ...composer.controls.context, project: groupProject.selector },
      onSubmit: (event) => void submit(event),
      style: getSurfaceThemeStyle(theme),
      leadingActions: (
        <div className="pointer-events-auto min-w-0">
          <Popover open={recipientOpen} onOpenChange={setRecipientOpen}>
            <PopoverTrigger asChild>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                disabled={!group}
                className="max-w-full gap-1.5 px-2 text-muted-foreground"
                aria-label={t('group.sendTo')}
              >
                <AtSign className="size-4 shrink-0" />
                <span className="truncate">
                  {recipients.length
                    ? recipients.map(memberName).join(', ')
                    : t('group.primaryAssistant')}
                </span>
              </Button>
            </PopoverTrigger>
            <PopoverContent align="start" side="top" className="w-64 p-2">
              <p className="px-2 py-1.5 text-xs text-muted-foreground">
                {t('group.sendTo')}
              </p>
              <div className="max-h-56 overflow-auto">
                {members
                  .filter(
                    (member) =>
                      member.active && member.id !== group?.viewerParticipantId,
                  )
                  .map((member) => (
                    <button
                      key={member.id}
                      type="button"
                      className="flex w-full items-center justify-between gap-2 rounded-md px-2 py-2 text-left text-sm hover:bg-muted"
                      onClick={() => {
                        selectMention(member.id);
                        setRecipientOpen(false);
                        pending.current = null;
                      }}
                    >
                      <span className="flex min-w-0 items-center gap-2">
                        <ChatkitAvatar
                          label={member.name}
                          avatar={normalizeChatkitAvatar(member.avatar)}
                          className="size-6 shrink-0"
                        />
                        <span className="truncate">@{member.name}</span>
                      </span>
                      <span className="shrink-0 whitespace-nowrap text-xs text-muted-foreground">
                        {t(`group.kind.${member.kind}`)}
                      </span>
                    </button>
                  ))}
              </div>
            </PopoverContent>
          </Popover>
        </div>
      ),
      send: {
        disabled:
          !group || !text.trim() || sending || composer.blocked || quotes.stale,
        sendLabel: t('group.send'),
      },
      beforeEditor: (
        <>
          {selection.content}
          {quotes.content}
          {(quotes.items.length > 0 || selection.reference) &&
            !quotes.stale && (
              <div
                className="mb-2 flex max-w-full flex-wrap gap-1"
                role="group"
                aria-label={t('group.sendTo')}
              >
                {members
                  .filter(
                    (member) =>
                      member.active &&
                      member.kind === 'assistant' &&
                      member.id !== primary?.id,
                  )
                  .slice(0, 4)
                  .map((member) => {
                    const selected = boundMentions.some(
                      (m) => m.participantId === member.id,
                    );
                    return (
                      <Button
                        key={member.id}
                        type="button"
                        variant="outline"
                        size="sm"
                        title={member.name}
                        disabled={sending || selected}
                        className="max-w-40 text-xs"
                        onClick={() => selectMention(member.id)}
                      >
                        <span className="truncate">@{member.name}</span>
                      </Button>
                    );
                  })}
              </div>
            )}
          {composer.attachments}
          {reply && (
            <div className="mb-2 flex items-center justify-between gap-2 border-l-2 border-border px-2 py-1 text-xs text-muted-foreground">
              <span className="min-w-0 truncate">
                {t('group.replying', {
                  name: memberName(reply.communication.senderId),
                })}
              </span>
              <button
                type="button"
                onClick={() => {
                  setReply(null);
                  pending.current = null;
                }}
                aria-label={t('group.cancelReply')}
              >
                <X className="size-3.5" />
              </button>
            </div>
          )}
          {mention !== null && (
            <div
              role="listbox"
              id="group-mentions"
              aria-label={t('group.mentions')}
              className="absolute inset-x-0 bottom-full z-20 mb-2 max-h-64 overflow-auto rounded-xl border bg-popover p-2 text-popover-foreground shadow-lg"
            >
              <p className="px-2 py-1.5 text-xs text-muted-foreground">
                {t('group.mentions')}
              </p>
              {candidates.map((member, index) => (
                <button
                  type="button"
                  role="option"
                  id={`group-mention-${member.id}`}
                  aria-selected={index === mentionIndex}
                  key={member.id}
                  className={cn(
                    'flex w-full items-center justify-between gap-3 rounded-lg px-3 py-2.5 text-left text-sm hover:bg-muted',
                    index === mentionIndex && 'bg-muted',
                  )}
                  onMouseDown={(event) => event.preventDefault()}
                  onClick={() => selectMention(member.id)}
                >
                  <span className="flex min-w-0 items-center gap-2">
                    <ChatkitAvatar
                      label={member.name}
                      avatar={normalizeChatkitAvatar(member.avatar)}
                      className="size-6 shrink-0"
                    />
                    <span className="truncate">@{member.name}</span>
                  </span>
                  <span className="text-xs text-muted-foreground">
                    {t(`group.kind.${member.kind}`)}
                  </span>
                </button>
              ))}
              {!candidates.length && (
                <p className="p-3 text-sm text-muted-foreground">
                  {t('group.noMembers')}
                </p>
              )}
            </div>
          )}
        </>
      ),
      editor: {
        inputRef: editor,
        inline: composer.inline,
        hasInline: composer.hasInline,
        value: text,
        version: draft.composerDomVersion,
        focus: draft.focusComposerAt,
        'aria-label': t('group.composer'),
        placeholder: t('group.placeholder'),
        disabled: !group || sending,
        'aria-controls': mention !== null ? 'group-mentions' : undefined,
        'aria-activedescendant':
          mention !== null && candidates[mentionIndex]
            ? `group-mention-${candidates[mentionIndex].id}`
            : undefined,
        onCompositionStart: () => {
          draft.isComposerComposingRef.current = true;
        },
        onCompositionEnd: () => {
          draft.isComposerComposingRef.current = false;
        },
        onKeyDown: (event) => {
          if (
            draft.isComposerComposingRef.current ||
            event.nativeEvent.isComposing ||
            event.keyCode === 229
          )
            return;
          if (event.key === 'Escape') {
            setMention(null);
            return;
          }
          if (mention !== null && candidates.length) {
            if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
              event.preventDefault();
              setMentionIndex(
                (index) =>
                  (index +
                    (event.key === 'ArrowDown' ? 1 : -1) +
                    candidates.length) %
                  candidates.length,
              );
              return;
            }
            if (event.key === 'Enter' || event.key === 'Tab') {
              event.preventDefault();
              selectMention(candidates[mentionIndex]?.id ?? candidates[0].id);
              return;
            }
          }
          if (event.key === 'Enter' && event.shiftKey) {
            event.preventDefault();
            replaceEditorSelection('\n');
            return;
          }
          if (event.key === 'Enter' && !event.shiftKey) {
            event.preventDefault();
            void submit(event);
          }
        },
        onInput: (event) => {
          syncEditor(event.currentTarget);
        },
        onPaste: (event) => {
          event.preventDefault();
          // Public group messages are text-only; never paste hidden HTML/resources.
          replaceEditorSelection(event.clipboardData.getData('text/plain'));
        },
        children: (
          <>
            {draft.renderedComposerParts.map((part, index) =>
              part.type === 'text' ? (
                <Fragment key={index}>{part.text}</Fragment>
              ) : null,
            )}
          </>
        ),
      },
    },
    footer: (
      <>
        {groupProject.dialog}
        {headerActions.footer}
        {artifactsOpen && group && (
          <GroupArtifacts
            key={group.id}
            client={client}
            group={group}
            onOpen={(reference) => {
              void openResource({
                resource: { kind: 'group-reference', id: reference.id },
                projectId: reference.runtimeProjectId,
                title: reference.title,
              });
              setArtifactsOpen(false);
            }}
            onRemove={(reference) =>
              workbench.closePresentation?.(
                groupArtifactTabKey(group.id, reference.id),
              )
            }
            onClose={() => {
              setArtifactsOpen(false);
              editor.current?.focus();
            }}
          />
        )}
        <Dialog open={membersOpen} onOpenChange={changeMembersOpen}>
          <DialogContent
            onCloseAutoFocus={(event) => {
              event.preventDefault();
              (membersOpener.current?.isConnected &&
              !membersOpener.current.closest('[inert]')
                ? membersOpener.current
                : membersTrigger.current
              )?.focus();
            }}
          >
            <DialogHeader>
              <DialogTitle>{t('group.membersTitle')}</DialogTitle>
              <DialogDescription>{group?.title}</DialogDescription>
            </DialogHeader>
            {group && (
              <GroupMembers client={client} group={group} onError={fail} />
            )}
          </DialogContent>
        </Dialog>
      </>
    ),
  };
}
