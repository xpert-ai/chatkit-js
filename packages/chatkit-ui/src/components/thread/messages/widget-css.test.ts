import { describe, expect, it } from 'vitest';
import { readWidgetCss, renderWidgetCss } from '@xpert-ai/chatkit-types';

describe('MessageWidget widget.css', () => {
  it('scopes arbitrary selectors and properties to the current Widget shell', () => {
    const styles = readWidgetCss(`
      & { display: grid; --widget-accent: #5ee7d2; }
      [data-slot="card"], .ledger-tile:hover { background: linear-gradient(120deg, #5ee7d2, #a66cff); }
      &:focus-within > [data-slot="card"] { outline: 2px solid var(--widget-accent); }
      :scope input { position: relative; grid-template-columns: 1fr 2fr; color: var(--foreground); }
    `);
    const text = renderWidgetCss(styles, 'wtest');

    expect(text).toContain(
      '[data-widget-css-id="wtest"]{display: grid; --widget-accent: #5ee7d2;}',
    );
    expect(text).toContain('[data-widget-css-id="wtest"] [data-slot="card"]');
    expect(text).toContain('[data-widget-css-id="wtest"] .ledger-tile:hover');
    expect(text).toContain(
      '[data-widget-css-id="wtest"]:focus-within > [data-slot="card"]',
    );
    expect(text).toContain(
      '[data-widget-css-id="wtest"] input{position: relative; grid-template-columns: 1fr 2fr; color: var(--foreground);}',
    );
    expect(text).not.toContain('<style');
  });

  it('scopes selector lists and nested media/support rules', () => {
    const styles = readWidgetCss(`
      .panel, .panel > button { display: flex; }
      @media (hover: hover) {
        .panel:hover { transform: translateY(-2px); }
      }
      @supports (display: grid) {
        :scope .panel { display: grid; }
      }
    `);
    const text = renderWidgetCss(styles, 'nested');

    expect(text).toContain(
      '[data-widget-css-id="nested"] .panel, [data-widget-css-id="nested"] .panel > button',
    );
    expect(text).toContain(
      '@media (hover: hover){[data-widget-css-id="nested"] .panel:hover{transform: translateY(-2px);}}',
    );
    expect(text).toContain(
      '@supports (display: grid){[data-widget-css-id="nested"] .panel{display: grid;}}',
    );
  });

  it('rejects stylesheet constructs that can escape Widget containment', () => {
    expect(
      readWidgetCss('@import url(https://example.test/theme.css);'),
    ).toBeUndefined();
    expect(
      readWidgetCss('@font-face { font-family: injected; src: local(x); }'),
    ).toBeUndefined();
    expect(
      readWidgetCss('@keyframes pulse { from { opacity: 0; } }'),
    ).toBeUndefined();
    expect(
      readWidgetCss('.panel { color: red; </style><script>bad</script> }'),
    ).toBeUndefined();
    expect(
      readWidgetCss(
        '.panel { color: red; </st/*comment*/yle><script>bad</script> }',
      ),
    ).toBeUndefined();
    expect(readWidgetCss('.panel { color: red; } .broken {')).toBeUndefined();
  });

  it('keeps explicit root references inside functional pseudo classes scoped', () => {
    const styles = readWidgetCss(`
      :not(&) { color: red; }
      :is(body, &) { color: blue; }
      :is(body, :scope) { color: green; }
      [data-label="&:scope"] { color: black; }
    `);
    const text = renderWidgetCss(styles, 'nested-root');

    expect(text).toContain(
      '[data-widget-css-id="nested-root"] :not([data-widget-css-id="nested-root"])',
    );
    expect(text).toContain(
      '[data-widget-css-id="nested-root"] :is(body, [data-widget-css-id="nested-root"]){color: blue;}',
    );
    expect(text).toContain(
      '[data-widget-css-id="nested-root"] :is(body, [data-widget-css-id="nested-root"]){color: green;}',
    );
    expect(text).toContain(
      '[data-widget-css-id="nested-root"] [data-label="&:scope"]{color: black;}',
    );
    expect(text).not.toMatch(/^:not\(/);
    expect(text).not.toMatch(/^:is\(/);
  });
});
