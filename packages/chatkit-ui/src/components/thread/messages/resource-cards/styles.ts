import { createContext } from 'react';
import { readResourceCardCss } from '@xpert-ai/chatkit-types';

type Styles = NonNullable<ReturnType<typeof readResourceCardCss>>;
export const ResourceStyles = createContext<Styles>({});

// Use only the protocol's freshly parsed properties, never a style tag or arbitrary selectors.
export function cardStyles(css?: string): Styles {
  const styles = readResourceCardCss(css) ?? {};
  for (const group of Object.values(styles)) {
    for (const [name, value] of Object.entries(group)) {
      if (
        /^(?:padding|gap|rowGap|columnGap)/.test(name) &&
        /(?:px|rem)$/.test(value)
      ) {
        group[name] =
          `calc(${value} * var(--density-spacing, var(--chat-density-scale, 1)))`;
      }
    }
  }
  return styles;
}
