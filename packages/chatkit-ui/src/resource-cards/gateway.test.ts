import { describe, it, expect, expectTypeOf } from 'vitest';
import type * as SDK from '@xpert-ai/xpert-sdk';
import {
  parseResourceCard,
  parseResourceCardActionDeclaration,
  parseResourceCardActions,
  type ResourceCardActionDeclaration,
  type ResourceCardActionRequest,
  type ResourceCardActionResult,
} from '@xpert-ai/chatkit-types';
import { offeredActions } from './gateway';
import { offer } from './action-fixtures.test-helpers';

const declaration = offer('refresh');

describe('resource action wire format', () => {
  it('matches the Xpert SDK transport contract', () => {
    expectTypeOf<SDK.ResourceCardActionRequest>().toEqualTypeOf<ResourceCardActionRequest>();
    expectTypeOf<SDK.ResourceCardActionResult>().toEqualTypeOf<ResourceCardActionResult>();
    expectTypeOf<SDK.ResourceCardActionDeclaration>().toEqualTypeOf<ResourceCardActionDeclaration>();
  });

  it('admits localized declarations and bounded schemas with a property named id', () => {
    const value = {
      ...declaration,
      inputSchema: { type: 'object', properties: { id: { type: 'string' } } },
      title: { en_US: 'Refresh', zh_Hans: '刷新', zh_Hant: '重新整理' },
    };
    expect(parseResourceCardActionDeclaration(value)).toEqual(value);
    expect(offeredActions([value], 'zh-Hant', true).refresh?.label).toBe(
      value.title.zh_Hant,
    );
    expect(offeredActions([value], 'zh-CN', true).refresh?.label).toBe(
      value.title.zh_Hans,
    );
  });

  const malformed: Record<string, unknown>[] = [
    { id: 'bad' },
    { id: 'scope:resource-card.' + 'x'.repeat(310) },
    { execution: 'client' },
    { target: 'widget' },
    { confirmation: 'automatic' },
    { requiredScopes: ['group', 'group'] },
    { title: { zh_Hans: '刷新' } },
    { title: { en_US: 'x'.repeat(161) } },
    { enabled: 0 },
    { payload: {} },
    { inputSchema: { nested: { $ref: 'remote' } } },
    { inputSchema: { nested: { $id: 'remote' } } },
    { inputSchema: { description: '账'.repeat(1400) } },
    { inputSchema: { constructor: { type: 'object' } } },
  ];
  it.each(malformed)(
    'rejects an unsafe or ambiguous declaration %#',
    (patch) => {
      expect(
        parseResourceCardActionDeclaration({ ...declaration, ...patch }),
      ).toBeNull();
    },
  );

  it('rejects malformed collections, ambiguous scope and stale revision syntax', () => {
    const data = {
      resource: { namespace: 'sample', type: 'observation', id: 'id' },
      title: 'Original panel',
      open: { target: 'workbench.view', viewKey: 'stock' },
      actions: [declaration],
    };
    expect(parseResourceCard({ ...data, revision: 0 })).toMatchObject({
      actions: [declaration],
    });
    expect(parseResourceCard({ ...data, revision: -1 })).toBeNull();
    expect(parseResourceCard({ ...data, actions: null })).toBeNull();
    expect(parseResourceCardActions([declaration, declaration])).toBeNull();
    expect(
      parseResourceCardActions(
        Array.from({ length: 17 }, (_, i) => offer('refresh' + i)),
      ),
    ).toBeNull();
    expect(
      offeredActions(
        [
          offer('review'),
          { ...offer('confirm'), id: 'other:resource-card.confirm' },
        ],
        'en-US',
        true,
      ),
    ).toEqual({});
    expect(
      offeredActions(
        [
          offer('quote'),
          { ...offer('quote'), id: 'other:resource-card.quote' },
        ],
        'en-US',
        true,
      ),
    ).toEqual({});
    expect(
      offeredActions(
        [{ ...offer('quote'), confirmation: 'human' }],
        'en-US',
        true,
      ),
    ).toEqual({});
  });
});
