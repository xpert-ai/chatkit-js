import type {
  ResourceCardActionDeclaration,
  ResourceCardActionRequest,
  ResourceCardActionResult,
  TMessageContentResourceCard,
} from '@xpert-ai/chatkit-types';
import { safeRandomUUID } from '@xpert-ai/chatkit-web-shared';
import type { Client } from '@xpert-ai/xpert-sdk';
import { resolveLocalizedText } from '../i18n/localized-text';

export type ExecuteResourceAction = Client['resourceCards']['execute'];

export type MessageScope = { assistantId: string } & (
  | { groupId: string; conversationId?: never }
  | { conversationId: string; groupId?: never }
);

type Operation = 'refresh' | 'quote' | 'review' | 'confirm';
type Offer = {
  declaration: ResourceCardActionDeclaration;
  label: string;
  enabled: boolean;
};
export type Offers = Partial<Record<Operation, Offer>>;

/** The suffix selects an interaction. Dispatch always uses the complete declared id. */
export function offeredActions(
  declarations: ResourceCardActionDeclaration[] | undefined,
  locale: string,
  inGroup: boolean,
): Offers {
  const offers: Offers = {};
  const operations: Operation[] = inGroup
    ? ['refresh', 'quote', 'review', 'confirm']
    : ['refresh', 'quote'];
  for (const operation of operations) {
    const matches = declarations?.filter(
      ({ id }) =>
        id.slice(id.lastIndexOf(':') + 1) === 'resource-card.' + operation,
    );
    if (matches?.length !== 1) continue;
    const declaration = matches[0];
    if (
      declaration.confirmation !== (operation === 'confirm' ? 'human' : 'none')
    )
      continue;
    if (!inGroup && declaration.requiredScopes?.includes('group')) continue;
    const label = resolveLocalizedText(declaration.title, locale);
    if (label)
      offers[operation] = {
        declaration,
        label,
        enabled: declaration.enabled !== false,
      };
  }
  // A confirmation grant must never cross plugin ownership.
  if (
    !offers.review ||
    !offers.confirm ||
    offers.review.declaration.id.slice(0, -'review'.length) !==
      offers.confirm.declaration.id.slice(0, -'confirm'.length)
  ) {
    delete offers.review;
    delete offers.confirm;
  }
  return offers;
}

export type Intent =
  | { operation: 'refresh' | 'quote' }
  | { operation: 'review'; recipientId: string }
  | {
      operation: 'confirm';
      recipientId: string;
      ticket: string;
      revision: number;
    };

export function actionRequest(
  scope: MessageScope,
  messageId: string,
  card: TMessageContentResourceCard,
  revision: number | undefined,
  declaration: ResourceCardActionDeclaration,
  intent: Intent,
  locale: string,
): ResourceCardActionRequest {
  const input =
    intent.operation === 'confirm'
      ? {
          recipientId: intent.recipientId,
          ticket: intent.ticket,
          confirmed: true,
        }
      : intent.operation === 'review'
        ? { recipientId: intent.recipientId }
        : {};
  return {
    protocolVersion: 1,
    actionId: declaration.id,
    cardId: card.id,
    messageId,
    ...scope,
    ...(intent.operation === 'refresh'
      ? {}
      : {
          expectedRevision:
            intent.operation === 'confirm' ? intent.revision : revision,
        }),
    requestId: safeRandomUUID(),
    idempotencyKey: safeRandomUUID(),
    input,
    locale,
  };
}

export function isReceiptFor(
  result: ResourceCardActionResult,
  request: ResourceCardActionRequest,
) {
  return (
    result?.protocolVersion === 1 &&
    result.actionId === request.actionId &&
    result.idempotencyKey === request.idempotencyKey &&
    ['success', 'forbidden', 'invalid', 'stale', 'unknown'].includes(
      result.outcome,
    ) &&
    (result.revision === undefined ||
      (Number.isSafeInteger(result.revision) && result.revision >= 0))
  );
}
