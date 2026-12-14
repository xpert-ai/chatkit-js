import { mkdtemp, realpath, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { expect, test, type Locator } from '@playwright/test';
import { createServer, type ViteDevServer } from 'vite';

let server: ViteDevServer;
let cache: string;
let origin: string;
test.beforeAll(async () => {
  const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
  cache = await mkdtemp(resolve(tmpdir(), 'chatkit-theme-components-'));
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
  const url = server.resolvedUrls?.local[0];
  if (!url) throw new Error('No preview URL');
  origin = url;
});
test.afterAll(async () => {
  await server?.close();
  if (cache) await rm(cache, { recursive: true, force: true });
});
const radiusOf = (locator: Locator) =>
  locator.evaluate((element) => getComputedStyle(element).borderTopLeftRadius);

test('isolates baseline tokens and compares component size categories across themes', async ({
  page,
}) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.setViewportSize({ width: 1440, height: 1050 });
  await page.goto(`${origin}dev/theme-components/`);
  const before = page.frameLocator('[data-testid="baseline"]');
  const current = page.frameLocator('[data-testid="current"]');
  await expect(before.getByTestId('token-values')).toHaveText(
    'panel: 22px · item: 14px · padding: 24px · gap: 16px',
  );
  await expect(current.getByTestId('token-values')).toHaveText(
    'panel: 32px · item: 24px · padding: 20px · gap: 10px',
  );
  await expect(current.locator('[data-sample]')).toHaveCount(6);
  await expect
    .poll(() => radiusOf(current.getByTestId('button-sm')))
    .toBe('10px');
  await expect
    .poll(() => radiusOf(before.getByTestId('button-sm')))
    .toBe('10px');
  await expect.poll(() => radiusOf(current.getByTestId('keycap'))).toBe('4px');
  await expect
    .poll(() => radiusOf(current.getByTestId('checkbox')))
    .toBe('4px');
  await expect.poll(() => radiusOf(current.getByTestId('input'))).toBe('24px');
  await expect.poll(() => radiusOf(before.getByTestId('input'))).toBe('14px');
  await page.screenshot({
    path: test.info().outputPath('pill-spacious-comparison.png'),
    fullPage: true,
  });
  for (const radius of ['sharp', 'soft', 'round', 'pill']) {
    await page.getByLabel('圆角', { exact: true }).selectOption(radius);
    for (const density of ['compact', 'normal', 'spacious']) {
      await page.getByLabel('密度', { exact: true }).selectOption(density);
      const panel = { sharp: 0, soft: 10, round: 14, pill: 32 }[radius];
      await expect
        .poll(() => radiusOf(current.getByTestId('card')))
        .toBe(`${panel}px`);
      await expect
        .poll(() => radiusOf(before.getByTestId('card')))
        .toBe(`${radius === 'pill' ? 22 : panel}px`);
    }
  }
  await page.getByLabel('组件范围').selectOption('question');
  await expect(current.locator('[data-sample]')).toHaveCount(1);
  await current.getByRole('button', { name: /^1\. 本月数据$/ }).click();
  await expect(current.getByRole('status')).toHaveText('已提交');
  // State and global keyboard listeners in one iframe do not affect its sibling.
  await expect(
    before.getByRole('region', { name: '需要你的输入' }),
  ).toBeVisible();
  expect(errors).toEqual([]);
});

test('keeps open portals in sync with the outer toolbar and fits a narrow screen', async ({
  page,
}) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.setViewportSize({ width: 1440, height: 1050 });
  await page.goto(`${origin}dev/theme-components/?section=surfaces`);
  const before = page.frameLocator('[data-testid="baseline"]');
  const current = page.frameLocator('[data-testid="current"]');
  await current
    .getByRole('button', { name: '打开 Dialog', exact: true })
    .click();
  await before
    .getByRole('button', { name: '打开 Dialog', exact: true })
    .click();
  await expect.poll(() => radiusOf(current.getByRole('dialog'))).toBe('32px');
  await expect.poll(() => radiusOf(before.getByRole('dialog'))).toBe('22px');
  await page.getByLabel('圆角', { exact: true }).selectOption('sharp');
  await page.getByLabel('密度', { exact: true }).selectOption('compact');
  await page.getByLabel('外观', { exact: true }).selectOption('dark');
  for (const frame of [before, current]) {
    await expect.poll(() => radiusOf(frame.getByRole('dialog'))).toBe('0px');
    await expect(frame.locator('[data-chatkit-portal-root]')).toHaveClass(
      'dark',
    );
    await frame
      .getByRole('dialog')
      .getByRole('button', { name: '关闭', exact: true })
      .first()
      .click();
  }
  await current.getByRole('button', { name: '打开菜单' }).click();
  await expect(current.getByRole('menu')).toBeVisible();
  await page.getByLabel('圆角', { exact: true }).selectOption('pill');
  await expect.poll(() => radiusOf(current.getByRole('menu'))).toBe('32px');
  await current.getByRole('menuitem', { name: '重命名报告' }).click();
  await current.getByRole('button', { name: '打开 Popover' }).click();
  await expect
    .poll(() => radiusOf(current.locator('[data-slot="popover-content"]')))
    .toBe('32px');
  await current.getByLabel('Popover Input').press('Escape');
  await page.screenshot({
    path: test.info().outputPath('dark-surfaces.png'),
    fullPage: true,
  });
  await page.setViewportSize({ width: 390, height: 844 });
  await page.getByLabel('组件范围').selectOption('all');
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth),
  ).toBeLessThanOrEqual(390);
  for (const frame of [before, current]) {
    await expect(frame.locator('[data-sample]')).toHaveCount(6);
    expect(
      await frame
        .locator('html')
        .evaluate((element) => element.scrollWidth <= window.innerWidth),
    ).toBe(true);
  }
  expect(errors).toEqual([]);
});
