/** A resource operation can require a narrower scope than its containing card. */
export type ResourceCardActionScope =
  /** A visible message and its original resource binding. */
  | 'message'
  /** A current member of the receiving group. */
  | 'group'
  /** An authorized participant of the bound project. */
  | 'project';

export type ResourceCardActionConfirmation =
  /** No confirmation grant is needed. */
  | 'none'
  /** A new, explicit user decision is required. */
  | 'human';

/** Declarative A2UI offer. Only the server can authorize execution. */
export interface ResourceCardActionDeclaration {
  id: string;
  title: { en_US: string; zh_Hans?: string; zh_Hant?: string };
  /** Only authenticated server execution is supported. */
  execution: 'server';
  /** The action is bound to this resource projection. */
  target: 'resource-card';
  inputSchema?: Record<string, unknown>;
  confirmation: ResourceCardActionConfirmation;
  enabled?: boolean;
  requiredScopes?: ResourceCardActionScope[];
}

export interface ResourceCardActionRequest {
  /** Wire format of the request. */
  protocolVersion: 1;
  actionId: string;
  cardId: string;
  messageId: string;
  groupId?: string;
  assistantId?: string;
  conversationId?: string;
  expectedRevision?: number;
  requestId: string;
  idempotencyKey: string;
  input: Record<string, unknown>;
  locale?: string;
}

export type ResourceCardActionOutcome =
  /** Execution produced an authoritative receipt. */
  | 'success'
  /** The caller lacks access. */
  | 'forbidden'
  /** The request failed validation. */
  | 'invalid'
  /** The source or its revision changed. */
  | 'stale'
  /** Side effects could not be confirmed. Never replay automatically. */
  | 'unknown';

export interface ResourceCardActionResult {
  /** Wire format of the receipt. */
  protocolVersion: 1;
  actionId: string;
  outcome: ResourceCardActionOutcome;
  messageKey: string;
  messageParams?: Record<string, string | number | boolean>;
  data?: Record<string, unknown>;
  revision?: number;
  retryable: boolean;
  idempotencyKey: string;
}

const idPattern =
  /^(?:(?:@[a-zA-Z0-9_.-]+\/)?[a-zA-Z0-9_.-]+:)?[a-zA-Z0-9_-]+(?:\.[a-zA-Z0-9_-]+)+$/;
export function isResourceCardActionId(value: unknown): value is string {
  return (
    typeof value === 'string' && value.length <= 320 && idPattern.test(value)
  );
}

const fields = new Set([
  'id',
  'title',
  'execution',
  'target',
  'inputSchema',
  'confirmation',
  'enabled',
  'requiredScopes',
]);
const forbidden = new Set([
  'constructor',
  'prototype',
  '__proto__',
  '$id',
  '$ref',
  '$dynamicRef',
  '$schema',
  '$recursiveRef',
]);

function isObject(value: unknown): value is Record<string, unknown> {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return false;
  const proto = Object.getPrototypeOf(value);
  return proto === Object.prototype || proto === null;
}

function schemaNode(value: unknown, depth = 0): boolean {
  if (depth > 8) return false;
  if (value === null || typeof value === 'boolean') return true;
  if (typeof value === 'number') return Number.isFinite(value);
  if (typeof value === 'string') return value.length <= 4096;
  if (Array.isArray(value))
    return (
      value.length <= 128 && value.every((item) => schemaNode(item, depth + 1))
    );
  return (
    isObject(value) &&
    Object.entries(value).every(
      ([key, item]) => !forbidden.has(key) && schemaNode(item, depth + 1),
    )
  );
}

function isTitle(
  value: unknown,
): value is ResourceCardActionDeclaration['title'] {
  return (
    isObject(value) &&
    typeof value.en_US === 'string' &&
    Object.entries(value).every(
      ([key, label]) =>
        ['en_US', 'zh_Hans', 'zh_Hant'].includes(key) &&
        typeof label === 'string' &&
        label.length <= 160 &&
        label.trim().length > 0,
    )
  );
}

function isScope(value: unknown): value is ResourceCardActionScope {
  return value === 'message' || value === 'group' || value === 'project';
}

export function parseResourceCardActionDeclaration(
  value: unknown,
): ResourceCardActionDeclaration | null {
  if (!isObject(value) || Object.keys(value).some((key) => !fields.has(key)))
    return null;
  const {
    id,
    title,
    execution,
    target,
    inputSchema,
    confirmation,
    enabled,
    requiredScopes,
  } = value;
  if (
    !isResourceCardActionId(id) ||
    !isTitle(title) ||
    execution !== 'server' ||
    target !== 'resource-card' ||
    (confirmation !== 'human' && confirmation !== 'none') ||
    (enabled !== undefined && typeof enabled !== 'boolean')
  )
    return null;
  if (
    requiredScopes !== undefined &&
    (!Array.isArray(requiredScopes) ||
      requiredScopes.length > 3 ||
      !requiredScopes.every(isScope) ||
      new Set(requiredScopes).size !== requiredScopes.length)
  )
    return null;
  if (inputSchema !== undefined) {
    if (!isObject(inputSchema) || !schemaNode(inputSchema)) return null;
    const json = JSON.stringify(inputSchema);
    if (json.length > 4096 || new TextEncoder().encode(json).length > 4096)
      return null;
  }
  return {
    id,
    title,
    execution,
    target,
    confirmation,
    ...(inputSchema !== undefined ? { inputSchema } : {}),
    ...(enabled !== undefined ? { enabled } : {}),
    ...(requiredScopes !== undefined ? { requiredScopes } : {}),
  };
}

/** Reject the complete action set if any entry is invalid or ambiguous. */
export function parseResourceCardActions(
  value: unknown,
): ResourceCardActionDeclaration[] | null {
  if (!Array.isArray(value) || value.length > 16) return null;
  const result = new Map<string, ResourceCardActionDeclaration>();
  for (const entry of value) {
    const action = parseResourceCardActionDeclaration(entry);
    if (!action || result.has(action.id)) return null;
    result.set(action.id, action);
  }
  return [...result.values()];
}
