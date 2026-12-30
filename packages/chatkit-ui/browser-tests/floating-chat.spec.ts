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
  cache = await mkdtemp(resolve(tmpdir(), 'chatkit-floating-'));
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
test.beforeEach(async ({ page }) => {
  await page.addInitScript(() =>
    localStorage.setItem('chatkit:locale', 'zh-CN'),
  );
  await page.setViewportSize({ width: 1440, height: 1000 });
  await page.goto(`${origin}dev/workbench-start/?running`);
  // Measure the compact layout after the portaled composer has settled.
  await page.getByRole('textbox', { name: '消息' }).evaluate(async (input) => {
    await document.fonts.ready;
    const surface = input.closest('.chatkit-floating-chat-surface')!;
    await new Promise(requestAnimationFrame);
    await Promise.allSettled(
      surface
        .getAnimations({ subtree: true })
        .filter(
          (animation) =>
            animation.effect?.getComputedTiming().endTime !== Infinity,
        )
        .map((animation) => animation.finished),
    );
  });
});

test('reveals the header on hover and the transcript on focus, retaining draft and menu behavior', async ({
  page,
}) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  const layer = page.locator('.chatkit-floating-chat-layer');
  const surface = page.locator('.chatkit-floating-chat-surface');
  const header = page.locator('.chatkit-floating-chat-header');
  const input = page.getByRole('textbox', { name: '消息' });
  const messages = page.getByTestId('floating-preview-messages');
  await expect(input).toBeVisible();
  await expect(input).toHaveAttribute('data-placeholder', /处理中，已用时/);
  await expect(header).toBeHidden();
  await expect(messages).toBeHidden();
  const editor = await input.elementHandle();
  const before = await input.boundingBox();
  if (!before) throw new Error('Missing editor');
  const add = await page
    .getByRole('button', { name: '添加示例附件' })
    .boundingBox();
  const stop = await page
    .getByRole('button', { name: '停止', exact: true })
    .boundingBox();
  expect(add!.x).toBeLessThan(before.x);
  expect(stop!.x).toBeGreaterThan(before.x + before.width);
  expect(
    Math.abs(add!.y + add!.height / 2 - before.y - before.height / 2),
  ).toBeLessThan(3);
  await page.screenshot({ path: test.info().outputPath('compact.png') });

  await input.hover();
  await expect(header).toBeVisible();
  await expect(messages).toBeHidden();
  expect((await input.boundingBox())!.y).toBeCloseTo(before.y, 0);
  await page.screenshot({ path: test.info().outputPath('hover.png') });
  await page.getByRole('button', { name: /^对话菜单:/ }).click();
  const menu = page.getByRole('menu');
  await expect(menu).toBeVisible();
  await menu.hover();
  await expect(header).toBeVisible();
  await expect(layer).toHaveAttribute('data-floating-chat-mode', 'compact');
  await page.keyboard.press('Escape');
  await expect(menu).toBeHidden();
  const trigger = page.getByRole('button', { name: /^对话菜单:/ });
  await trigger.click();
  await page.getByRole('menuitem', { name: '重命名', exact: true }).click();
  const dialog = page.getByRole('dialog');
  await expect(dialog).toBeVisible();
  await expect(header).toBeVisible();
  await dialog.getByRole('button', { name: '取消', exact: true }).click();
  await expect(dialog).toBeHidden();
  await expect(trigger).toBeFocused();
  await expect(layer).toHaveAttribute('data-floating-chat-mode', 'compact');
  await page.getByRole('button', { name: '添加示例附件' }).click();
  await expect(page.getByText('示例界面.png', { exact: true })).toBeVisible();
  await expect(layer).toHaveAttribute('data-floating-chat-mode', 'compact');
  const attachment = await page
    .locator('[data-slot="composer-before-editor"]')
    .boundingBox();
  expect(attachment!.y + attachment!.height).toBeLessThanOrEqual(
    (await input.boundingBox())!.y,
  );

  await input.focus();
  await expect(layer).toHaveAttribute('data-floating-chat-mode', 'expanded');
  await expect(messages).toBeVisible();
  await page.getByRole('button', { name: /^对话菜单:/ }).click();
  await expect(menu).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(menu).toBeHidden();
  await expect(layer).toHaveAttribute('data-floating-chat-mode', 'expanded');
  await input.fill('保留未发送的草稿\n继续补充说明');
  const draft = await input.innerHTML();
  await messages.click();
  await expect(layer).toHaveAttribute('data-floating-chat-mode', 'expanded');
  await page.screenshot({ path: test.info().outputPath('focused.png') });
  await page.getByText('示例 Conversation', { exact: true }).click();
  await expect(layer).toHaveAttribute('data-floating-chat-mode', 'compact');
  await expect(header).toBeHidden();
  expect(await input.innerHTML()).toBe(draft);
  await expect(input).toContainText('继续补充说明');
  await expect(page.getByText('示例界面.png', { exact: true })).toBeVisible();
  expect(await editor!.evaluate((element) => element.isConnected)).toBe(true);

  await input.focus();
  await expect(messages).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(layer).toHaveAttribute('data-floating-chat-mode', 'compact');
  await expect(surface).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(layer).toHaveAttribute('data-floating-chat-mode', 'minimized');
  await page.getByRole('button', { name: /^展开对话:/ }).click();
  await expect(layer).toHaveAttribute('data-floating-chat-mode', 'expanded');
  await expect(messages).toBeVisible();
  await expect(input).toBeFocused();
  expect(await input.innerHTML()).toBe(draft);
  expect(errors).toEqual([]);
});

test('keeps inline controls usable across theme density, radius and narrow layouts', async ({
  page,
}) => {
  const input = page.getByRole('textbox', { name: '消息' });
  const surface = page.locator('.chatkit-floating-chat-surface');
  const header = page.locator('.chatkit-floating-chat-header');
  for (const dark of [false, true]) {
    await page.getByLabel('深色', { exact: true }).setChecked(dark);
    for (const sharp of [false, true]) {
      await page.getByLabel('直角', { exact: true }).setChecked(sharp);
      for (const compact of [true, false]) {
        await page.getByLabel('紧凑', { exact: true }).setChecked(compact);
        await page.mouse.move(0, 0);
        await expect(header).toBeHidden();
        await expect(input).toBeVisible();
        await expect
          .poll(() =>
            surface
              .locator('.chatkit-floating-chat-frame')
              .evaluate((element) =>
                parseFloat(getComputedStyle(element).borderTopLeftRadius),
              ),
          )
          .toBe(sharp ? 0 : 14 * (compact ? 0.75 : 1.25));
        await input.hover();
        await expect(header).toBeVisible();
        await input.focus();
        await expect(
          page.getByTestId('floating-preview-messages'),
        ).toBeVisible();
        await page.getByText('示例 Conversation', { exact: true }).click();
      }
    }
  }
  await page.getByLabel('窄屏', { exact: true }).check();
  await input.hover();
  const bounds = await surface.boundingBox();
  const stop = await page
    .getByRole('button', { name: '停止', exact: true })
    .boundingBox();
  expect(bounds!.width).toBeLessThan(390);
  expect(stop!.x + stop!.width).toBeLessThanOrEqual(bounds!.x + bounds!.width);
  expect((await input.boundingBox())!.width).toBeGreaterThan(150);
});

test('shows a dismissible completion above the composer without moving it, and never announces Stop', async ({
  page,
}) => {
  const input = page.getByRole('textbox', { name: '消息' });
  const notice = page.getByTestId('floating-chat-completion');
  await expect(input).toHaveAttribute('data-placeholder', /处理中/);
  const before = await input.boundingBox();
  await page.getByRole('button', { name: '模拟完成本轮' }).click();
  await expect(notice).toBeVisible();
  await expect(notice).toContainText('已完成 Workbench 对话框');
  await expect(input).toHaveAttribute('data-placeholder', '和 AI 一起工作');
  const card = await notice.boundingBox();
  const after = await input.boundingBox();
  expect(card!.y + card!.height).toBeLessThan(after!.y);
  expect(after!.y).toBeCloseTo(before!.y, 0);
  await page.screenshot({ path: test.info().outputPath('completed.png') });
  await page.getByRole('button', { name: '关闭完成通知' }).click();
  await expect(notice).toBeHidden();
  await page.getByRole('button', { name: '模拟开始新一轮' }).click();
  await expect(input).toHaveAttribute('data-placeholder', /处理中/);
  await page.getByRole('button', { name: '停止', exact: true }).click();
  await expect(notice).toBeHidden();
  await page.getByRole('button', { name: '模拟开始新一轮' }).click();
  await page.getByRole('button', { name: '模拟完成本轮' }).click();
  await page.getByRole('button', { name: /^查看完成的回复/ }).click();
  await expect(page.getByTestId('floating-preview-messages')).toBeVisible();
  await expect(notice).toBeHidden();
  await page.getByText('示例 Conversation', { exact: true }).click();
  await expect(notice).toBeHidden();
  await page.getByLabel('深色', { exact: true }).check();
  await page.getByLabel('紧凑', { exact: true }).check();
  await page.getByLabel('直角', { exact: true }).check();
  await page.getByRole('button', { name: '模拟开始新一轮' }).click();
  await page.getByRole('button', { name: '模拟完成本轮' }).click();
  await expect(notice).toBeVisible();
  await expect
    .poll(() =>
      notice.evaluate(
        (element) => getComputedStyle(element).borderTopLeftRadius,
      ),
    )
    .toBe('0px');
  await page.screenshot({
    path: test.info().outputPath('completed-dark-compact.png'),
  });
});

// Catch short transitions in the page before a Playwright round trip can miss
// them. A reversal must capture the new animation, not the paused original.
async function pauseNextMotion(locator: Locator) {
  await locator.evaluate((node) => {
    const existing = new Set(node.getAnimations());
    const capture = () => {
      if (!node.isConnected) return;
      const next = node.getAnimations().filter((item) => !existing.has(item));
      if (next.length) {
        next.forEach((animation) => animation.pause());
      } else {
        requestAnimationFrame(capture);
      }
    };
    requestAnimationFrame(capture);
  });
}

async function freezeMotion(locator: Locator, time: number) {
  return locator.evaluate(async (node, time) => {
    await new Promise(requestAnimationFrame);
    const animations = node.getAnimations();
    for (const animation of animations) {
      animation.pause();
      animation.currentTime = time;
    }
    return {
      count: animations.length,
      height: node.getBoundingClientRect().height,
      width: node.getBoundingClientRect().width,
      opacity: Number(getComputedStyle(node).opacity),
    };
  }, time);
}

async function finishMotion(locator: Locator) {
  await locator.evaluate((node) => {
    node.getAnimations().forEach((animation) => animation.finish());
  });
}

test('animates hover and both panel directions while keeping the editor at the bottom', async ({
  page,
}) => {
  const surface = page.locator('.chatkit-floating-chat-surface');
  const header = page.locator('.chatkit-floating-chat-header-reveal');
  const input = page.getByRole('textbox', { name: '消息' });
  const messages = page.getByTestId('floating-preview-messages');
  const compact = (await surface.boundingBox())!;
  const inputY = (await input.boundingBox())!.y;
  await pauseNextMotion(header);
  await input.hover();
  const opening = await freezeMotion(header, 80);
  expect(opening.count).toBeGreaterThan(0);
  expect(opening.height).toBeGreaterThan(0);
  expect(opening.opacity).toBeGreaterThan(0);
  expect(opening.opacity).toBeLessThan(1);
  expect((await input.boundingBox())!.y).toBeCloseTo(inputY, 0);
  await finishMotion(header);
  await pauseNextMotion(header);
  await page.mouse.move(0, 0);
  const closing = await freezeMotion(header, 80);
  expect(closing.count).toBeGreaterThan(0);
  expect(closing.height).toBeGreaterThan(0);
  expect(closing.opacity).toBeLessThan(1);
  await finishMotion(header);
  await expect(header).toBeHidden();

  await pauseNextMotion(surface);
  await input.focus();
  const expansion = await freezeMotion(surface, 90);
  expect(expansion.count).toBe(1);
  expect(expansion.height).toBeGreaterThan(compact.height);
  expect(expansion.width).toBeGreaterThan(compact.width);
  expect(expansion.width).toBeLessThan(800);
  expect((await input.boundingBox())!.y).toBeCloseTo(inputY, 0);
  await finishMotion(surface);
  await expect(surface).not.toHaveAttribute('data-floating-chat-animating');
  const expanded = (await surface.boundingBox())!;
  expect(expanded.height).toBeGreaterThan(expansion.height);
  await input.fill('草稿在动画中保留');
  const editor = await input.elementHandle();
  await Promise.all([pauseNextMotion(surface), pauseNextMotion(messages)]);
  await page.getByText('示例 Conversation', { exact: true }).click();
  const collapse = await freezeMotion(surface, 90);
  const textExit = await freezeMotion(messages, 80);
  expect(collapse.count).toBe(1);
  expect(collapse.height).toBeGreaterThan(compact.height);
  expect(collapse.height).toBeLessThan(expanded.height);
  expect(textExit.count).toBeGreaterThan(0);
  expect(textExit.opacity).toBeLessThan(1);
  await expect(messages).toHaveAttribute('inert');
  expect((await input.boundingBox())!.y).toBeCloseTo(inputY, 0);
  await finishMotion(messages);
  await finishMotion(surface);
  await expect(surface).not.toHaveAttribute('data-floating-chat-animating');
  expect((await surface.boundingBox())!.height).toBeCloseTo(compact.height, 0);
  expect(await editor!.evaluate((node) => node.isConnected)).toBe(true);
  await expect(input).toHaveText('草稿在动画中保留');
});

test('reverses an unfinished morph from its current geometry and honors reduced motion live', async ({
  page,
}) => {
  const surface = page.locator('.chatkit-floating-chat-surface');
  const input = page.getByRole('textbox', { name: '消息' });
  await pauseNextMotion(surface);
  await input.focus();
  const middle = await freezeMotion(surface, 70);
  expect(middle.count).toBe(1);
  await pauseNextMotion(surface);
  await page.getByText('示例 Conversation', { exact: true }).click();
  const reverse = await freezeMotion(surface, 0);
  expect(reverse.count).toBe(1);
  expect(reverse.height).toBeCloseTo(middle.height, 0);
  expect(reverse.width).toBeCloseTo(middle.width, 0);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await expect(surface).not.toHaveAttribute('data-floating-chat-animating');
  expect((await freezeMotion(surface, 0)).count).toBe(0);
  await input.focus();
  expect((await freezeMotion(surface, 0)).count).toBe(0);
  await expect(page.getByTestId('floating-preview-messages')).toBeVisible();
  await page.getByText('示例 Conversation', { exact: true }).click();
  await expect(page.getByTestId('floating-preview-messages')).toBeHidden();
  await input.hover();
  expect(
    (
      await freezeMotion(
        page.locator('.chatkit-floating-chat-header-reveal'),
        0,
      )
    ).count,
  ).toBe(0);
});

test('fades completion in and out without moving the composer, and disables departing controls', async ({
  page,
}) => {
  const input = page.getByRole('textbox', { name: '消息' });
  const before = (await input.boundingBox())!.y;
  const notice = page.locator('.chatkit-floating-chat-completion-motion');
  // Pause on mount and exit before a Playwright round trip can miss the fade.
  await page.locator('.chatkit-floating-chat-surface').evaluate((surface) => {
    const observer = new MutationObserver(() => {
      const card = surface.querySelector(
        '.chatkit-floating-chat-completion-motion',
      );
      if (!card) return;
      card.getAnimations().forEach((animation) => animation.pause());
      if (card.hasAttribute('inert')) observer.disconnect();
    });
    observer.observe(surface, {
      subtree: true,
      childList: true,
      attributeFilter: ['inert'],
    });
  });
  await page
    .getByRole('button', { name: '模拟完成本轮' })
    .evaluate((node: HTMLButtonElement) => node.click());
  const appearing = await freezeMotion(notice, 90);
  expect(appearing.count).toBe(1);
  expect(appearing.opacity).toBeGreaterThan(0);
  expect(appearing.opacity).toBeLessThan(1);
  expect((await input.boundingBox())!.y).toBeCloseTo(before, 0);
  await finishMotion(notice);
  await page
    .getByRole('button', { name: '关闭完成通知' })
    .evaluate((node: HTMLButtonElement) => node.click());
  const departing = await freezeMotion(notice, 90);
  expect(departing.count).toBe(1);
  expect(departing.opacity).toBeGreaterThan(0);
  expect(departing.opacity).toBeLessThan(1);
  await expect(notice).toHaveAttribute('inert');
  await expect(notice).toHaveAttribute('aria-hidden', 'true');
  expect((await input.boundingBox())!.y).toBeCloseTo(before, 0);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await expect(notice).toHaveCount(0);
  await page.getByRole('button', { name: '模拟开始新一轮' }).click();
  await page.getByRole('button', { name: '模拟完成本轮' }).click();
  expect((await freezeMotion(notice, 0)).count).toBe(0);
  await expect(notice).toHaveCSS('opacity', '1');
  await page.getByRole('button', { name: '关闭完成通知' }).click();
  await expect(notice).toHaveCount(0);
});

test('retains separately dragged anchors and keeps the completion inside the workbench', async ({
  page,
}) => {
  const surface = page.locator('.chatkit-floating-chat-surface');
  const header = page.locator('.chatkit-floating-chat-header');
  const input = page.getByRole('textbox', { name: '消息' });
  await input.hover();
  await expect(header).toBeVisible();
  await finishMotion(page.locator('.chatkit-floating-chat-header-reveal'));
  await header.focus();
  await header.press('ArrowUp');
  await header.press('ArrowLeft');
  const compact = (await surface.boundingBox())!;
  await input.focus();
  await expect(surface).not.toHaveAttribute('data-floating-chat-animating');
  await header.focus();
  await header.press('ArrowUp');
  await header.press('ArrowUp');
  await header.press('ArrowRight');
  const expanded = (await surface.boundingBox())!;
  await page.getByText('示例 Conversation', { exact: true }).click();
  await expect(surface).not.toHaveAttribute('data-floating-chat-animating');
  await input.hover();
  await header.focus();
  await expect
    .poll(async () => (await surface.boundingBox())!.height)
    .toBeCloseTo(compact.height, 0);
  expect((await surface.boundingBox())!.y).toBeCloseTo(compact.y, 0);
  expect((await surface.boundingBox())!.x).toBeCloseTo(compact.x, 0);
  await input.focus();
  await expect(surface).not.toHaveAttribute('data-floating-chat-animating');
  expect((await surface.boundingBox())!.y).toBeCloseTo(expanded.y, 0);
  expect((await surface.boundingBox())!.x).toBeCloseTo(expanded.x, 0);
  await page.getByText('示例 Conversation', { exact: true }).click();
  await expect(surface).not.toHaveAttribute('data-floating-chat-animating');
  await input.hover();
  await header.focus();
  for (let i = 0; i < 60; i++) await header.press('ArrowUp');
  await page.getByRole('button', { name: '模拟完成本轮' }).click();
  const notice = page.getByTestId('floating-chat-completion');
  await expect(notice).toBeVisible();
  const bounds = (await page
    .locator('.chatkit-floating-chat-layer')
    .boundingBox())!;
  expect((await notice.boundingBox())!.y).toBeGreaterThanOrEqual(bounds.y);
});

test('morphs between the panel and the moved launcher, restoring directly to expanded messages', async ({
  page,
}) => {
  const layer = page.locator('.chatkit-floating-chat-layer');
  const surface = page.locator('.chatkit-floating-chat-surface');
  const launcher = page.locator('.chatkit-floating-chat-launcher');
  const input = page.getByRole('textbox', { name: '消息' });
  const editor = await input.elementHandle();
  await input.focus();
  await input.fill('最小化也要保留的草稿');
  await page.getByText('示例 Conversation', { exact: true }).click();
  await expect(surface).not.toHaveAttribute('data-floating-chat-animating');
  await input.hover();
  await finishMotion(page.locator('.chatkit-floating-chat-header-reveal'));
  const start = (await surface.boundingBox())!;
  await pauseNextMotion(surface);
  await page.getByRole('button', { name: '最小化对话' }).click();
  const minimizing = await freezeMotion(surface, 70);
  expect(minimizing.count).toBe(1);
  expect(minimizing.width).toBeGreaterThan(
    (await launcher.boundingBox())!.width,
  );
  expect(minimizing.width).toBeLessThan(start.width);
  expect(minimizing.height).toBeGreaterThan(0);
  expect(minimizing.opacity).toBeGreaterThan(0);
  expect(minimizing.opacity).toBeLessThan(1);
  expect((await surface.boundingBox())!.x).toBeGreaterThan(start.x);
  await expect(surface).toHaveAttribute('inert');
  await expect(surface).toHaveAttribute('aria-hidden', 'true');
  await expect(launcher).toBeFocused();
  await finishMotion(surface);
  await expect(surface).toBeHidden();
  await expect(surface).not.toHaveAttribute('data-floating-chat-exit');
  await launcher.press('ArrowLeft');
  await launcher.press('ArrowUp');
  const origin = (await launcher.boundingBox())!;
  await pauseNextMotion(surface);
  await launcher.click();
  const first = await freezeMotion(surface, 0);
  expect(first.count).toBe(1);
  expect(first.width).toBeCloseTo(origin.width, 0);
  expect((await surface.boundingBox())!.x).toBeCloseTo(origin.x, 0);
  expect((await surface.boundingBox())!.y).toBeCloseTo(origin.y, 0);
  const expanding = await freezeMotion(surface, 90);
  expect(expanding.width).toBeGreaterThan(origin.width);
  expect(expanding.width).toBeLessThan(800);
  await expect(layer).toHaveAttribute('data-floating-chat-mode', 'expanded');
  await expect(launcher).toHaveAttribute('inert');
  await expect(input).toBeFocused();
  await finishMotion(surface);
  await expect(launcher).toBeHidden();
  await expect(page.getByTestId('floating-preview-messages')).toBeVisible();
  await expect(input).toHaveText('最小化也要保留的草稿');
  expect(await editor!.evaluate((node) => node.isConnected)).toBe(true);

  // Reverse midway through minimizing an expanded panel, without a jump.
  await pauseNextMotion(surface);
  await page.getByRole('button', { name: '最小化对话' }).click();
  const middle = await freezeMotion(surface, 70);
  expect(middle.count).toBe(1);
  await pauseNextMotion(surface);
  await launcher.click();
  const reversed = await freezeMotion(surface, 0);
  expect(reversed.count).toBe(1);
  expect(reversed.width).toBeCloseTo(middle.width, 0);
  expect(reversed.height).toBeCloseTo(middle.height, 0);
  await finishMotion(surface);
  await expect(surface).not.toHaveAttribute('data-floating-chat-exit');
  await expect(launcher).not.toHaveAttribute('data-floating-chat-exit');
  await expect(input).toBeFocused();
  await expect(input).toHaveText('最小化也要保留的草稿');
});

test('scales the launcher icon with density and immediately settles minimize/restore with reduced motion', async ({
  page,
}) => {
  const surface = page.locator('.chatkit-floating-chat-surface');
  const launcher = page.locator('.chatkit-floating-chat-launcher');
  const input = page.getByRole('textbox', { name: '消息' });
  await input.hover();
  await pauseNextMotion(surface);
  await page.getByRole('button', { name: '最小化对话' }).click();
  expect((await freezeMotion(surface, 60)).count).toBe(1);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await expect(surface).toBeHidden();
  await expect(launcher).toHaveCSS('opacity', '1');
  await expect(page.locator('[data-floating-chat-exit]')).toHaveCount(0);
  for (const compact of [true, false]) {
    await page.getByLabel('紧凑', { exact: true }).setChecked(compact);
    await page.getByLabel('深色', { exact: true }).setChecked(compact);
    await page.getByLabel('直角', { exact: true }).setChecked(compact);
    const dimensions = await launcher.evaluate((node) => ({
      size: node.getBoundingClientRect().width,
      icon: node.querySelector('svg')!.getBoundingClientRect().width,
      radius: parseFloat(getComputedStyle(node).borderTopLeftRadius),
    }));
    expect(dimensions.icon / dimensions.size).toBeGreaterThan(0.45);
    expect(dimensions.icon / dimensions.size).toBeLessThan(0.55);
    expect(dimensions.icon).toBeGreaterThanOrEqual(21);
    if (compact) expect(dimensions.radius).toBe(0);
    else expect(dimensions.radius).toBeGreaterThan(0);
  }
  await page.getByLabel('窄屏', { exact: true }).check();
  await launcher.focus();
  await launcher.press('Enter');
  await expect(input).toBeFocused();
  await expect(page.getByTestId('floating-preview-messages')).toBeVisible();
  expect((await freezeMotion(surface, 0)).count).toBe(0);
  await expect(launcher).toBeHidden();
  await expect(page.locator('[data-floating-chat-exit]')).toHaveCount(0);
  await page.getByRole('button', { name: '最小化对话' }).click();
  await expect(surface).toBeHidden();
  expect((await freezeMotion(launcher, 0)).count).toBe(0);
  await page.screenshot({
    path: test.info().outputPath('launcher-spacious.png'),
  });
});
