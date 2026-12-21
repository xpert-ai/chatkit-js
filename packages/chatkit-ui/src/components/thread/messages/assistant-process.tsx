import * as React from 'react';
import {
  ChevronRight,
  Loader2,
} from '@xpert-ai/chatkit-primitives/components/ui/icons';
import { useChatkitTranslation } from '../../../i18n/useChatkitTranslation';
import { cn } from '../../../lib/utils';
import { AnimatedDisclosure } from '../../ui/animated-disclosure';

export function AssistantProcess({
  enabled = true,
  renderContent,
  process,
  replySource,
  children,
  running,
  forceExpanded,
  durationMs,
}: {
  process: React.ReactNode;
  replySource?: React.ReactNode;
  children?: React.ReactNode;
  enabled?: boolean;
  renderContent?: (expanded: boolean) => React.ReactNode;
  running: boolean;
  forceExpanded: boolean;
  durationMs?: number;
}) {
  const { t } = useChatkitTranslation();
  const [userExpanded, setUserExpanded] = React.useState<boolean | null>(null);
  const expanded = forceExpanded || (userExpanded ?? running);
  const contentId = React.useId();
  const seconds =
    durationMs === undefined ? null : Math.floor(durationMs / 1000);
  const duration =
    seconds === null
      ? null
      : seconds >= 60
        ? t('message.process.minutesSeconds', {
            minutes: Math.floor(seconds / 60),
            seconds: seconds % 60,
          })
        : t('message.process.seconds', { seconds });
  return (
    <div
      className="space-y-3 in-data-[density=compact]:space-y-2 in-data-[density=spacious]:space-y-4"
      data-assistant-presentation={enabled ? 'final-answer' : undefined}
    >
      {/* The source opens a transcript, independently of the process disclosure. */}
      <div hidden={!enabled && !replySource && !process}>
        <div
          className={cn(
            'flex min-w-0 items-center gap-3',
            enabled && 'border-b border-border/60 pb-2',
          )}
        >
          {replySource}
          {enabled && (
            <button
              type="button"
              className="group/process inline-flex shrink-0 max-w-full items-center gap-1 text-sm text-muted-foreground hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              data-process-toggle=""
              aria-expanded={expanded}
              aria-controls={
                renderContent ? `${contentId} ${contentId}-content` : contentId
              }
              aria-disabled={forceExpanded}
              onClick={() => {
                if (!forceExpanded) setUserExpanded(!expanded);
              }}
            >
              {running && (
                <Loader2
                  aria-hidden="true"
                  className="mr-1 h-3.5 w-3.5 animate-spin"
                />
              )}
              <span>
                {running
                  ? t('message.process.running')
                  : duration
                    ? t('message.process.duration', { duration })
                    : t('message.process.title')}
              </span>
              <ChevronRight
                aria-hidden="true"
                className={cn(
                  'h-4 w-4 shrink-0 transition-transform motion-reduce:transition-none',
                  expanded && 'rotate-90',
                )}
              />
            </button>
          )}
        </div>
        <AnimatedDisclosure
          open={!enabled || expanded}
          keepMounted
          id={contentId}
        >
          <div className="mt-3 space-y-3">{process}</div>
        </AnimatedDisclosure>
      </div>
      {renderContent ? (
        <div
          id={`${contentId}-content`}
          className="space-y-3 in-data-[density=compact]:space-y-2 in-data-[density=spacious]:space-y-4"
        >
          {renderContent(expanded)}
        </div>
      ) : (
        children
      )}
    </div>
  );
}
