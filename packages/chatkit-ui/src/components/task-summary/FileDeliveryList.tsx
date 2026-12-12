import { useId, useState } from 'react';
import { ExternalLink } from '@xpert-ai/chatkit-primitives/components/ui/icons';
import type {
  ChatTaskSummaryOutput,
  ChatTaskSummaryResourceReference,
} from '@xpert-ai/chatkit-types';
import { useChatkitTranslation } from '../../i18n/useChatkitTranslation';
import { AnimatedDisclosure } from '../ui/animated-disclosure';
import { Button } from '../ui/button';
import { FileTypeIcon } from './FileTypeIcon';

const PREVIEW_FILES = 3;

export function FileDeliveryList({
  outputs,
  messageId,
  onOpenResource,
}: {
  outputs: ChatTaskSummaryOutput[];
  messageId: string;
  onOpenResource: (
    resource: ChatTaskSummaryResourceReference,
    messageId: string,
    title: string,
  ) => void;
}) {
  const { t } = useChatkitTranslation();
  const [expanded, setExpanded] = useState(false);
  const moreId = useId();
  if (!outputs.length) return null;

  const renderCard = (item: ChatTaskSummaryOutput) => (
    <button
      type="button"
      key={item.id}
      onClick={() =>
        item.resource && onOpenResource(item.resource, messageId, item.title)
      }
      data-slot="file-delivery-card"
      className="chatkit-delivery-card flex w-full items-center border border-border bg-card text-left transition-colors hover:bg-muted"
      aria-label={`${t('fileActivity.open')} ${item.title}`}
    >
      <FileTypeIcon output={item} variant="card" />
      <span className="min-w-0 flex-1">
        <span className="block truncate font-medium">{item.title}</span>
        <span className="block text-xs text-muted-foreground">
          {t(`fileActivity.kinds.${item.kind}`)} ·{' '}
          {t('fileActivity.savedVersion')}
          {item.size != null ? ` · ${(item.size / 1024).toFixed(1)} KB` : ''}
        </span>
      </span>
      <ExternalLink className="size-4 shrink-0" />
    </button>
  );
  const remaining = outputs.slice(PREVIEW_FILES);

  return (
    <div data-slot="file-delivery-list">
      <div className="chatkit-file-activity">
        {outputs.slice(0, PREVIEW_FILES).map(renderCard)}
      </div>
      {remaining.length > 0 && (
        <>
          <AnimatedDisclosure open={expanded} id={moreId}>
            <div className="chatkit-file-activity pt-[calc(0.75rem*var(--chat-density-scale,1))]">
              {remaining.map(renderCard)}
            </div>
          </AnimatedDisclosure>
          <Button
            type="button"
            variant="link"
            size="default"
            className="mt-[calc(0.25rem*var(--chat-density-scale,1))] px-0"
            aria-expanded={expanded}
            aria-controls={moreId}
            onClick={() => setExpanded((value) => !value)}
          >
            {t(
              expanded
                ? 'fileActivity.showLessOutputs'
                : 'fileActivity.showMoreOutputs',
              { count: remaining.length },
            )}
          </Button>
        </>
      )}
    </div>
  );
}
