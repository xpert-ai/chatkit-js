import * as React from 'react';
import {
  MessageCircleQuestion,
  Pencil,
  X,
} from '@xpert-ai/chatkit-primitives/components/ui/icons';
import { Button } from '../ui/button';
import {
  InputGroup,
  InputGroupAddon,
  InputGroupTextarea,
} from '../ui/input-group';
import { useTheme } from '../../providers/Theme';
import { useChatkitTranslation } from '../../i18n/useChatkitTranslation';

const iconClass = 'size-4 shrink-0';

export function QuestionCardHeader({ onDismiss }: { onDismiss?: () => void }) {
  const { t } = useChatkitTranslation();
  return (
    <div
      data-slot="question-card-header"
      className="mb-[var(--density-gap,0.5rem)] flex items-center justify-between gap-3"
    >
      <div className="flex items-center gap-[var(--density-gap,0.5rem)] text-base text-muted-foreground">
        <MessageCircleQuestion className={iconClass} aria-hidden="true" />
        <span>{t('composer.requestUserInput.question')}</span>
      </div>
      {onDismiss && (
        <Button
          type="button"
          onClick={onDismiss}
          aria-label={t('composer.requestUserInput.close')}
          variant="ghost"
          size="icon"
          className="text-muted-foreground"
        >
          <X className={iconClass} aria-hidden="true" />
        </Button>
      )}
    </div>
  );
}

export function QuestionCardFooter({
  inputRef,
  value,
  onChange,
  onFocus,
  onDismiss,
  onSubmit,
  canSubmit,
  isLastQuestion,
}: {
  inputRef: React.RefObject<HTMLInputElement | HTMLTextAreaElement | null>;
  value: string;
  onChange: (value: string) => void;
  onFocus: () => void;
  onDismiss?: () => void;
  onSubmit: () => void;
  canSubmit: boolean;
  isLastQuestion: boolean;
}) {
  const { t } = useChatkitTranslation();
  const { theme } = useTheme();
  React.useLayoutEffect(() => {
    const input = inputRef.current;
    if (!(input instanceof HTMLTextAreaElement)) return;
    input.style.height = 'auto';
    input.style.height = `${input.scrollHeight}px`;
  }, [inputRef, value, theme.density, theme.typography?.baseSize]);

  return (
    <div
      data-slot="question-card-footer"
      className="mt-[var(--density-gap,0.5rem)] flex flex-wrap items-end gap-[var(--density-gap,0.5rem)]"
    >
      <InputGroup className="min-w-40 flex-1 self-center">
        <InputGroupAddon>
          <Pencil aria-hidden="true" />
        </InputGroupAddon>
        <InputGroupTextarea
          ref={(element) => {
            inputRef.current = element;
          }}
          rows={1}
          value={value}
          onChange={(event) => onChange(event.target.value)}
          onFocus={onFocus}
          aria-label={t('composer.requestUserInput.answerPlaceholder')}
          placeholder={t('composer.requestUserInput.answerPlaceholder')}
          className="max-h-32"
        />
      </InputGroup>
      <div className="ml-auto flex shrink-0 items-center gap-[var(--density-gap,0.5rem)]">
        {onDismiss && (
          <Button type="button" onClick={onDismiss} variant="outline">
            {t('composer.requestUserInput.skip')}
          </Button>
        )}
        <Button type="button" onClick={onSubmit} disabled={!canSubmit}>
          {t(
            isLastQuestion
              ? 'composer.requestUserInput.send'
              : 'composer.requestUserInput.continue',
          )}
        </Button>
      </div>
    </div>
  );
}
