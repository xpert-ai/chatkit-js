import { lazy, Suspense } from 'react';
import { render, screen } from '@testing-library/react';
import { afterEach, expect, it } from 'vitest';
import { setLanguage } from './i18n';
import { failStartupImport, StartupBoundary } from './StartupBoundary';

afterEach(() => {
  setLanguage('en-US');
});

it.each([
  ['en-US', 'Reload'],
  ['zh-CN', '重新加载'],
  ['zh-Hant', '重新載入'],
])(
  'shows a manual reload action for a failed entry import in %s',
  async (locale, label) => {
    setLanguage(locale);
    const Module = lazy(() =>
      Promise.reject(new TypeError('Chunk unavailable')).catch(
        failStartupImport,
      ),
    );
    render(
      <StartupBoundary>
        <Suspense fallback={null}>
          <Module />
        </Suspense>
      </StartupBoundary>,
    );
    expect(await screen.findByRole('alert')).toBeVisible();
    expect(screen.getByRole('button', { name: label })).toBeEnabled();
  },
);

it('does not convert unrelated rendering failures into startup failures', () => {
  const error = new Error('Unrelated render error');
  expect(() => StartupBoundary.getDerivedStateFromError(error)).toThrow(error);
});
