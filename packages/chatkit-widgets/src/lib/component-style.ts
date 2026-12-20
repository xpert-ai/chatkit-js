import type React from 'react';
import type { Types } from '@a2ui/lit/0.8';

/**
 * A small, host-owned style vocabulary for A2UI components.
 *
 * A2UI messages may carry an optional `style` object on a component. The
 * values are copied only for the properties below and are rejected when they
 * contain CSS syntax that could escape a declaration. This keeps styling
 * useful for generated cards without allowing selectors, URLs, or arbitrary
 * stylesheet text to reach the document.
 */
const propertyNames = new Set([
  'alignItems',
  'backgroundColor',
  'border',
  'borderBottom',
  'borderColor',
  'borderRadius',
  'borderStyle',
  'borderTop',
  'borderWidth',
  'boxShadow',
  'color',
  'columnGap',
  'display',
  'flex',
  'flexDirection',
  'flexWrap',
  'fontSize',
  'fontWeight',
  'gap',
  'gridTemplateColumns',
  'justifyContent',
  'lineHeight',
  'margin',
  'marginBlock',
  'marginBottom',
  'marginInline',
  'marginTop',
  'maxWidth',
  'minHeight',
  'minWidth',
  'opacity',
  'padding',
  'paddingBlock',
  'paddingInline',
  'paddingTop',
  'textAlign',
  'whiteSpace',
  'width',
  'wordBreak',
]);

const unsafeValue = /[{};<>]|url\s*\(|expression\s*\(|javascript\s*:/i;

function isSafeValue(value: unknown): value is string | number {
  if (typeof value === 'number') return Number.isFinite(value);
  if (typeof value !== 'string' || value.length > 180 || unsafeValue.test(value)) return false;
  return true;
}

/** Convert an A2UI component's optional style object into safe React styles. */
export function componentStyle(node: Types.AnyComponentNode): React.CSSProperties | undefined {
  const raw = (node.properties as Record<string, unknown> | undefined)?.style;
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return undefined;

  const style: Record<string, string | number> = {};
  for (const [property, value] of Object.entries(raw)) {
    if (propertyNames.has(property) && isSafeValue(value)) style[property] = value;
  }
  return Object.keys(style).length ? (style as React.CSSProperties) : undefined;
}
