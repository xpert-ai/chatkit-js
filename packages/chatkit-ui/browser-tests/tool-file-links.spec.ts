import { mkdtemp, realpath, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { expect, test } from '@playwright/test';
import { createServer, type ViteDevServer } from 'vite';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
let server: ViteDevServer;
let cache: string;
let origin: string;
test.beforeAll(async () => {
  cache = await mkdtemp(resolve(tmpdir(), 'chatkit-tool-files-'));
  server = await createServer({
    root,
    cacheDir: cache,
    server: {
      host: '127.0.0.1',
      port: 0,
      open: false,
      fs: {
        allow: [
          resolve(root, '../..'),
          await realpath(resolve(root, '../../node_modules')),
        ],
      },
    },
  });
  await server.listen();
  const localUrl = server.resolvedUrls?.local[0];
  if (!localUrl)
    throw new Error('The preview server did not expose a local URL');
  origin = localUrl;
});
test.afterAll(async () => {
  await server?.close();
  if (cache) await rm(cache, { recursive: true, force: true });
});

test('reopens the file tooltip when focus returns during its exit animation', async ({
  page,
}) => {
  await page.goto(`${origin}dev/tool-files/`);
  // Keep the outgoing portal mounted so the overlap is independent of CPU speed.
  await page.addStyleTag({
    content:
      '[data-slot="tooltip-content"][data-state="closed"] { animation-play-state: paused; }',
  });
  const link = page.getByRole('link', { name: 'verification.md', exact: true });
  const tooltip = page.locator('[data-slot="tooltip-content"]');
  await link.focus();
  await expect(page.getByRole('tooltip')).toBeVisible();
  await page.keyboard.press('Shift+Tab');
  await expect(tooltip).toHaveAttribute('data-state', 'closed');
  await page.keyboard.press('Tab');
  await expect(link).toBeFocused();
  await expect(link).toHaveAccessibleDescription(
    'sops/feature-pr-manual-20261211/stages/verification.md',
  );
  await expect(page.getByRole('tooltip')).toBeVisible();
});

for (const dark of [false, true]) {
  test(`file links, hover and keyboard (${dark ? 'dark/sharp/compact' : 'light/round/spacious'})`, async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1200, height: 800 });
    await page.goto(`${origin}dev/tool-files/${dark ? '?dark' : ''}`);
    const row = page.locator('[data-slot="tool-call-row"]').filter({
      has: page.getByRole('link', { name: 'verification.md', exact: true }),
    });
    const metadata = row.locator('[data-slot="tool-call-metadata"]');
    const link = row.getByRole('link');
    await expect(link).toHaveText('verification.md');
    await expect(row.locator('[data-lines-added]')).toHaveText('+2');
    await expect(row.locator('[data-lines-removed]')).toHaveText('−1');
    await expect(metadata).toHaveCSS('opacity', '0');
    await page.screenshot({ path: test.info().outputPath('idle.png') });
    await row.hover();
    await expect(metadata).toHaveCSS('opacity', '1');
    await link.hover();
    await expect(page.getByRole('tooltip')).toHaveText(
      'sops/feature-pr-manual-20261211/stages/verification.md',
    );
    await page.screenshot({ path: test.info().outputPath('hover.png') });
    await link.click();
    await expect(
      page.getByRole('complementary', { name: 'Workbench navigation' }),
    ).toHaveText('sops/feature-pr-manual-20261211/stages/verification.md');
    await expect(row.getByRole('button')).toHaveAttribute(
      'aria-expanded',
      'false',
    );
    await row.getByRole('button').focus();
    await page.mouse.move(0, 0);
    await expect(metadata).toHaveCSS('opacity', '1');
    await page.keyboard.press('Enter');
    await expect(row.getByRole('button')).toHaveAttribute(
      'aria-expanded',
      'true',
    );
    await page.keyboard.press('Enter');
    await page.keyboard.press('Tab');
    await expect(link).toBeFocused();
    await page.keyboard.press('Enter');
    await expect(row.getByRole('button')).toHaveAttribute(
      'aria-expanded',
      'false',
    );
    await page.getByRole('button', { name: '切换主题' }).click();
    await link.focus();
    await expect(page.getByRole('tooltip')).toBeVisible();
    const tooltip = page.locator('[data-slot="tooltip-content"]').first();
    await expect(tooltip).toHaveCSS(
      'border-top-left-radius',
      dark ? /[1-9]/ : '0px',
    );
    await page.setViewportSize({ width: 360, height: 740 });
    await link.scrollIntoViewIfNeeded();
    await expect(link).toBeInViewport();
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
    ).toBeLessThanOrEqual(360);
    await page.screenshot({ path: test.info().outputPath('narrow.png') });
  });
}
