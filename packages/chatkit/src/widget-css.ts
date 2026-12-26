/**
 * CSS supplied by a MessageWidget.
 *
 * The host does not assign semantic meaning to a Widget. A producer can style
 * any element it rendered, while the host prefixes every selector with the
 * current Widget shell. This keeps the stylesheet local to one Widget without
 * requiring A2UI component changes or a shared Card/Tile vocabulary.
 */

export type WidgetCssStyles = string;

const MAX_WIDGET_CSS_LENGTH = 16_384;
const BLOCK_AT_RULES = /^(?:@media|@supports|@container|@layer)\b/i;
const FORBIDDEN_AT_RULES = /^@(?!media\b|supports\b|container\b|layer\b)/i;

function removeComments(input: string): string | undefined {
  let output = '';
  let quote: string | undefined;
  for (let index = 0; index < input.length; index++) {
    const char = input[index];
    if (quote) {
      output += char;
      if (char === '\\') {
        const escaped = input[index + 1];
        if (escaped !== undefined) {
          output += escaped;
          index++;
        }
      } else if (char === quote) {
        quote = undefined;
      }
      continue;
    }
    if (char === '"' || char === "'") {
      quote = char;
      output += char;
      continue;
    }
    if (input[index] !== '/' || input[index + 1] !== '*') {
      output += char;
      continue;
    }
    const end = input.indexOf('*/', index + 2);
    if (end < 0) return;
    index = end + 1;
  }
  return output;
}

function skipQuoted(input: string, index: number): number {
  const quote = input[index];
  index++;
  for (; index < input.length; index++) {
    if (input[index] === '\\') {
      index++;
      continue;
    }
    if (input[index] === quote) return index + 1;
  }
  return -1;
}

function findTopLevelToken(input: string, start: number) {
  let parentheses = 0;
  let brackets = 0;
  for (let index = start; index < input.length; index++) {
    const char = input[index];
    if (char === '"' || char === "'") {
      index = skipQuoted(input, index);
      if (index < 0) return;
      index--;
      continue;
    }
    if (char === '\\') {
      index++;
      continue;
    }
    if (char === '(') parentheses++;
    else if (char === ')') {
      if (parentheses === 0) return;
      parentheses--;
    } else if (char === '[') brackets++;
    else if (char === ']') {
      if (brackets === 0) return;
      brackets--;
    } else if (!parentheses && !brackets && (char === '{' || char === ';')) {
      return { index, token: char } as const;
    }
  }
  return parentheses || brackets
    ? undefined
    : { index: input.length, token: '' as const };
}

function findClosingBrace(input: string, opening: number) {
  let depth = 1;
  let parentheses = 0;
  let brackets = 0;
  for (let index = opening + 1; index < input.length; index++) {
    const char = input[index];
    if (char === '"' || char === "'") {
      index = skipQuoted(input, index);
      if (index < 0) return;
      index--;
      continue;
    }
    if (char === '\\') {
      index++;
      continue;
    }
    if (char === '(') parentheses++;
    else if (char === ')' && parentheses > 0) parentheses--;
    else if (char === '[') brackets++;
    else if (char === ']' && brackets > 0) brackets--;
    else if (!parentheses && !brackets && char === '{') depth++;
    else if (!parentheses && !brackets && char === '}' && --depth === 0) {
      return { index };
    }
  }
  return;
}

function containsTopLevelBrace(input: string): boolean | undefined {
  let parentheses = 0;
  let brackets = 0;
  for (let index = 0; index < input.length; index++) {
    const char = input[index];
    if (char === '"' || char === "'") {
      index = skipQuoted(input, index);
      if (index < 0) return;
      index--;
      continue;
    }
    if (char === '\\') {
      index++;
      continue;
    }
    if (char === '(') parentheses++;
    else if (char === ')' && parentheses > 0) parentheses--;
    else if (char === '[') brackets++;
    else if (char === ']' && brackets > 0) brackets--;
    else if (!parentheses && !brackets && char === '{') return true;
  }
  return parentheses || brackets ? undefined : false;
}

function splitSelectors(input: string): string[] | undefined {
  const selectors: string[] = [];
  let start = 0;
  let parentheses = 0;
  let brackets = 0;
  for (let index = 0; index < input.length; index++) {
    const char = input[index];
    if (char === '"' || char === "'") {
      index = skipQuoted(input, index);
      if (index < 0) return;
      index--;
      continue;
    }
    if (char === '\\') {
      index++;
      continue;
    }
    if (char === '(') parentheses++;
    else if (char === ')') {
      if (parentheses === 0) return;
      parentheses--;
    } else if (char === '[') brackets++;
    else if (char === ']') {
      if (brackets === 0) return;
      brackets--;
    } else if (!parentheses && !brackets && char === ',') {
      const selector = input.slice(start, index).trim();
      if (!selector) return;
      selectors.push(selector);
      start = index + 1;
    }
  }
  if (parentheses || brackets) return;
  const selector = input.slice(start).trim();
  if (!selector) return;
  selectors.push(selector);
  return selectors;
}

function isSelectorIdentifierCharacter(char: string | undefined): boolean {
  return !!char && /[A-Za-z0-9_-]/.test(char);
}

function replaceExplicitRoots(
  selector: string,
  scope: string,
): { selector: string; found: boolean } {
  let output = '';
  let quote: string | undefined;
  let brackets = 0;
  let found = false;

  for (let index = 0; index < selector.length; index++) {
    const char = selector[index];
    if (quote) {
      output += char;
      if (char === '\\') {
        const escaped = selector[index + 1];
        if (escaped !== undefined) {
          output += escaped;
          index++;
        }
      } else if (char === quote) {
        quote = undefined;
      }
      continue;
    }
    if (char === '"' || char === "'") {
      quote = char;
      output += char;
      continue;
    }
    if (char === '\\') {
      output += char;
      const escaped = selector[index + 1];
      if (escaped !== undefined) {
        output += escaped;
        index++;
      }
      continue;
    }
    if (char === '[') {
      brackets++;
      output += char;
      continue;
    }
    if (char === ']') {
      brackets = Math.max(0, brackets - 1);
      output += char;
      continue;
    }
    if (brackets === 0 && char === '&') {
      output += scope;
      found = true;
      continue;
    }
    if (
      brackets === 0 &&
      selector.startsWith(':scope', index) &&
      !isSelectorIdentifierCharacter(selector[index + ':scope'.length])
    ) {
      output += scope;
      found = true;
      index += ':scope'.length - 1;
      continue;
    }
    output += char;
  }

  return { selector: output, found };
}

function scopeSelector(selector: string, scope: string): string | undefined {
  if (!selector || selector.includes('</style')) return;
  if (/^@/i.test(selector)) return;

  // `&` and `:scope` are explicit references to the Widget shell. Ordinary
  // selectors are descendants, so a producer may freely use tags, classes,
  // attributes, combinators and pseudo classes inside its own Widget. When an
  // explicit root reference appears inside a functional pseudo class such as
  // `:not(&)`, keep the whole transformed selector below the shell. Without
  // this ancestor prefix, the replacement would become a document-wide rule.
  const replaced = replaceExplicitRoots(selector, scope);
  if (!replaced.found) return `${scope} ${selector}`;
  return replaced.selector.trimStart().startsWith(scope)
    ? replaced.selector
    : `${scope} ${replaced.selector}`;
}

function scopeSelectorList(header: string, scope: string): string | undefined {
  const selectors = splitSelectors(header);
  if (!selectors) return;
  const scoped = selectors.map((selector) => scopeSelector(selector, scope));
  if (scoped.some((selector) => !selector)) return;
  return scoped.join(', ');
}

function scopeStyles(input: string, scope: string): string | undefined {
  const uncommented = removeComments(input);
  if (uncommented === undefined) return;
  // Comments are removed before serialization. Re-check the raw-text closing
  // tag after that pass so `</st/*...*/yle>` cannot escape the host `<style>`.
  if (/<\/style/i.test(uncommented)) return;
  const output: string[] = [];
  let index = 0;

  while (index < uncommented.length) {
    while (/\s/.test(uncommented[index] ?? '')) index++;
    if (index >= uncommented.length) break;

    const boundary = findTopLevelToken(uncommented, index);
    if (!boundary || boundary.token !== '{') return;
    const header = uncommented.slice(index, boundary.index).trim();
    if (!header) return;
    const closing = findClosingBrace(uncommented, boundary.index);
    if (!closing) return;
    const body = uncommented.slice(boundary.index + 1, closing.index);

    if (BLOCK_AT_RULES.test(header)) {
      const nested = scopeStyles(body, scope);
      if (nested === undefined) return;
      output.push(`${header}{${nested}}`);
    } else {
      if (FORBIDDEN_AT_RULES.test(header)) return;
      // A normal style rule contains declarations. Nested blocks would make it
      // possible to smuggle an unscoped rule through a declaration value.
      const containsNestedRule = containsTopLevelBrace(body);
      if (containsNestedRule === undefined || containsNestedRule) return;
      const selector = scopeSelectorList(header, scope);
      if (!selector) return;
      output.push(`${selector}{${body.trim()}}`);
    }
    index = closing.index + 1;
  }
  return output.join('');
}

/** Validate and retain the producer's stylesheet for the host scoping pass. */
export function readWidgetCss(input: unknown): WidgetCssStyles | undefined {
  if (typeof input !== 'string') return;
  if (
    input.length === 0 ||
    input.length > MAX_WIDGET_CSS_LENGTH ||
    /<\/style/i.test(input)
  )
    return;
  const probe = scopeStyles(input, '[data-widget-css-probe]');
  if (!probe) return;
  return input;
}

/** Prefix every selector with the current Widget shell and serialize it. */
export function renderWidgetCss(
  styles: WidgetCssStyles | undefined,
  scopeId: string,
): string | undefined {
  if (typeof styles !== 'string' || !/^[A-Za-z0-9_-]{1,64}$/.test(scopeId))
    return;
  return scopeStyles(styles, `[data-widget-css-id="${scopeId}"]`);
}
