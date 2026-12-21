import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import {
  createResourceCardContent,
  parseResourceCard,
  parseResourceCardContent,
  type ConversationResourceCard,
  type TMessageContentResourceCard,
} from '@xpert-ai/chatkit-types';
import { GroupMessageDisplay } from '../../../group/GroupMessageDisplay';
import { groupDisplays } from '../../../group/group-display';
import { MessageResourceCards, messageResourceCards } from './index';
import { groupResourceItems } from './grouping';

function card(
  id: string,
  group?: ConversationResourceCard['group'],
  namespace = 'finance',
  type = 'record',
) {
  return createResourceCardContent({
    title: id,
    resource: { namespace, type, id },
    open: { target: 'workbench.view', viewKey: 'ledger' },
    content: [{ kind: 'fields', fields: [{ label: 'Total', value: '100' }] }],
    ...(group ? { group } : {}),
  });
}

const ledger = { key: 'cashbook', title: 'Bank journals' };
const vouchers = { key: 'voucher', title: 'Vouchers' };

function reply(content: TMessageContentResourceCard[], id = 'reply') {
  return <MessageResourceCards message={{ id, type: 'assistant', content }} />;
}

describe('opt-in resource card groups', () => {
  it('round trips public group fields without making them part of resource identity', () => {
    const a = card('same', ledger);
    const b = card('same', vouchers);
    const restored = parseResourceCardContent(JSON.parse(JSON.stringify(a)));
    expect(restored?.data.group).toEqual(ledger);
    expect(
      parseResourceCard({ ...a.data, group: { ...ledger, extra: 'private' } })
        ?.group,
    ).toEqual(ledger);
    expect(b.id).toBe(a.id);
    expect(messageResourceCards({ content: [a, b] })).toEqual([b]);
  });

  it('drops malformed metadata and preserves the independent card', () => {
    const plain = card('valid').data;
    for (const group of [
      null,
      [],
      12,
      'cashbook',
      {},
      { key: '' },
      { key: ' cashbook' },
      { key: 'x'.repeat(161) },
      { key: 'key\nnext' },
      { key: 'cashbook', title: 5 },
      { key: 'cashbook', title: 'wrong\u202eorder' },
    ]) {
      expect(parseResourceCard({ ...plain, group })).toEqual(plain);
    }
  });

  it('keeps ungrouped and singleton records visible even when all cards have fields', () => {
    render(
      reply([card('A'), card('B'), card('C', ledger), card('D', vouchers)]),
    );
    for (const text of ['A', 'B', 'C', 'D'])
      expect(screen.getByText(text)).toBeVisible();
    expect(screen.queryByRole('button', { expanded: false })).toBeNull();
  });

  it('separates namespaces, standalone items, distinct source messages and colliding strings', () => {
    const items = [
      card('A', { key: 'b:c' }, 'a'),
      card('B', { key: 'c' }, 'a:b'),
      card('C', { key: 'b:c' }, 'other'),
      card('D'),
      { ...card('E', { key: 'b:c' }, 'a'), messageId: 'elsewhere' },
      card('F', { key: 'b:c', title: 'First label' }, 'a', 'another-type'),
      card('G', { key: 'b:c', title: 'Second label' }, 'a'),
    ];
    const sections = groupResourceItems('message', items, (item) => item);
    expect(sections.map((s) => s.items.map((i) => i.data.title))).toEqual([
      ['A', 'F', 'G'],
      ['B'],
      ['C'],
      ['D'],
      ['E'],
    ]);
    expect(sections[0].title).toBe('First label');
  });

  it('keeps each group independent across mixed content, rerenders and reply changes', () => {
    const plain = card('No fields', ledger);
    delete plain.data.content;
    const cards = [
      card('Bank A', ledger),
      card('Voucher A', vouchers),
      card('Solo'),
      plain,
      card('Voucher B', vouchers),
      card('Other app', ledger, 'crm'),
    ];
    const view = render(reply(cards));
    for (const text of ['Bank A', 'Voucher A', 'Solo', 'Other app'])
      expect(screen.getByText(text)).toBeVisible();
    expect(screen.getByText('No fields')).not.toBeVisible();
    expect(screen.getByText('Voucher B')).not.toBeVisible();
    fireEvent.click(screen.getByRole('button', { name: /Bank journals/ }));
    expect(screen.getByText('No fields')).toBeVisible();
    expect(screen.getByText('Voucher B')).not.toBeVisible();
    view.rerender(reply([card('Earlier'), ...cards]));
    expect(screen.getByText('No fields')).toBeVisible();
    fireEvent.click(screen.getByRole('button', { name: /Vouchers/ }));
    expect(screen.getByText('Voucher B')).toBeVisible();
    view.rerender(reply(cards, 'different-reply'));
    expect(screen.getByText('No fields')).not.toBeVisible();
    expect(screen.getByText('Voucher B')).not.toBeVisible();
  });

  it('also requires explicit opt-in for group snapshots and neutral record locators', () => {
    const blocks = groupDisplays({
      display: [
        card('A'),
        card('B'),
        card('C', ledger),
        card('D', ledger),
        card('E', ledger, 'crm'),
        card('Private A', undefined, 'group-record', 'observation'),
        card('Private B', undefined, 'group-record', 'observation'),
        card('Private source', ledger, 'finance', 'observation'),
      ],
    });
    render(<GroupMessageDisplay blocks={blocks} messageId="one" />);
    for (const text of ['A', 'B', 'C', 'E', 'Private A', 'Private B'])
      expect(screen.getByText(text)).toBeVisible();
    expect(screen.queryByText('Private source')).toBeNull();
    expect(screen.getByText('D')).not.toBeVisible();
    fireEvent.click(screen.getByRole('button', { name: /Bank journals/ }));
    expect(screen.getByText('D')).toBeVisible();
  });
});
