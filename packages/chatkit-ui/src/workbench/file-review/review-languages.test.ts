import { expect, it } from 'vitest';
import { createHighlighter, bundledLanguages } from '../../../build/diff-shiki';

it('loads the review grammars with the app highlighter without the full Shiki catalog', async () => {
  expect(bundledLanguages).not.toHaveProperty('emacs-lisp');
  const highlighter = await createHighlighter({
    langs: ['typescript', 'python', 'markdown'],
    themes: [],
  });
  try {
    expect(highlighter.getLoadedLanguages()).toEqual(
      expect.arrayContaining(['typescript', 'python', 'markdown']),
    );
  } finally {
    highlighter.dispose();
  }
});
