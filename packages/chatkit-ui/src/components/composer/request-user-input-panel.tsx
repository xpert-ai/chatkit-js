import * as React from 'react';
import {
  ArrowDown,
  ArrowUp,
  Check,
  ChevronLeft,
  ChevronRight,
  Info,
} from '@xpert-ai/chatkit-primitives/components/ui/icons';
import type {
  RequestUserInputAnswer,
  RequestUserInputQuestion,
  UserInputValues,
} from '@xpert-ai/chatkit-types';
import { isRequestUserInputForm } from '@xpert-ai/chatkit-types';
import { MarkdownContent } from '../thread/markdown-text';
import { Badge } from '../ui/badge';
import { Button } from '../ui/button';
import { UserInputFormPanel } from './user-input-form-panel';
import { QuestionCardHeader, QuestionCardFooter } from './question-card-chrome';

import type { PendingRequestUserInput } from '../../providers/Stream';
import { useChatkitTranslation } from '../../i18n/useChatkitTranslation';
import { cn } from '../../lib/utils';
import { useTheme } from '../../providers/Theme';
import { Tooltip, TooltipContent, TooltipTrigger } from '../ui/tooltip';

type AnswerDraft =
  | {
      type: 'option';
      optionIndex: number;
      otherText?: string;
    }
  | {
      type: 'other';
      otherText: string;
      optionIndex?: number;
    };

const emptyQuestions: RequestUserInputQuestion[] = [];

export type RequestUserInputPanelProps = {
  request: PendingRequestUserInput | null;
  onSubmit: (
    answers: RequestUserInputAnswer[] | UserInputValues,
    status?: 'submitted' | 'cancelled',
  ) => void;
  onDismiss?: () => void;
  attachToComposer?: boolean;
  className?: string;
};

function useQuestionDensity() {
  const { theme } = useTheme();
  return theme.density === 'compact'
    ? {
        title: 'text-[15px] leading-5',
        pager: 'gap-1.5 text-xs',
        pagerButton: 'h-6 w-6',
        pagerIcon: 'h-3.5 w-3.5',
      }
    : {
        title: 'text-base leading-5',
        pager: 'gap-2 text-sm',
        pagerButton: 'h-7 w-7',
        pagerIcon: 'h-4 w-4',
      };
}

function parseRecommendedLabel(label: string) {
  const recommendedPattern = /\s*(?:\((?:recommended)\)|（推荐）)\s*$/i;
  return {
    label: label.replace(recommendedPattern, '').trim() || label,
    recommended: recommendedPattern.test(label),
  };
}

function getAnswerForQuestion(
  question: RequestUserInputQuestion,
  draft: AnswerDraft | undefined,
): RequestUserInputAnswer | null {
  if (!draft) return null;

  if (draft.type === 'other') {
    const value = draft.otherText.trim();
    if (!value) return null;

    return {
      id: question.id,
      question: question.question,
      type: 'other',
      value,
    };
  }

  const option = question.options[draft.optionIndex];
  if (!option) return null;

  return {
    id: question.id,
    question: question.question,
    type: 'option',
    value: option.label,
    label: option.label,
    description: option.description,
  };
}

function getSelectedChoiceIndex(
  question: RequestUserInputQuestion,
  draft: AnswerDraft | undefined,
) {
  if (!draft) return -1;
  if (draft.type === 'other') return question.options.length;
  return draft.optionIndex;
}

export function RequestUserInputPanel({
  request,
  onSubmit,
  onDismiss,
  ...props
}: RequestUserInputPanelProps) {
  if (request && isRequestUserInputForm(request.params)) {
    return (
      <UserInputFormPanel
        key={request.id}
        form={request.params}
        onSubmit={onSubmit}
        onCancel={onDismiss}
        {...props}
      />
    );
  }
  return (
    <QuestionRequestUserInputPanel
      request={request}
      onSubmit={onSubmit}
      onDismiss={onDismiss}
      {...props}
    />
  );
}

function QuestionRequestUserInputPanel({
  request,
  onSubmit,
  onDismiss,
  attachToComposer = true,
  className,
}: RequestUserInputPanelProps) {
  const { t } = useChatkitTranslation();
  const density = useQuestionDensity();
  const [drafts, setDrafts] = React.useState<Record<string, AnswerDraft>>({});
  const [currentQuestionIndex, setCurrentQuestionIndex] = React.useState(0);
  const otherInputRef = React.useRef<
    HTMLInputElement | HTMLTextAreaElement | null
  >(null);
  const questions = request?.params.questions ?? emptyQuestions;

  React.useEffect(() => {
    setDrafts({});
    setCurrentQuestionIndex(0);
  }, [request?.id]);

  React.useEffect(() => {
    if (questions.length === 0) return;
    setCurrentQuestionIndex((index) =>
      Math.min(Math.max(index, 0), questions.length - 1),
    );
  }, [questions.length]);

  const setQuestionDraft = React.useCallback(
    (questionId: string, draft: AnswerDraft) => {
      setDrafts((previous) => ({
        ...previous,
        [questionId]: draft,
      }));
    },
    [],
  );

  const focusOtherInput = React.useCallback(() => {
    window.setTimeout(() => otherInputRef.current?.focus(), 0);
  }, []);

  const selectOption = React.useCallback(
    (question: RequestUserInputQuestion, optionIndex: number) => {
      const previousDraft = drafts[question.id];
      setQuestionDraft(question.id, {
        type: 'option',
        optionIndex,
        otherText: previousDraft?.otherText ?? '',
      });
    },
    [drafts, setQuestionDraft],
  );

  const selectOther = React.useCallback(
    (question: RequestUserInputQuestion, otherText?: string) => {
      const previousDraft = drafts[question.id];
      setQuestionDraft(question.id, {
        type: 'other',
        otherText:
          otherText ??
          (previousDraft?.type === 'other'
            ? previousDraft.otherText
            : previousDraft?.otherText) ??
          '',
      });
      focusOtherInput();
    },
    [drafts, focusOtherInput, setQuestionDraft],
  );

  const goToQuestion = React.useCallback(
    (index: number) => {
      if (questions.length === 0) return;
      setCurrentQuestionIndex(
        Math.min(Math.max(index, 0), questions.length - 1),
      );
    },
    [questions.length],
  );

  const answers = React.useMemo(
    () =>
      questions
        .map((question) => getAnswerForQuestion(question, drafts[question.id]))
        .filter((answer): answer is RequestUserInputAnswer => Boolean(answer)),
    [drafts, questions],
  );
  const canSubmit = answers.length === questions.length;
  const currentQuestion = questions[currentQuestionIndex] ?? null;
  const currentDraft = currentQuestion ? drafts[currentQuestion.id] : undefined;
  const currentAnswer = currentQuestion
    ? getAnswerForQuestion(currentQuestion, currentDraft)
    : null;
  const isLastQuestion = currentQuestionIndex === questions.length - 1;

  const buildAnswersFromDrafts = React.useCallback(
    (nextDrafts: Record<string, AnswerDraft>) =>
      questions
        .map((question) =>
          getAnswerForQuestion(question, nextDrafts[question.id]),
        )
        .filter((answer): answer is RequestUserInputAnswer => Boolean(answer)),
    [questions],
  );

  const submitOrFocusFirstMissing = React.useCallback(
    (nextDrafts: Record<string, AnswerDraft>) => {
      const nextAnswers = buildAnswersFromDrafts(nextDrafts);
      if (nextAnswers.length === questions.length) {
        onSubmit(nextAnswers);
        return;
      }

      const firstMissingIndex = questions.findIndex(
        (question) => !getAnswerForQuestion(question, nextDrafts[question.id]),
      );
      if (firstMissingIndex >= 0) {
        goToQuestion(firstMissingIndex);
      }
    },
    [buildAnswersFromDrafts, goToQuestion, onSubmit, questions],
  );

  const activateOption = React.useCallback(
    (question: RequestUserInputQuestion, optionIndex: number) => {
      const previousDraft = drafts[question.id];
      const nextDrafts = {
        ...drafts,
        [question.id]: {
          type: 'option' as const,
          optionIndex,
          otherText: previousDraft?.otherText ?? '',
        },
      };
      setDrafts(nextDrafts);

      if (isLastQuestion) {
        submitOrFocusFirstMissing(nextDrafts);
        return;
      }

      goToQuestion(currentQuestionIndex + 1);
    },
    [
      currentQuestionIndex,
      drafts,
      goToQuestion,
      isLastQuestion,
      submitOrFocusFirstMissing,
    ],
  );

  const chooseChoiceByIndex = React.useCallback(
    (choiceIndex: number) => {
      if (!currentQuestion) return;
      if (choiceIndex < 0) return;
      if (choiceIndex < currentQuestion.options.length) {
        selectOption(currentQuestion, choiceIndex);
        return;
      }
      if (choiceIndex === currentQuestion.options.length) {
        selectOther(currentQuestion);
      }
    },
    [currentQuestion, selectOption, selectOther],
  );

  const moveCurrentChoice = React.useCallback(
    (direction: 1 | -1) => {
      if (!currentQuestion) return;
      const choiceCount = currentQuestion.options.length + 1;
      const currentIndex = getSelectedChoiceIndex(
        currentQuestion,
        currentDraft,
      );
      const nextIndex =
        currentIndex === -1
          ? direction === 1
            ? 0
            : choiceCount - 1
          : (currentIndex + direction + choiceCount) % choiceCount;
      chooseChoiceByIndex(nextIndex);
    },
    [chooseChoiceByIndex, currentDraft, currentQuestion],
  );

  const handleContinue = React.useCallback(() => {
    if (!currentAnswer) return;

    if (!isLastQuestion) {
      goToQuestion(currentQuestionIndex + 1);
      return;
    }

    if (canSubmit) {
      onSubmit(answers);
      return;
    }

    const firstMissingIndex = questions.findIndex(
      (question) => !getAnswerForQuestion(question, drafts[question.id]),
    );
    if (firstMissingIndex >= 0) {
      goToQuestion(firstMissingIndex);
    }
  }, [
    answers,
    canSubmit,
    currentAnswer,
    currentQuestionIndex,
    drafts,
    goToQuestion,
    isLastQuestion,
    onSubmit,
    questions,
  ]);

  React.useEffect(() => {
    if (!request) return;

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.isComposing) return;

      const target = event.target instanceof HTMLElement ? event.target : null;
      const targetTag = target?.tagName;
      const isTypingTarget =
        target?.isContentEditable ||
        targetTag === 'INPUT' ||
        targetTag === 'TEXTAREA' ||
        targetTag === 'SELECT';

      if (event.key === 'Escape' || event.key === 'Esc') {
        if (onDismiss) {
          event.preventDefault();
          onDismiss();
        }
        return;
      }

      if (target?.closest('a, button')) return;
      if (isTypingTarget && event.key !== 'Enter') {
        return;
      }
      if (targetTag === 'TEXTAREA' && !(event.ctrlKey || event.metaKey)) return;

      if (event.key === 'Enter') {
        event.preventDefault();
        handleContinue();
        return;
      }

      if (event.key === 'ArrowLeft') {
        event.preventDefault();
        goToQuestion(currentQuestionIndex - 1);
        return;
      }

      if (event.key === 'ArrowRight') {
        event.preventDefault();
        goToQuestion(currentQuestionIndex + 1);
        return;
      }

      if (event.key === 'ArrowUp') {
        event.preventDefault();
        moveCurrentChoice(-1);
        return;
      }

      if (event.key === 'ArrowDown') {
        event.preventDefault();
        moveCurrentChoice(1);
        return;
      }

      if (/^[1-9]$/.test(event.key)) {
        const choiceIndex = Number(event.key) - 1;
        if (
          currentQuestion &&
          choiceIndex < currentQuestion.options.length + 1
        ) {
          event.preventDefault();
          chooseChoiceByIndex(choiceIndex);
        }
      }
    };

    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [
    chooseChoiceByIndex,
    currentQuestion,
    currentQuestionIndex,
    goToQuestion,
    handleContinue,
    moveCurrentChoice,
    onDismiss,
    request,
  ]);

  if (!request || !currentQuestion) {
    return null;
  }

  const handleOtherTextChange = (value: string) => {
    setDrafts((previous) => ({
      ...previous,
      [currentQuestion.id]: {
        type: 'other',
        otherText: value,
      },
    }));
  };
  const otherText = currentDraft?.otherText ?? '';

  return (
    <section
      aria-label={t('composer.requestUserInput.title')}
      aria-live="polite"
      className={cn(
        'mx-2 rounded-chat-panel border border-border bg-background/95 p-[var(--density-padding,1rem)] shadow-sm',
        attachToComposer && 'border-b-0 rounded-b-none',
        className,
      )}
    >
      <QuestionCardHeader onDismiss={onDismiss} />
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0 flex-1">
          <div
            data-slot="request-user-input-question"
            className={cn(
              'markdown-content max-h-[45vh] overflow-auto break-words text-foreground [&_h1]:text-xl [&_h2]:text-lg [&_h3]:text-base [&_p]:my-3 [&_p:first-child]:mt-0 [&_p:last-child]:mb-0',
              density.title,
              'leading-relaxed [&_p]:my-[var(--density-gap,0.5rem)] [&_p]:leading-relaxed [&_ul]:my-[var(--density-gap,0.5rem)] [&_ol]:my-[var(--density-gap,0.5rem)] [&_li]:mt-[calc(0.25rem*var(--chat-density-scale,1))] [&_li]:leading-relaxed',
            )}
          >
            <MarkdownContent>{currentQuestion.question}</MarkdownContent>
          </div>
        </div>

        {questions.length > 1 ? (
          <div
            className={cn(
              'flex shrink-0 items-center font-medium text-muted-foreground',
              density.pager,
            )}
          >
            <Button
              type="button"
              variant="ghost"
              size="icon"
              onClick={() => goToQuestion(currentQuestionIndex - 1)}
              disabled={currentQuestionIndex === 0}
              className={cn(
                'inline-flex items-center justify-center rounded-full hover:bg-muted disabled:pointer-events-none disabled:opacity-35',
                density.pagerButton,
              )}
              aria-label={t('composer.requestUserInput.previousQuestion')}
            >
              <ChevronLeft className={density.pagerIcon} />
            </Button>
            <span className="min-w-12 text-center">
              {t('composer.requestUserInput.questionProgress', {
                current: currentQuestionIndex + 1,
                total: questions.length,
              })}
            </span>
            <Button
              type="button"
              variant="ghost"
              size="icon"
              onClick={() => goToQuestion(currentQuestionIndex + 1)}
              disabled={currentQuestionIndex === questions.length - 1}
              className={cn(
                'inline-flex items-center justify-center rounded-full hover:bg-muted disabled:pointer-events-none disabled:opacity-35',
                density.pagerButton,
              )}
              aria-label={t('composer.requestUserInput.nextQuestion')}
            >
              <ChevronRight className={density.pagerIcon} />
            </Button>
          </div>
        ) : null}
      </div>

      <div className="mt-[var(--density-gap,0.5rem)] space-y-[calc(0.25rem*var(--chat-density-scale,1))]">
        {currentQuestion.options.map((option, optionIndex) => {
          const selected =
            currentDraft?.type === 'option' &&
            currentDraft.optionIndex === optionIndex;
          const parsedLabel = parseRecommendedLabel(option.label);

          return (
            <Button
              asChild
              variant="ghost"
              key={`${currentQuestion.id}-${optionIndex}`}
              className={cn(
                'grid cursor-pointer items-center text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
                'w-full grid-cols-[auto_minmax(0,1fr)_auto] whitespace-normal rounded-chat-item',
                selected
                  ? 'bg-muted text-foreground'
                  : 'text-foreground/90 hover:bg-muted/55',
              )}
            >
              <div
                role="button"
                tabIndex={0}
                onClick={() => activateOption(currentQuestion, optionIndex)}
                onKeyDown={(event) => {
                  if (event.key === 'Enter' || event.key === ' ') {
                    event.preventDefault();
                    event.stopPropagation();
                    activateOption(currentQuestion, optionIndex);
                  }
                }}
                aria-pressed={selected}
                aria-label={`${optionIndex + 1}. ${option.label}`}
              >
                <Badge variant="keycap" data-slot="question-card-option-number">
                  {optionIndex + 1}
                </Badge>
                <span className="min-w-0">
                  <span className="inline min-w-0 text-sm font-semibold leading-5">
                    {parsedLabel.label}
                  </span>
                  {parsedLabel.recommended ? (
                    <span className="ml-1.5 inline-flex items-center gap-1 text-sm font-semibold text-primary">
                      <Check className="h-3.5 w-3.5" />(
                      {t('composer.requestUserInput.recommended')})
                    </span>
                  ) : null}
                  {option.description ? (
                    <Tooltip>
                      <TooltipTrigger asChild>
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon-xs"
                          data-slot="request-user-input-option-info"
                          onClick={(event) => event.stopPropagation()}
                          onKeyDown={(event) => event.stopPropagation()}
                          title={option.description}
                          className="ml-1.5 align-middle text-muted-foreground"
                          aria-label={t(
                            'composer.requestUserInput.optionInfo',
                            {
                              label: parsedLabel.label,
                            },
                          )}
                        >
                          <Info className="h-3.5 w-3.5" />
                        </Button>
                      </TooltipTrigger>
                      <TooltipContent
                        side="top"
                        sideOffset={6}
                        className="max-w-72 text-left leading-5"
                      >
                        {option.description}
                      </TooltipContent>
                    </Tooltip>
                  ) : null}
                </span>

                <span className="flex items-center justify-end text-muted-foreground">
                  {selected ? (
                    <span
                      data-slot="request-user-input-option-keyboard-hint"
                      aria-hidden="true"
                      className="flex items-center gap-0.5"
                    >
                      <ArrowUp className="h-4 w-4 opacity-45" />
                      <ArrowDown className="h-4 w-4 opacity-45" />
                    </span>
                  ) : null}
                </span>
              </div>
            </Button>
          );
        })}
      </div>

      <QuestionCardFooter
        inputRef={otherInputRef}
        value={otherText}
        onChange={handleOtherTextChange}
        onFocus={() => selectOther(currentQuestion, otherText)}
        onDismiss={onDismiss}
        onSubmit={handleContinue}
        canSubmit={!!currentAnswer}
        isLastQuestion={isLastQuestion}
      />
    </section>
  );
}

export default RequestUserInputPanel;
