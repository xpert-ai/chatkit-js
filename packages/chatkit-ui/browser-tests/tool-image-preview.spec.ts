import { mkdtemp, readFile, realpath, rm } from 'node:fs/promises';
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
  cache = await mkdtemp(resolve(tmpdir(), 'chatkit-image-preview-'));
  server = await createServer({
    root,
    cacheDir: cache,
    server: {
      host: '127.0.0.1',
      port: 0,
      open: false,
      // Isolated source snapshots may reuse a read-only dependency tree.
      fs: {
        allow: [
          resolve(root, '../..'),
          await realpath(resolve(root, '../../node_modules')),
        ],
      },
    },
  });
  await server.listen();
  origin = server.resolvedUrls!.local[0];
});
test.afterAll(async () => {
  await server?.close();
  if (cache) await rm(cache, { recursive: true, force: true });
});

for (const dark of [false, true]) {
  test(`compact thumbnails and full image preview (${dark ? 'dark/sharp/compact' : 'light/round/spacious'})`, async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1440, height: 960 });
    await page.goto(`${origin}dev/tool-images/${dark ? '?dark' : ''}`);
    await expect(
      page.getByRole('button', { name: '已查看 1 张图像' }),
    ).toBeVisible();
    const thumbnail = page.getByRole('button', { name: '查看ChatKit 架构图' });
    await expect(thumbnail).toBeVisible();
    await expect(thumbnail.getByRole('img')).toHaveJSProperty('complete', true);
    const size = await thumbnail.boundingBox();
    expect(size!.width).toBe(dark ? 120 : 200);
    expect(size!.height).toBeLessThan(120);
    expect(await thumbnail.textContent()).toBe('');
    await page.screenshot({ path: test.info().outputPath('thumbnail.png') });

    await thumbnail.click();
    const dialog = page.getByRole('dialog', { name: 'ChatKit 架构图' });
    await expect(dialog).toBeVisible();
    const image = dialog.getByRole('img');
    await expect(image).toHaveJSProperty('naturalWidth', 2816);
    await expect(dialog).toHaveCSS('width', '1440px');
    const initial = await image.boundingBox();
    expect(initial!.width).toBeGreaterThan(1100);
    expect(initial!.height).toBeLessThan(900);
    await expect(dialog.getByRole('toolbar').getByRole('button')).toHaveCount(
      3,
    );
    await page.screenshot({ path: test.info().outputPath('lightbox.png') });
    await dialog.getByRole('button', { name: '放大', exact: true }).click();
    await expect
      .poll(async () => (await image.boundingBox())!.width)
      .toBeGreaterThan(initial!.width);
    await dialog.getByRole('button', { name: '复位并适应窗口' }).click();
    await expect
      .poll(async () => (await image.boundingBox())!.width)
      .toBeCloseTo(initial!.width, 0);

    const downloaded = page.waitForEvent('download');
    await dialog.getByRole('button', { name: '下载', exact: true }).click();
    const file = await downloaded;
    expect(file.suggestedFilename()).toBe('ChatKit 架构图.png');
    const data = await readFile((await file.path())!);
    expect([...data.subarray(0, 8)]).toEqual([137, 80, 78, 71, 13, 10, 26, 10]);
    await page.keyboard.press('Escape');
    await expect(dialog).not.toBeVisible();
    await expect(thumbnail).toBeFocused();

    await page.setViewportSize({ width: 360, height: 740 });
    await thumbnail.click();
    await expect(dialog).toHaveCSS('width', '360px');
    await expect(
      dialog.getByRole('button', { name: '关闭图片预览' }),
    ).toBeInViewport();
    await expect(dialog.getByRole('toolbar')).toBeInViewport();
    await page.screenshot({
      path: test.info().outputPath('mobile-lightbox.png'),
    });
    await dialog.getByRole('button', { name: '关闭图片预览' }).click();
    await expect(thumbnail).toBeFocused();
  });
}
