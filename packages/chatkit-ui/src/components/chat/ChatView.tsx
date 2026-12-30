import { ChatLayout, ChatComposerDock } from './ChatLayout';
import { ChatHeader } from './header/ChatHeader';
import { ChatTranscript } from './messages/ChatTranscript';
import { ChatComposerForm } from './composer/ChatComposerForm';
import { ArrowUp } from '@xpert-ai/chatkit-primitives/components/ui/icons';
import { ComposerSurface } from './composer/ComposerSurface';
import { ToolbarButton } from '../ui/toolbar-button';
import { useChatkitTranslation } from '../../i18n/useChatkitTranslation';
import type { ChatViewModel, ReadonlyChatViewModel } from './ChatViewModel';
import {
  usePublishWorkbenchChat,
  useWorkbenchChat,
} from '../../workbench/floating-chat/context';

export function ChatView({
  view,
  surface,
}: {
  view: ChatViewModel | ReadonlyChatViewModel;
  surface?: 'main' | 'side';
}) {
  const live = view.readOnly ? undefined : view;
  const workbench = useWorkbenchChat();
  usePublishWorkbenchChat(
    surface !== 'side' && live?.workbench
      ? { ...live.workbench, conversationMenu: view.header.conversationMenu }
      : undefined,
  );
  const presentation =
    live && surface !== 'side' && workbench?.floating
      ? workbench.mode
      : undefined;
  const compact = presentation === 'compact' || presentation === 'minimized';
  const centeredStart =
    !view.readOnly && view.transcript.isInitialComposer && !compact;
  const transcript = view.readOnly ? (
    view.transcript
  ) : (
    <ChatTranscript {...view.transcript} hidden={compact} />
  );
  const composerDock = view.readOnly ? (
    <ReadonlyComposer />
  ) : (
    <ChatComposerDock
      initial={view.transcript.isInitialComposer}
      style={view.transcript.chatColumnStyle}
    >
      <ChatComposerForm
        {...view.composer}
        before={view.composerBefore}
        compact={
          presentation
            ? compact || !view.composer.floating
            : view.composer.compact
        }
      />
      {view.composerAfter}
    </ChatComposerDock>
  );
  return (
    <ChatLayout
      {...(view.readOnly
        ? { enabled: false, dropHint: '', dropTitle: '', onFiles: () => false }
        : view.layout)}
      presentation={presentation}
      scrollable={!view.readOnly && !centeredStart}
    >
      <div
        data-window-drag-scope=""
        hidden={!!presentation}
        className={
          view.header.characterPresentation
            ? 'pointer-events-none sticky top-0 z-10 grid w-full min-w-0 shrink-0 grid-cols-1'
            : 'contents'
        }
      >
        <ChatHeader {...view.header} />
        {live?.headerPresence}
      </div>
      {!compact && live?.navigation}
      <div
        data-slot="chatkit-empty-layout"
        className={
          centeredStart
            ? 'flex min-h-full flex-1 flex-col justify-center overflow-hidden'
            : 'contents'
        }
        style={centeredStart ? { marginTop: '-10rem' } : undefined}
      >
        {transcript}
        {!compact && live?.afterTranscript}
        {composerDock}
      </div>
      {live?.footer}
    </ChatLayout>
  );
}

// An inactive surface has no form, editor, file input or submit handler.
function ReadonlyComposer() {
  const { t } = useChatkitTranslation();
  const locked = t('workbench.publicHistory.locked');
  return (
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
  );
}
