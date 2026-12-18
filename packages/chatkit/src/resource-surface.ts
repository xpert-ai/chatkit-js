import type { Types } from '@a2ui/lit/0.8';
import type { ResourceCardActionDeclaration } from './resource-card-action.js';

/** Self-contained, immutable data. Navigation belongs exclusively to the card shell. */
export interface ResourcePresentation {
  kind: 'a2ui';
  version: '0.8';
  messages: Types.ServerToClientMessage[];
}

export type ResourceNode =
  | { kind: 'Text'; text: string; hint: string }
  | { kind: 'Divider' }
  | { kind: 'Button'; actionId: string }
  | { kind: 'Icon'; name: string }
  | { kind: 'Column' | 'List' | 'Row'; children: ResourceNode[] };

function requireValid(value: unknown): asserts value {
  if (!value) throw new Error('unsupported resource surface');
}
function record(value: unknown, allowed?: string[]): Record<string, unknown> {
  requireValid(value && typeof value === 'object' && !Array.isArray(value));
  const keys = Object.keys(value);
  requireValid(
    keys.every(
      (key) =>
        !['constructor', 'prototype', '__proto__'].includes(key) &&
        (!allowed || allowed.includes(key)),
    ),
  );
  return value as Record<string, unknown>;
}
function id(value: unknown): string {
  requireValid(
    typeof value === 'string' &&
      /^[a-zA-Z0-9_-]{1,96}$/.test(value) &&
      !['constructor', 'prototype', '__proto__'].includes(value),
  );
  return value;
}

export function readResourceSurface(
  input: unknown,
  declarations: readonly ResourceCardActionDeclaration[] = [],
): {
  presentation: ResourcePresentation;
  root: ResourceNode;
  inlineActions: ReadonlySet<string>;
} | null {
  if (!input) return null;
  try {
    const json = JSON.stringify(input);
    requireValid(
      json.length <= 32768 && new TextEncoder().encode(json).length <= 32768,
    );
    const body = record(JSON.parse(json), ['kind', 'version', 'messages']);
    const messages = body.messages;
    requireValid(
      body.kind === 'a2ui' &&
        body.version === '0.8' &&
        Array.isArray(messages) &&
        (messages.length === 2 || messages.length === 3),
    );
    const update = record(
      record(messages[0], ['surfaceUpdate']).surfaceUpdate,
      ['components', 'surfaceId'],
    );
    const surface = id(update.surfaceId);
    const begin = record(
      record(messages[messages.length - 1], ['beginRendering']).beginRendering,
      ['surfaceId', 'root'],
    );
    requireValid(
      begin.surfaceId === surface &&
        Array.isArray(update.components) &&
        update.components.length <= 64,
    );
    const data = new Map<string, string>();
    if (messages.length === 3) {
      const model = record(
        record(messages[1], ['dataModelUpdate']).dataModelUpdate,
        ['surfaceId', 'path', 'contents'],
      );
      requireValid(
        model.surfaceId === surface &&
          (model.path === undefined || model.path === '/') &&
          Array.isArray(model.contents) &&
          model.contents.length <= 128,
      );
      for (const raw of model.contents) {
        const item = record(raw, [
          'key',
          'valueString',
          'valueNumber',
          'valueBoolean',
        ]);
        const key = id(item.key);
        const value = item.valueString ?? item.valueNumber ?? item.valueBoolean;
        requireValid(
          !data.has('/' + key) &&
            Object.keys(item).length === 2 &&
            (typeof item.valueString === 'string' ||
              typeof item.valueNumber === 'number' ||
              typeof item.valueBoolean === 'boolean'),
        );
        data.set('/' + key, String(value));
      }
    }
    const components = new Map<string, Record<string, unknown>>();
    for (const raw of update.components) {
      const entry = record(raw, ['id', 'component']);
      const key = id(entry.id);
      requireValid(!components.has(key));
      components.set(key, record(entry.component));
    }
    function resolve(raw: unknown) {
      const binding = record(raw, ['literalString', 'path']);
      const result =
        typeof binding.path === 'string'
          ? data.get(binding.path)
          : binding.literalString;
      requireValid(
        Object.keys(binding).length === 1 &&
          typeof result === 'string' &&
          result.trim().length &&
          result.length <= 4096,
      );
      return result;
    }
    const inlineActions = new Set<string>();
    // Consume every node once. No shared subtrees, dangling edges, cycles or exponential expansion.
    function visit(raw: unknown, depth: number): ResourceNode {
      const key = id(raw);
      const component = components.get(key);
      requireValid(
        depth <= 8 && component && Object.keys(component).length === 1,
      );
      components.delete(key);
      const kind = Object.keys(component)[0];
      const props = component[kind];
      if (kind === 'Button') {
        // A surface may position a safe read action, never supply its payload,
        // localized label, recipient, or approval. Those belong to the host.
        const button = record(props, ['child', 'action']);
        const { name } = record(button.action, ['name']);
        requireValid(
          typeof name === 'string' &&
            /(?:^|:)resource-card\.(refresh|quote)$/.test(name) &&
            !inlineActions.has(name) &&
            declarations.some(
              (a) =>
                a.id === name &&
                a.execution === 'server' &&
                a.target === 'resource-card' &&
                a.confirmation === 'none' &&
                !a.requiredScopes?.includes('group'),
            ),
        );
        const label = visit(button.child, depth + 1);
        requireValid(label.kind === 'Text');
        inlineActions.add(name);
        return { kind, actionId: name };
      }
      if (kind === 'Divider') {
        record(props, []);
        return { kind };
      }
      if (kind === 'Text') {
        const text = record(props, ['text', 'usageHint']);
        const hint = text.usageHint ?? 'body';
        requireValid(
          typeof hint === 'string' &&
            ['h1', 'h2', 'h3', 'h4', 'h5', 'body', 'caption'].includes(hint),
        );
        return { kind, hint, text: resolve(text.text) };
      }
      if (kind === 'Icon') {
        const name = resolve(record(props, ['name']).name);
        requireValid(
          [
            'check',
            'info',
            'warning',
            'account_balance',
            'receipt',
            'calendar_today',
          ].includes(name),
        );
        return { kind, name };
      }
      requireValid(kind === 'Row' || kind === 'Column' || kind === 'List');
      const children = record(record(props, ['children']).children, [
        'explicitList',
      ]).explicitList;
      requireValid(
        Array.isArray(children) && children.length && children.length <= 64,
      );
      return {
        kind,
        children: children.map((child) => visit(child, depth + 1)),
      };
    }
    const root = visit(begin.root, 1);
    requireValid(!components.size);
    return {
      presentation: { kind: 'a2ui', version: '0.8', messages },
      root,
      inlineActions,
    };
  } catch {
    return null;
  }
}
