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
  cache = await mkdtemp(resolve(tmpdir(), 'chatkit-user-question-'));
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

for (const dark of [false, true]) {
  test(`ordinary question (${dark ? 'dark/sharp/compact' : 'light/round/spacious'})`, async ({
    page,
  }) => {
    const errors: string[] = [];
    page.on('pageerror', (error) => errors.push(error.message));
    await page.setViewportSize({ width: 1200, height: 900 });
    await page.goto(`${origin}dev/user-question/${dark ? '?dark' : ''}`);
    const card = page.getByRole('region', { name: '需要你的输入' });
    const send = page.getByRole('button', { name: '发送', exact: true });
    await expect(card.locator('strong').first()).toHaveText(
      '这次报告要使用哪个数据范围？',
    );
    await expect(card.locator('code')).toHaveText('current_month');
    await expect(card.getByRole('listitem')).toHaveCount(2);
    await expect(send).toBeDisabled();
    await expect(
      card.locator('[data-slot="question-card-header"]'),
    ).toContainText('问题');
    await expect(card.getByRole('button', { name: '关闭问题' })).toBeVisible();
    const numbers = card.locator('[data-slot="question-card-option-number"]');
    await expect(numbers).toHaveText(['1', '2']);
    await expect(numbers.first()).toHaveCSS('border-top-width', '1px');
    const footer = card.locator('[data-slot="question-card-footer"]');
    await expect(footer.getByPlaceholder('或自行撰写回复')).toBeVisible();
    await expect(footer.getByRole('button', { name: '跳过' })).toBeVisible();
    await expect(footer.getByRole('button', { name: /语音/ })).toHaveCount(0);
    const inputBox = await footer
      .locator('[data-slot="input-group"]')
      .boundingBox();
    const sendBox = await send.boundingBox();
    expect(
      inputBox &&
        sendBox &&
        Math.abs(
          inputBox.y + inputBox.height / 2 - sendBox.y - sendBox.height / 2,
        ),
    ).toBeLessThan(10);
    await expect(footer.getByRole('textbox')).toHaveAttribute(
      'data-slot',
      'textarea',
    );
    await expect(send).toHaveAttribute('data-slot', 'button');
    expect(
      await numbers
        .first()
        .evaluate((element) =>
          parseFloat(getComputedStyle(element).paddingLeft),
        ),
    ).toBeGreaterThan(0);
    expect(
      await numbers
        .first()
        .evaluate((element) =>
          parseFloat(getComputedStyle(element).paddingRight),
        ),
    ).toBeGreaterThan(0);
    expect(
      await card
        .getByRole('button', { name: /^1\. 使用本月数据$/ })
        .evaluate((element) =>
          parseFloat(getComputedStyle(element).paddingLeft),
        ),
    ).toBeGreaterThan(0);
    await page.screenshot({
      path: test.info().outputPath('question.png'),
      fullPage: true,
    });
    const firstOption = card.getByRole('button', {
      name: /^1\. 使用本月数据$/,
    });
    await firstOption.click();
    await expect(card).toHaveCount(0);
    await expect(page.getByTestId('receipt')).toContainText(
      '"purpose": "clarification"',
    );
    await expect(page.getByTestId('receipt')).toContainText(
      '"value": "使用本月数据"',
    );
    await expect(page.getByTestId('receipt')).toContainText(
      '"schemaVersion": 1',
    );
    await page.getByRole('button', { name: '重新提问' }).click();
    await page.setViewportSize({ width: 360, height: 740 });
    const custom = card.getByRole('textbox');
    await custom.fill('最近一季度');
    await custom.press('Enter');
    await custom.pressSequentially('Only completed orders');
    await expect(card).toBeVisible();
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
    ).toBeLessThanOrEqual(360);
    await send.scrollIntoViewIfNeeded();
    await expect(send).toBeInViewport();
    await page.screenshot({
      path: test.info().outputPath('narrow.png'),
      fullPage: true,
    });
    await custom.press('Control+Enter');
    await expect(page.getByTestId('receipt')).toContainText('"type": "other"');
    await expect(page.getByTestId('receipt')).toContainText(
      '最近一季度\\nOnly completed orders',
    );
    await page.getByRole('button', { name: '重新提问' }).click();
    await page.getByRole('button', { name: '切换主题' }).click();
    await card.getByRole('button', { name: /^2\. 使用全部历史数据$/ }).focus();
    await page.keyboard.press('Space');
    await expect(card).toHaveCount(0);
    await expect(page.getByTestId('receipt')).toContainText(
      '"value": "使用全部历史数据"',
    );
    await page.getByRole('button', { name: '重新提问' }).click();
    await card.getByRole('textbox').focus();
    await page.keyboard.press('Escape');
    await expect(page.getByTestId('receipt')).toContainText(
      '"status": "cancelled"',
    );
    await expect(page.getByTestId('receipt')).toContainText('"answers": []');
    await page.getByRole('button', { name: '重新提问' }).click();
    await card.getByRole('button', { name: '跳过' }).click();
    await expect(page.getByTestId('receipt')).toContainText(
      '"status": "cancelled"',
    );
    await page.getByRole('button', { name: '重新提问' }).click();
    await card.getByRole('button', { name: '关闭问题' }).click();
    await expect(page.getByTestId('receipt')).toContainText(
      '"status": "cancelled"',
    );
    expect(errors).toEqual([]);
  });
}

test('shared controls inherit density, radius and custom theme variables', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1200, height: 900 });
  await page.goto(`${origin}dev/user-question/`);
  const card = page.getByRole('region', { name: '需要你的输入' });
  const send = card.getByRole('button', { name: '发送', exact: true });
  const group = card.locator('[data-slot="input-group"]');
  const number = card
    .locator('[data-slot="question-card-option-number"]')
    .first();
  const heights: number[] = [];
  const paddings: number[] = [];
  for (const density of ['紧凑', '标准', '宽松']) {
    await page.getByRole('combobox', { name: '密度' }).click();
    await page.getByRole('option', { name: density, exact: true }).click();
    for (const radius of ['直角', '柔和', '圆角', '胶囊']) {
      await page.getByRole('combobox', { name: '圆角' }).click();
      await page.getByRole('option', { name: radius, exact: true }).click();
      await expect
        .poll(async () => {
          const buttonRadius = await send.evaluate(
            (element) => getComputedStyle(element).borderTopLeftRadius,
          );
          const fieldRadius = await group.evaluate(
            (element) => getComputedStyle(element).borderTopLeftRadius,
          );
          return (
            buttonRadius === fieldRadius &&
            (radius === '直角'
              ? buttonRadius === '0px'
              : parseFloat(buttonRadius) > 0)
          );
        })
        .toBe(true);
      const buttonRadius = await send.evaluate(
        (element) => getComputedStyle(element).borderTopLeftRadius,
      );
      expect(parseFloat(buttonRadius)).toBeGreaterThanOrEqual(0);
      if (radius === '直角') {
        await expect(number).toHaveCSS('border-top-left-radius', '0px');
        expect(buttonRadius).toBe('0px');
      } else expect(parseFloat(buttonRadius)).toBeGreaterThan(0);
      const buttonHeight = await send.evaluate(
        (element) => element.getBoundingClientRect().height,
      );
      const fieldHeight = await group.evaluate(
        (element) => element.getBoundingClientRect().height,
      );
      expect(Math.abs(fieldHeight - buttonHeight)).toBeLessThanOrEqual(2);
    }
    heights.push(
      await send.evaluate((element) => element.getBoundingClientRect().height),
    );
    paddings.push(
      await number.evaluate((element) =>
        parseFloat(getComputedStyle(element).paddingLeft),
      ),
    );
  }
  expect(heights[0]).toBeLessThan(heights[1]);
  expect(heights[1]).toBeLessThan(heights[2]);
  expect(paddings[0]).toBeGreaterThan(0);
  expect(paddings[0]).toBeLessThan(paddings[1]);
  expect(paddings[1]).toBeLessThan(paddings[2]);
  await page.screenshot({
    path: test.info().outputPath('spacious-pill.png'),
    fullPage: true,
  });
  await group.evaluate((element) => {
    const theme = element.closest<HTMLElement>('[data-radius]');
    if (!theme) throw new Error('Theme surface missing');
    theme.style.setProperty('--chat-item-radius', '13px');
  });
  await expect(group).toHaveCSS('border-top-left-radius', '13px');
  await expect(send).toHaveCSS('border-top-left-radius', '13px');
  await group.locator('[data-slot="input-group-addon"]').click();
  await expect(group.getByRole('textbox')).toBeFocused();
});
