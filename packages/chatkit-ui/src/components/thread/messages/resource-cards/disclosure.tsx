import * as React from 'react';
import { ChevronDown } from '@xpert-ai/chatkit-primitives/components/ui/icons';
import type { TMessageContentResourceCard } from '@xpert-ai/chatkit-types';
import { useChatkitTranslation } from '../../../../i18n/useChatkitTranslation';
import { Button } from '../../../ui/button';

export function isRecordCard(card: TMessageContentResourceCard) {
  const blocks = card.data.content;
  return !!blocks?.length && blocks.every((block) => block.kind === 'fields');
}

export function hasLongRecord(card: TMessageContentResourceCard) {
  return (
    isRecordCard(card) &&
    (card.data.content?.reduce(
      (n, block) => n + (block.kind === 'fields' ? block.fields.length : 0),
      0,
    ) ?? 0) > 3
  );
}

export function DetailButton({
  expanded,
  toggle,
  id,
  title,
}: {
  expanded: boolean;
  toggle: () => void;
  id: string;
  title: string;
}) {
  const { t } = useChatkitTranslation();
  const label = t(
    expanded ? 'resourceCard.collapseDetails' : 'resourceCard.expandDetails',
  );
  return (
    <Button
      variant="ghost"
      size="sm"
      type="button"
      aria-expanded={expanded}
      aria-controls={id}
      aria-label={label + ' · ' + title}
      title={label}
      onClick={toggle}
      className="gap-[calc(var(--density-gap,0.5rem)*0.6)] px-[var(--density-gap,0.5rem)]"
    >
      <span className="@max-[26rem]/resource-card:sr-only">{label}</span>
      <ChevronDown
        className={expanded ? 'size-4 rotate-180' : 'size-4'}
        aria-hidden="true"
      />
    </Button>
  );
}

// Keep mounted action gateways and their in-flight state. Never combine cards across messages.
export function RelatedRecords({
  children,
  fold,
}: {
  children: React.ReactNode;
  fold: boolean;
}) {
  const { t } = useChatkitTranslation();
  const [expanded, setExpanded] = React.useState(false);
  const id = React.useId();
  const items = React.Children.toArray(children);
  if (!fold || items.length < 2) return <>{children}</>;
  return (
    <>
      {items[0]}
      <Button
        type="button"
        size="sm"
        variant="ghost"
        aria-controls={id}
        aria-expanded={expanded}
        className="max-w-full text-muted-foreground"
        onClick={() => setExpanded((open) => !open)}
      >
        <ChevronDown
          className={expanded ? 'size-4 rotate-180' : 'size-4'}
          aria-hidden="true"
        />
        {expanded
          ? t('resourceCard.hideRecords')
          : t('resourceCard.moreRecords', { count: items.length - 1 })}
      </Button>
      <div
        id={id}
        hidden={!expanded}
        className="space-y-[var(--density-gap,0.5rem)]"
      >
        {items.slice(1)}
      </div>
    </>
  );
}
