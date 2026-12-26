import { ChatLayout, ChatComposerDock } from './ChatLayout';
import { ChatHeader } from './header/ChatHeader';
import { ChatTranscript } from './messages/ChatTranscript';
import { ChatComposerForm } from './composer/ChatComposerForm';
import type { ChatViewModel } from './ChatViewModel';
import {
  usePublishWorkbenchChat,
  useWorkbenchChat,
} from '../../workbench/floating-chat/context';

export function ChatView({
  view,
  surface,
}: {
  view: ChatViewModel;
  surface?: 'main' | 'side';
}) {
  const workbench = useWorkbenchChat();
  usePublishWorkbenchChat(
    surface !== 'side' && view.workbench
      ? { ...view.workbench, conversationMenu: view.header.conversationMenu }
      : undefined,
  );
  const presentation =
    surface !== 'side' && workbench?.floating ? workbench.mode : undefined;
  const compact = presentation === 'compact' || presentation === 'minimized';
  const centeredStart = view.transcript.isInitialComposer && !compact;
  const transcript = <ChatTranscript {...view.transcript} hidden={compact} />;
  const composerDock = (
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
      {...view.layout}
      presentation={presentation}
      scrollable={!centeredStart}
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
        {view.headerPresence}
      </div>
      {!compact && view.navigation}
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
        {!compact && view.afterTranscript}
        {composerDock}
      </div>
      {view.footer}
    </ChatLayout>
  );
}
