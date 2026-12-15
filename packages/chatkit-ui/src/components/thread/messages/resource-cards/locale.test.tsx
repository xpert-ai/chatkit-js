import { act, render, screen } from '@testing-library/react';
import { createResourceCardContent } from '@xpert-ai/chatkit-types';
import { afterEach, expect, it } from 'vitest';
import { getLanguage, i18n, setLanguage } from '../../../../i18n';
import { MessageResourceCards } from './index';

const initial = getLanguage();

afterEach(() => {
  act(() => {
    setLanguage(initial);
  });
});

it('updates card actions without translating resource and file titles', () => {
  const card = createResourceCardContent({
    resource: { namespace: 'demo', type: 'report', id: 'one' },
    title: 'Delivery files',
    open: { target: 'workbench.view', viewKey: 'report' },
    content: [
      {
        kind: 'file-list',
        title: 'Files',
        files: [
          {
            id: 'one',
            title: '报告.pdf',
            file: { viewKey: 'report', fileKey: 'file', targetId: 'one' },
          },
        ],
      },
    ],
  });
  render(
    <MessageResourceCards
      message={{ id: 'reply', type: 'assistant', content: [card] }}
    />,
  );

  for (const [locale, open, download] of [
    ['zh-Hans', '打开', '下载'],
    ['zh-Hant', '開啟', '下載'],
    ['zh-TW', '開啟', '下載'],
    ['zh-HK', '開啟', '下載'],
    ['en-US', 'Open', 'Download'],
  ]) {
    act(() => {
      setLanguage(locale);
    });
    expect(
      screen.getByRole('button', { name: `${open} Delivery files` }),
    ).toBeVisible();
    expect(
      screen.getByRole('button', { name: `${download} 报告.pdf` }),
    ).toBeVisible();
  }
});

it('keeps the Simplified Chinese fallback for untranslated controls', () => {
  setLanguage('zh-TW');
  expect(getLanguage()).toBe('zh-Hant');
  expect(i18n.languages).toContain('zh-CN');
  expect(i18n.languages.indexOf('zh-CN')).toBeLessThan(
    i18n.languages.indexOf('en-US'),
  );
});
