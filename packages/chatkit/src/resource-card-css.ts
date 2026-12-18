const slots = [
  'card',
  'header',
  'title',
  'description',
  'body',
  'row',
  'label',
  'value',
] as const;
type Slot = (typeof slots)[number];
type Styles = Partial<Record<Slot, Record<string, string>>>;

const ink =
  /^var\(--(foreground|card-foreground|muted-foreground|primary|accent-foreground|destructive)\)$/;
const secondaryInk =
  /^color-mix\(in srgb, *var\(--card-foreground\) [789]\d%, *var\(--card\)\)$/;
const edge =
  /^var\(--(border|primary|accent-foreground|muted-foreground|destructive)\)$/;
const space =
  /^(?:0|(?:[1-9]|1[0-6])px|(?:0?\.\d{1,3}|1)rem|var\(--density-(?:gap|padding)\))$/;

// The first layer is opaque and keeps at least 80% of the card theme under
// text. Only the thin border outside the padding box can use saturated stops.
function cardBackground(value: string) {
  const layers = value.replace(/[ \t\n\r\f]+/g, ' ').split(/ padding-box, */);
  if (layers.length !== 2 || !layers[1].endsWith(' border-box')) return false;
  return (
    gradient(layers[0], true) &&
    gradient(layers[1].slice(0, -' border-box'.length), false)
  );
}

function gradient(layer: string, fill: boolean) {
  const start = /^linear-gradient\((\d{1,3})deg, */.exec(layer);
  if (!start || Number(start[1]) > 360) return false;
  // Consume every stop and delimiter. Arbitrary CSS functions and extra layers
  // must never pass through to the browser.
  const stop = fill
    ? /(?:var\(--card\)|color-mix\(in srgb, *var\(--card\) [89]\d%, *#[\da-fA-F]{6}\))(?: (?:100|\d{1,2})%)?(?:, *|\)$)/y
    : /#[\da-fA-F]{6}(?: (?:100|\d{1,2})%)?(?:, *|\)$)/y;
  stop.lastIndex = start[0].length;
  for (let count = 1; count <= 8; count++) {
    const match = stop.exec(layer);
    if (!match) return false;
    if (match[0].endsWith(')'))
      return count >= 2 && stop.lastIndex === layer.length;
  }
  return false;
}

function allowed(slot: Slot, property: string, value: string) {
  // Only leaf text may set inherited properties. Controls and notices are host-owned.
  if (
    slot === 'title' ||
    slot === 'description' ||
    slot === 'label' ||
    slot === 'value'
  ) {
    switch (property) {
      case 'color':
        return ink.test(value) || secondaryInk.test(value);
      case 'font-weight':
        return /^(?:[4-7]00|normal|bold)$/.test(value);
      case 'font-size': {
        const size = /^((?:0?\.\d{1,4}|1(?:\.\d{1,4})?))rem$/.exec(value);
        return !!size && Number(size[1]) >= 0.75 && Number(size[1]) <= 1.25;
      }
      case 'font-variant-numeric':
        return value === 'tabular-nums' || value === 'normal';
      case 'text-align':
        return /^(?:start|center|end|left|right)$/.test(value);
      default:
        return false;
    }
  }
  switch (property) {
    case 'background':
      return slot === 'card' && cardBackground(value);
    case 'background-color':
      return /^var\(--(card|muted|background|accent)\)$/.test(value);
    case 'border-color':
      return edge.test(value);
    case 'border':
    case 'border-inline-start':
    case 'border-inline-end':
    case 'border-top':
    case 'border-bottom': {
      if (
        slot === 'card' &&
        property === 'border' &&
        /^[1-3]px solid transparent$/.test(value)
      )
        return true;
      const border = /^[1-3]px (?:solid|dashed|dotted) (.+)$/.exec(value);
      return !!border && edge.test(border[1]);
    }
    case 'gap':
    case 'row-gap':
    case 'column-gap':
      return slot !== 'card' && space.test(value);
    case 'padding-block':
    case 'padding-inline':
    case 'padding':
      return space.test(value);
    default:
      return false;
  }
}

/**
 * Read the closed resource-card CSS subset into per-slot style properties.
 * No CSS selector, stylesheet or unvalidated declaration reaches the document.
 */
export function readResourceCardCss(input: unknown): Styles | undefined {
  if (typeof input !== 'string' || input.length > 2048 || !input.trim()) return;
  const styles: Styles = {};
  const rule = /\s*\.([a-z]+)\s*\{([^{}]*)\}\s*/y;
  while (rule.lastIndex < input.length) {
    const match = rule.exec(input);
    if (!match) return;
    const slot = slots.find((name) => name === match[1]);
    if (!slot) return;
    const values = (styles[slot] ??= {});
    const declarations = match[2].trim().replace(/;$/, '').split(';');
    for (const entry of declarations) {
      const colon = entry.indexOf(':');
      if (colon < 1) return;
      const property = entry.slice(0, colon).trim();
      const value = entry.slice(colon + 1).trim();
      if (!allowed(slot, property, value)) return;
      const key = property.replace(/-([a-z])/g, (_, c: string) =>
        c.toUpperCase(),
      );
      values[key] = value;
    }
  }
  return styles;
}
