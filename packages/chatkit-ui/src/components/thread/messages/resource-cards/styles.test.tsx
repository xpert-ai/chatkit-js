import { fireEvent, render, screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import {
  createResourceCardContent,
  parseResourceCard,
  parseResourceCardContent,
  readResourceCardCss,
  type ConversationResourceCard,
} from '@xpert-ai/chatkit-types';
import { MessageResourceCards } from './index';

const css = `
  .card { border-inline-start: 3px solid var(--accent-foreground); }
  .header { gap: var(--density-gap); }
  .title { font-weight: 600; }
  .description { font-size: 0.875rem; }
  .body { row-gap: 0.25rem; }
  .row { padding-block: 2px; }
  .label { color: var(--muted-foreground); }
  .value { text-align: end; font-variant-numeric: tabular-nums; }
`;
const record: ConversationResourceCard = {
  resource: { namespace: 'sample', type: 'record', id: 'one' },
  open: { target: 'workbench.view', viewKey: 'test' },
  title: 'Cashbook',
  description: 'November',
  content: [
    { kind: 'fields', fields: [{ label: 'Balance', value: '100.00' }] },
  ],
};
function message(card: ConversationResourceCard) {
  return (
    <MessageResourceCards
      message={{
        type: 'assistant',
        id: 'message-' + card.resource.id,
        content: [createResourceCardContent(card)],
      }}
    />
  );
}

describe('scoped resource card CSS', () => {
  it('bounds gradient colors to a theme-based fill and a separate card border', () => {
    const layers = `linear-gradient(125deg, color-mix(in srgb, var(--card) 80%, #00bba1) 0%, var(--card) 100%) padding-box,
      linear-gradient(118deg, #05beae 0%, #8587ff 56%, #9959fa 100%) border-box`;
    const rules = `.card { border: 2px solid transparent; background: ${layers}; }
      .label { color: color-mix(in srgb, var(--card-foreground) 72%, var(--card)); }`;
    expect(readResourceCardCss(rules)?.card).toEqual({
      border: '2px solid transparent',
      background: layers,
    });
    const serialized = createResourceCardContent({ ...record, css: rules });
    expect(
      parseResourceCardContent(JSON.parse(JSON.stringify(serialized)))?.data
        .css,
    ).toBe(rules);
    for (const unsafe of [
      rules.replace('.card', '.body'),
      rules.replace('80%', '79%'),
      rules.replace('72%', '12%'),
      rules.replace('125deg', '450deg'),
      rules.replace('var(--card) 100%', '#000000'),
      rules.replace('padding-box', 'border-box'),
      rules.replace('#8587ff', 'url(https://example.test/image)'),
      rules.replace('#9959fa 100%', '#9959fa 100%,'),
      rules.replace('border-box;', 'border-box, url(x);'),
      rules.replace('#05beae 0%, #8587ff 56%, ', ''),
      rules.replace('#8587ff 56%,', '#123456,'.repeat(7)),
      rules.replace('2px solid', '50px solid'),
    ]) {
      expect(parseResourceCard({ ...record, css: unsafe })).toEqual(record);
    }
  });

  it('keeps validated rules through serialization and drops them independently of data and navigation', () => {
    const item = createResourceCardContent({ ...record, css });
    expect(
      parseResourceCardContent(JSON.parse(JSON.stringify(item)))?.data.css,
    ).toBe(css);
    expect(parseResourceCard(record)).toEqual(record);
    expect(readResourceCardCss('')).toBeUndefined();
    expect(
      readResourceCardCss('.title{font-weight:500}.title{font-weight:600}'),
    ).toEqual({
      title: { fontWeight: '600' },
    });
    for (const invalid of [
      null,
      ['.title{}'],
      { color: 'red' },
      ' '.repeat(2049) + css,
      'body { color: var(--primary) }',
      '.title, .value { font-weight: 400 }',
      '.card button { color: var(--foreground) }',
      '.card { position:fixed }',
      '.header { padding: -1px }',
      '.row { gap: 17px }',
      '.card{font-size:0}',
      '.label { color: var(--user-supplied) }',
      '.label{color:var(--primary, url(x))}',
      '.body { background-color:url(https://example.test/) }',
      '.value{font-size:0.1rem}',
      '.title { font-weight: 700 !important; }',
      '.value{font-weight:500} @import "x";',
      '.row { --color: var(--primary) }',
      '.value { opacity:0 }',
      '.card { display:none }',
      '.title::before{content:"fake"}',
      '.title{color:var(--primary)} </style><script>alert(1)</script>',
      '.value{font-size:1rem;constructor:foo}',
      '.constructor{color:var(--primary)}',
      '.value{font-weight:600',
      '.row{gap:0}unparsed',
    ]) {
      const input = typeof invalid === 'string' ? css + invalid : invalid;
      expect(parseResourceCard({ ...record, css: input })).toEqual(record);
    }
  });

  it('scopes fields to their card, leaves controls alone, and clears removed rules', () => {
    const other = {
      ...record,
      title: 'Another',
      resource: { ...record.resource, id: 'two' },
    };
    const { container, rerender } = render(
      <>
        {message({ ...record, css })}
        {message(other)}
      </>,
    );
    const [one, two] = screen.getAllByTestId('resource-card');
    expect(within(one).getByText('Cashbook').style.fontWeight).toBe('600');
    expect(within(one).getByText('November').style.fontSize).toBe('0.875rem');
    expect(within(one).getByText('100.00').style.textAlign).toBe('end');
    expect(within(one).getByText('Balance').style.color).toBe(
      'var(--muted-foreground)',
    );
    expect(within(two).getByText('100.00').style.textAlign).toBe('');
    expect(two.querySelector('div[style]')).toBeNull();
    expect(container.querySelector('style,button[style]')).toBeNull();
    rerender(
      <>
        {message(record)}
        {message(other)}
      </>,
    );
    expect(within(one).getByText('Cashbook').style.fontWeight).toBe('');
    expect(within(one).getByText('100.00').style.textAlign).toBe('');
  });

  it('styles A2UI captions and body values without changing disclosure or host actions', () => {
    const components = [
      {
        id: 'root',
        component: { Column: { children: { explicitList: ['detail'] } } },
      },
      {
        id: 'detail',
        component: { Row: { children: { explicitList: ['label', 'value'] } } },
      },
      {
        id: 'label',
        component: {
          Text: { usageHint: 'caption', text: { literalString: 'Amount' } },
        },
      },
      {
        id: 'value',
        component: { Text: { text: { literalString: '250.00' } } },
      },
    ];
    const card = parseResourceCard({
      ...record,
      css,
      content: [
        {
          kind: 'fields',
          fields: Array.from({ length: 12 }, (_, i) => ({
            label: 'Line',
            value: String(i),
          })),
        },
      ],
      presentation: {
        kind: 'a2ui',
        version: '0.8',
        messages: [
          { surfaceUpdate: { surfaceId: 'test', components } },
          { beginRendering: { surfaceId: 'test', root: 'root' } },
        ],
      },
    });
    if (!card) throw new Error('Expected resource');
    render(message(card));
    const disclosure = screen.getByRole('button', { expanded: false });
    const amount = screen.getByText('250.00');
    expect(amount).not.toBeVisible();
    fireEvent.click(disclosure);
    expect(amount).toBeVisible();
    expect(amount.style.fontVariantNumeric).toBe('tabular-nums');
    expect(amount.parentElement?.style.paddingBlock).toContain(
      '--density-spacing',
    );
    expect(amount.parentElement?.parentElement?.style.rowGap).toContain(
      '--density-spacing',
    );
    expect(screen.getByText('Amount').style.color).toBe(
      'var(--muted-foreground)',
    );
    expect(disclosure.style.fontWeight).toBe('');
    fireEvent.click(disclosure);
    expect(amount).not.toBeVisible();
  });
});
