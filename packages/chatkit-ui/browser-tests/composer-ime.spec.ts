import { readFile } from 'node:fs/promises';
import { dirname, extname, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { expect, test } from '@playwright/test';
import type { ChatKitElement } from '../../web-component/src/ChatKitElement';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const hostOrigin = 'https://host.chatkit.test';
const contentTypes: Record<string, string> = {
  '.html': 'text/html',
  '.js': 'application/javascript',
  '.css': 'text/css',
  '.woff2': 'font/woff2',
  '.svg': 'image/svg+xml',
};

for (const crossOrigin of [false, true]) {
  test(`preserves the first IME composition during a late host focus command (${crossOrigin ? 'cross' : 'same'} origin)`, async ({
    page,
  }) => {
    const frameOrigin = crossOrigin ? 'https://frame.chatkit.test' : hostOrigin;
    const errors: string[] = [];
    page.on('pageerror', (error) => errors.push(error.message));
    await page.route('**/*', async (route) => {
      const url = new URL(route.request().url());
      if (![hostOrigin, frameOrigin].includes(url.origin)) return route.abort();
      if (url.origin === hostOrigin && url.pathname === '/host')
        return route.fulfill({
          contentType: 'text/html',
          body: `<!doctype html><button id="outside">Outside</button>
<script src="/web-component.js"></script><script>
const chat = document.createElement('xpertai-chatkit');
chat.style.cssText = 'display:block;width:900px;height:600px';
chat.setOptions({frameUrl: '${frameOrigin}/index.html',
  api: {apiUrl: '${frameOrigin}/api/ai', xpertId: 'assistant',
    getClientSecret: async () => ({secret: 'fixture-secret', organizationId: 'org'})},
  pet: false, history: {enabled: false}, workbench: {enabled: false}
});
document.body.append(chat);
</script>`,
        });
      if (url.pathname === '/web-component.js')
        return route.fulfill({
          contentType: 'application/javascript',
          body: await readFile(
            resolve(root, '../web-component/dist/xpert-chatkit.js'),
          ),
        });
      if (url.pathname.startsWith('/api/')) {
        if (url.pathname.endsWith('/assistants/assistant'))
          return route.fulfill({
            json: { assistant_id: 'assistant', name: 'IME test', config: {} },
          });
        if (url.pathname.endsWith('/models'))
          return route.fulfill({ json: { models: [], selectedModelId: null } });
        if (url.pathname.endsWith('/threads'))
          return route.fulfill({ json: [] });
        return route.fulfill({
          json: { items: [], total: 0, data: [], skills: [], plugins: [] },
        });
      }
      const appDirectory = resolve(root, 'dist/app');
      const file = resolve(
        appDirectory,
        `.${decodeURIComponent(url.pathname)}`,
      );
      if (!file.startsWith(appDirectory + sep)) return route.abort();
      try {
        return route.fulfill({
          contentType:
            contentTypes[extname(file)] ?? 'application/octet-stream',
          body: await readFile(file),
        });
      } catch {
        return route.fulfill({ status: 404, body: 'Missing fixture asset' });
      }
    });

    await page.goto(`${hostOrigin}/host`);
    const input = page
      .frameLocator('xpertai-chatkit iframe')
      .getByRole('textbox');
    await expect(input).toBeEditable();
    const focusFromHost = () =>
      page
        .locator('xpertai-chatkit')
        .evaluate((element) => (element as ChatKitElement).focusComposer());
    const cdp = await page.context().newCDPSession(page);
    // Repeat after clearing: the first empty edit and subsequent empty edits
    // must both survive the host's asynchronous initialization focus command.
    for (const attempt of [0, 1]) {
      if (attempt) await input.fill('');
      await input.click();
      await input.evaluate((element) => {
        element.dataset.compositionEnds = '0';
        element.addEventListener(
          'compositionend',
          () => {
            element.dataset.compositionEnds = String(
              Number(element.dataset.compositionEnds) + 1,
            );
          },
          { once: true },
        );
      });
      await cdp.send('Input.imeSetComposition', {
        text: 'n',
        selectionStart: 1,
        selectionEnd: 1,
      });
      await focusFromHost();
      // jsdom cannot reproduce iframe.focus() committing native preedit text.
      await expect(input).toHaveAttribute('data-composition-ends', '0');
      await expect(input).toBeFocused();
      await cdp.send('Input.imeSetComposition', {
        text: 'ni',
        selectionStart: 2,
        selectionEnd: 2,
      });
      await cdp.send('Input.insertText', { text: '你' });
      await expect(input).toHaveText('你');
      await expect(input).toHaveAttribute('data-composition-ends', '1');
    }
    await page.getByRole('button', { name: 'Outside' }).focus();
    await focusFromHost();
    await expect(input).toBeFocused();
    expect(errors).toEqual([]);
  });
}
