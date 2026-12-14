import { Check, X } from '@xpert-ai/chatkit-primitives/components/ui/icons';
import { Card } from '../../components/ui/card';
import { Button } from '../../components/ui/button';
import { useChatkitTranslation } from '../../i18n/useChatkitTranslation';
import type { CompletedTurn } from './useCompletedTurn';
import { useCompletionNoticeMotion } from './useCompletionNoticeMotion';

export function CompletedTurnNotice({
  title,
  completion,
  onOpen,
  onDismiss,
}: {
  title: string;
  completion: CompletedTurn;
  onOpen: () => void;
  onDismiss: () => void;
}) {
  const { t } = useChatkitTranslation();
  const { ref, present } = useCompletionNoticeMotion();
  return (
    <div
      ref={ref}
      className="chatkit-floating-chat-completion-motion"
      inert={!present}
      aria-hidden={!present}
    >
      <Card
        role="status"
        aria-label={t('workbench.floatingChat.completed')}
        data-testid="floating-chat-completion"
        className="chatkit-floating-chat-completion"
      >
        <Button
          variant="ghost"
          className="chatkit-floating-chat-completion-open"
          aria-label={t('workbench.floatingChat.viewCompletedReply', { title })}
          onClick={onOpen}
        >
          <span className="flex min-w-0 items-center gap-[var(--density-gap)] font-semibold">
            <span
              className="chatkit-floating-chat-completion-icon"
              aria-hidden="true"
            >
              <Check />
            </span>
            <span className="truncate">{title}</span>
          </span>
          <span className="mt-[calc(var(--density-gap)*0.5)] block truncate font-normal text-muted-foreground">
            {completion.summary ||
              t('workbench.floatingChat.completedReplyFallback')}
          </span>
        </Button>
        <Button
          variant="outline"
          size="icon-xs"
          className="chatkit-floating-chat-completion-close"
          aria-label={t('workbench.floatingChat.dismissCompletion')}
          onClick={onDismiss}
        >
          <X />
        </Button>
      </Card>
    </div>
  );
}
