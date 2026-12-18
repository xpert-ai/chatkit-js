import { ResourceSurface } from './surface';
import {
  parseResourceCard,
  type readResourceSurface,
  resourceCardId,
  type TMessageContentResourceCard,
} from '@xpert-ai/chatkit-types';
import type { PersonalCardBinding } from '../../../../resource-cards/usePersonalCardBinding';
import { useChatkitTranslation } from '../../../../i18n/useChatkitTranslation';
import { useResourceCardGateway } from '../../../../resource-cards/useResourceCardGateway';
import { Button } from '../../../ui/button';

/** The card owns its server offers. A nested A2UI surface cannot invent or submit actions. */
export function PersonalCardActions({
  card,
  messageId,
  onRefresh,
  surface,
  binding,
}: {
  card: TMessageContentResourceCard;
  surface: ReturnType<typeof readResourceSurface>;
  binding?: PersonalCardBinding;
  messageId: string;
  onRefresh: (card: TMessageContentResourceCard) => void;
}) {
  const append = binding?.append;
  const { t } = useChatkitTranslation();
  const { offers, busy, notice, stale, run, setNotice } =
    useResourceCardGateway({
      card,
      messageId,
      scope: binding?.scope,
      execute: binding?.execute,
    });

  function refresh() {
    void run({ operation: 'refresh' }, ({ data, revision }) => {
      const current = parseResourceCard(data?.card);
      if (
        !current ||
        resourceCardId(current) !== card.id ||
        (current.revision !== undefined &&
          revision !== undefined &&
          current.revision !== revision)
      )
        return setNotice(t('resourceCard.unavailable'));
      onRefresh({ ...card, data: current });
    });
  }

  function quote() {
    if (!append) return;
    void run({ operation: 'quote' }, async ({ data }) => {
      if (typeof data?.text !== 'string' || !data.text)
        return setNotice(t('resourceCard.unavailable'));
      await append(data.text);
      setNotice(t('resourceCard.actions.added'));
    });
  }

  function action(id: string) {
    const item =
      offers.refresh?.declaration.id === id
        ? offers.refresh
        : offers.quote?.declaration.id === id
          ? offers.quote
          : undefined;
    if (!item) return null;
    const isQuote = item === offers.quote;
    return (
      <Button
        key={id}
        size="sm"
        variant="outline"
        disabled={!item.enabled || busy || (isQuote && (stale || !append))}
        onClick={isQuote ? quote : refresh}
      >
        {item.label}
      </Button>
    );
  }
  const remaining = Object.values(offers)
    .map((item) => item.declaration.id)
    .filter((id) => !surface?.inlineActions.has(id));
  return (
    <>
      {surface && (
        <div
          data-testid="resource-surface"
          className="mt-[var(--density-gap,0.5rem)] min-w-0 border-t border-border pt-[var(--density-gap,0.5rem)]"
        >
          <ResourceSurface node={surface.root} action={action} />
        </div>
      )}
      {(remaining.length > 0 || notice) && (
        <div className="mt-[var(--density-gap,0.5rem)] flex flex-wrap items-center gap-[var(--density-gap,0.5rem)]">
          {remaining.map(action)}
          {notice && (
            <p role="status" className="text-xs text-muted-foreground">
              {notice}
            </p>
          )}
        </div>
      )}
    </>
  );
}
