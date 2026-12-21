// The app uses Pierre's own themes. Keep Shiki's core API and lazy grammar
// loaders without pulling every bundled language and theme into dist/app.
import {
  createBundledHighlighter,
  createSingletonShorthands,
} from 'shiki/core';
import { createJavaScriptRegexEngine } from 'shiki/engine/javascript';
import { reviewLanguages } from '../src/workbench/file-review/review-languages';

export * from 'shiki/core';
export { createJavaScriptRegexEngine };
export { createOnigurumaEngine } from 'shiki/engine/oniguruma';
export { reviewLanguages as bundledLanguages };

export const createHighlighter = createBundledHighlighter({
  langs: reviewLanguages,
  themes: {},
  engine: createJavaScriptRegexEngine,
});
export const { codeToHtml } = createSingletonShorthands(createHighlighter);
