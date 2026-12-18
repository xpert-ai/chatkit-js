import { useLayoutEffect, useRef, useState } from 'react';
import type {
  ResourceCardActionResult,
  TMessageContentResourceCard,
} from '@xpert-ai/chatkit-types';
import { useChatkitTranslation } from '../i18n/useChatkitTranslation';
import {
  actionRequest,
  isReceiptFor,
  offeredActions,
  type ExecuteResourceAction,
  type Intent,
  type MessageScope,
} from './gateway';

/** One in-flight intent per mounted card. Abandon receipts when their viewer or source changes. */
export function useResourceCardGateway({
  card,
  messageId,
  scope,
  execute,
  viewer,
}: {
  card: TMessageContentResourceCard;
  messageId: string;
  scope?: MessageScope;
  execute?: ExecuteResourceAction;
  viewer?: string;
}) {
  const { t, i18n } = useChatkitTranslation();
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState('');
  const [stale, setStale] = useState(false);
  const revision = useRef(card.data.revision);
  const current = useRef<AbortController | null>(null);
  const locale = i18n.language;
  const offers = offeredActions(
    execute && scope ? card.data.actions : undefined,
    locale,
    !!scope?.groupId,
  );
  const declarationKey = JSON.stringify(card.data.actions);

  useLayoutEffect(() => {
    revision.current = card.data.revision;
    setNotice('');
    setBusy(false);
    setStale(false);
    return () => {
      current.current?.abort();
      current.current = null;
    };
  }, [
    scope?.assistantId,
    scope?.conversationId,
    scope?.groupId,
    viewer,
    messageId,
    card.id,
    card.data.revision,
    declarationKey,
  ]);

  async function run(
    intent: Intent,
    apply: (result: ResourceCardActionResult) => void | Promise<void>,
  ) {
    const offer = offers[intent.operation];
    if (
      !execute ||
      !scope ||
      !offer?.enabled ||
      current.current ||
      !messageId ||
      (stale && intent.operation !== 'refresh')
    )
      return;
    const active = new AbortController();
    current.current = active;
    setBusy(true);
    setNotice('');
    try {
      const request = actionRequest(
        scope,
        messageId,
        card,
        revision.current,
        offer.declaration,
        intent,
        locale,
      );
      const result = await execute(request, { signal: active.signal });
      if (current.current !== active) return;
      if (!isReceiptFor(result, request)) {
        setNotice(t('resourceCard.actions.unknown'));
        return;
      }
      const key = 'resourceCard.actions.' + result.outcome;
      const accepted =
        result.messageKey === 'resourceCard.actions.accepted' &&
        result.outcome === 'success';
      setNotice(
        t(accepted ? result.messageKey : key, {
          replace: result.messageParams,
        }),
      );
      if (result.outcome === 'stale') setStale(true);
      if (result.outcome !== 'success') return;
      if (intent.operation === 'refresh') setStale(false);
      if (result.revision !== undefined) revision.current = result.revision;
      await apply(result);
    } catch {
      if (current.current === active)
        setNotice(t('resourceCard.actions.unknown'));
    } finally {
      if (current.current === active) {
        current.current = null;
        setBusy(false);
      }
    }
  }
  return { offers, busy, notice, stale, run, setNotice };
}
