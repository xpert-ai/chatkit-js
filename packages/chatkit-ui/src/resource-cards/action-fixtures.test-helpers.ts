import type {
  ResourceCardActionDeclaration,
  ResourceCardActionRequest,
  ResourceCardActionResult,
} from '@xpert-ai/chatkit-types';

export function offer(operation: string): ResourceCardActionDeclaration {
  return {
    id: '@example/inventory:resource-card.' + operation,
    execution: 'server',
    target: 'resource-card',
    confirmation: operation === 'confirm' ? 'human' : 'none',
    title: { en_US: 'Offered ' + operation },
    requiredScopes:
      operation === 'review' || operation === 'confirm'
        ? ['group']
        : ['message'],
  };
}

export function respond(
  data: Record<string, unknown>,
  patch: Partial<ResourceCardActionResult> = {},
) {
  return async (
    request: ResourceCardActionRequest,
  ): Promise<ResourceCardActionResult> => ({
    protocolVersion: 1,
    actionId: request.actionId,
    idempotencyKey: request.idempotencyKey,
    messageKey: 'resourceCard.actions.success',
    retryable: false,
    outcome: 'success',
    revision: 9,
    data,
    ...patch,
  });
}
