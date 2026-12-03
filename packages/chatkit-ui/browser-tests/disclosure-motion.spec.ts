import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { expect, test, type Locator } from '@playwright/test';
import { createServer, type ViteDevServer } from 'vite';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
let server: ViteDevServer;
let cache: string;
let origin: string;
test.beforeAll(async () => {
  cache = await mkdtemp(resolve(tmpdir(), 'chatkit-disclosures-'));
  server = await createServer({
    root,
    cacheDir: cache,
    server: { host: '127.0.0.1', port: 0, open: false },
  });
  await server.listen();
  origin = server.resolvedUrls!.local[0];
});
test.afterAll(async () => {
  await server?.close();
  if (cache) await rm(cache, { recursive: true, force: true });
});

async function toggleAtMiddle(trigger: Locator) {
  return trigger.evaluate(async (button: HTMLButtonElement) => {
    const findPanel = () =>
      document
        .getElementById(button.getAttribute('aria-controls')!)
        ?.closest<HTMLElement>('[data-slot="animated-disclosure"]');
    const before = findPanel();
    button.click();
    await new Promise(requestAnimationFrame);
    const panel = findPanel() ?? before;
    if (!panel) throw new Error('Disclosure panel missing');
    const animation = panel.getAnimations()[0];
    if (animation) {
      animation.pause();
      animation.currentTime = 90;
    }
    return {
      animations: panel.getAnimations().length,
      height: panel.getBoundingClientRect().height,
      fullHeight: panel.scrollHeight,
      inert: panel.inert,
      hidden: panel.getAttribute('aria-hidden'),
    };
  });
}

async function finish(panel: Locator) {
  await panel.evaluate((node) =>
    node.getAnimations().forEach((animation) => animation.finish()),
  );
  await expect
    .poll(() => panel.evaluate((node) => node.getAnimations().length))
    .toBe(0);
}

for (const dark of [false, true]) {
  test(`tools, reasoning and activity lists animate (${dark ? 'dark/sharp/compact' : 'light/round/spacious'})`, async ({
    page,
  }) => {
    await page.goto(`${origin}dev/disclosures/${dark ? '?dark' : ''}`);
    const tools = page.getByRole('region', { name: 'Tools', exact: true });
    const group = tools.getByRole('button').first();
    const groupPanel = tools
      .locator('[data-slot="animated-disclosure"]')
      .first();
    const opening = await toggleAtMiddle(group);
    expect(opening.animations).toBe(1);
    expect(opening.height).toBeGreaterThan(0);
    expect(opening.height).toBeLessThan(opening.fullHeight);
    await finish(groupPanel);

    const row = tools.getByRole('button', { name: /Read example file/ });
    const rowPanel = tools.locator('[data-slot="animated-disclosure"]').nth(1);
    expect((await toggleAtMiddle(row)).animations).toBe(1);
    await finish(rowPanel);
    await expect(rowPanel).toContainText('example.txt');
    const closing = await toggleAtMiddle(row);
    expect(closing.height).toBeGreaterThan(0);
    expect(closing.height).toBeLessThan(closing.fullHeight);
    expect(closing.inert).toBe(true);
    expect(closing.hidden).toBe('true');
    await finish(rowPanel);
    await expect(rowPanel).toBeHidden();
    await expect(rowPanel).toBeEmpty();

    const reasoning = page.getByRole('region', {
      name: 'Reasoning',
      exact: true,
    });
    const thought = reasoning.getByRole('button');
    const thoughtPanel = reasoning.locator('[data-slot="animated-disclosure"]');
    expect((await toggleAtMiddle(thought)).animations).toBe(1);
    await finish(thoughtPanel);
    await expect(thoughtPanel).toContainText('Report the findings.');

    const activity = page.getByRole('button', { name: 'Activity list' });
    const activityPanel = page
      .getByRole('region', { name: 'Activities', exact: true })
      .locator('[data-slot="animated-disclosure"]');
    const input = page.getByLabel('Preserved input');
    await input.fill('Retain edited value');
    expect((await toggleAtMiddle(activity)).animations).toBe(1);
    await finish(activityPanel);
    await expect(page.locator('#activity-list')).toHaveCount(0);
    await expect(input).toBeHidden();
    expect((await toggleAtMiddle(activity)).animations).toBe(1);
    await finish(activityPanel);
    await expect(input).toHaveValue('Retain edited value');
    const height = (await activityPanel.boundingBox())!.height;
    await page.getByRole('button', { name: 'Append activity' }).click();
    await expect
      .poll(async () => (await activityPanel.boundingBox())!.height)
      .toBeGreaterThan(height);
    await page.screenshot({ path: test.info().outputPath('expanded.png') });

    const message = page.getByRole('region', {
      name: 'Long message',
      exact: true,
    });
    const text = message.locator('[data-human-text-preview]');
    const collapsedHeight = (await text.boundingBox())!.height;
    await message.getByRole('button').click();
    await expect
      .poll(async () => (await text.boundingBox())!.height)
      .toBeGreaterThan(collapsedHeight);
    await message.getByRole('button').click();
    await expect
      .poll(async () => (await text.boundingBox())!.height)
      .toBeCloseTo(collapsedHeight, 0);

    const files = page.getByRole('region', {
      name: 'Delivered files',
      exact: true,
    });
    const cards = files.getByRole('button', { name: 'Open attachment.pdf' });
    await expect(cards).toHaveCount(3);
    const moreFiles = files.getByRole('button', {
      name: 'Show more (6 remaining)',
    });
    await expect(moreFiles).toHaveCSS('border-top-color', 'rgba(0, 0, 0, 0)');
    await expect(moreFiles).toHaveCSS('background-color', 'rgba(0, 0, 0, 0)');
    await expect(moreFiles).toHaveCSS('height', dark ? '32px' : '40px');
    await moreFiles.click();
    await expect(cards).toHaveCount(9);
    const extraFiles = files.locator('[data-slot="animated-disclosure"]');
    await expect
      .poll(() => extraFiles.evaluate((node) => node.getAnimations().length))
      .toBe(0);
    await files.scrollIntoViewIfNeeded();
    await page.screenshot({
      path: test.info().outputPath('delivered-files-expanded.png'),
      fullPage: true,
    });
    await files.getByRole('button', { name: 'Show less' }).press('Enter');
    await expect(cards).toHaveCount(3);
    await expect(extraFiles).toBeEmpty();
    await expect(moreFiles).toBeFocused();
    await expect(moreFiles).toHaveCSS('height', dark ? '32px' : '40px');
    await page.screenshot({
      path: test.info().outputPath('delivered-files-collapsed.png'),
      fullPage: true,
    });
  });
}

test('rapid reversal continues from the current frame and keyboard collapse restores focus', async ({
  page,
}) => {
  await page.goto(`${origin}dev/disclosures/`);
  const activity = page.getByRole('button', { name: 'Activity list' });
  const panel = page
    .getByRole('region', { name: 'Activities', exact: true })
    .locator('[data-slot="animated-disclosure"]');
  const closing = await toggleAtMiddle(activity);
  const reversal = await activity.evaluate(
    async (button: HTMLButtonElement) => {
      button.click();
      await new Promise(requestAnimationFrame);
      const panel = document
        .getElementById('activity-list')!
        .closest<HTMLElement>('[data-slot="animated-disclosure"]')!;
      const animation = panel.getAnimations()[0];
      animation.pause();
      animation.currentTime = 0;
      return panel.getBoundingClientRect().height;
    },
  );
  expect(reversal).toBeCloseTo(closing.height, 0);
  await finish(panel);
  await expect(activity).toHaveAttribute('aria-expanded', 'true');
  await activity.focus();
  await page.keyboard.press('Enter');
  await expect(panel).toBeHidden();
  await expect(activity).toBeFocused();
});

test('reduced motion switches immediately and cancels in-flight animation', async ({
  page,
}) => {
  await page.goto(`${origin}dev/disclosures/`);
  const activity = page.getByRole('button', { name: 'Activity list' });
  const panel = page
    .getByRole('region', { name: 'Activities', exact: true })
    .locator('[data-slot="animated-disclosure"]');
  await toggleAtMiddle(activity);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await expect(panel).toBeHidden();
  expect((await toggleAtMiddle(activity)).animations).toBe(0);
  await expect(panel).toBeVisible();
  expect((await toggleAtMiddle(activity)).height).toBe(0);
  await expect(panel).toBeHidden();
});

test('the complete process animates without hiding the final answer or resetting tool disclosure', async ({
  page,
}) => {
  await page.goto(`${origin}dev/disclosures/`);
  const process = page.getByRole('region', {
    name: 'Assistant process',
    exact: true,
  });
  const toggle = process.getByRole('button').first();
  const panel = process
    .locator('[data-slot="animated-disclosure"]')
    .filter({ has: page.locator('[data-tool-timeline]') });
  await toggle.click();
  await expect(panel).toBeVisible();
  await expect
    .poll(() => panel.evaluate((node) => node.getAnimations().length))
    .toBe(0);
  const group = process
    .locator('[data-tool-timeline]')
    .getByRole('button')
    .first();
  await group.click();
  await expect(group).toHaveAttribute('aria-expanded', 'true');

  await toggle.evaluate((button: HTMLButtonElement) => button.click());
  const closing = await panel.evaluate((node) => {
    const animation = node.getAnimations()[0];
    if (!animation) throw new Error('Process did not animate');
    animation.pause();
    animation.currentTime = 90;
    return node.getBoundingClientRect().height;
  });
  expect(closing).toBeGreaterThan(0);
  await expect(
    process.getByText('The final answer stays visible.'),
  ).toBeVisible();
  await finish(panel);
  await expect(panel).toBeHidden();
  await toggle.click();
  await expect(group).toHaveAttribute('aria-expanded', 'true');
  await expect(
    process.getByText('The final answer stays visible.'),
  ).toBeVisible();
});

for (const surface of ['Activities', 'Tools']) {
  test(`closing completion never restores height or shifts surrounding content (${surface})`, async ({
    page,
  }) => {
    await page.goto(`${origin}dev/disclosures/`);
    const region = page.getByRole('region', { name: surface, exact: true });
    const trigger = region.getByRole('button').first();
    const panel = region.locator('[data-slot="animated-disclosure"]').first();
    if (surface === 'Tools') {
      await toggleAtMiddle(trigger);
      await finish(panel);
    }
    await toggleAtMiddle(trigger);
    const frames = await panel.evaluate(async (node) => {
      const sibling = node.closest('section')!.nextElementSibling!;
      const sample = () => ({
        height: node.getBoundingClientRect().height,
        siblingTop: sibling.getBoundingClientRect().top,
      });
      const animation = node.getAnimations()[0];
      // Include the finish event itself: polling only the settled DOM misses the flash.
      animation.currentTime = 180;
      const endpoint = sample();
      const finished = new Promise<ReturnType<typeof sample>>((resolve) => {
        animation.addEventListener('finish', () => resolve(sample()), {
          once: true,
        });
      });
      animation.finish();
      const finishEvent = await finished;
      await new Promise(requestAnimationFrame);
      const firstPaint = sample();
      await new Promise(requestAnimationFrame);
      return [endpoint, finishEvent, firstPaint, sample()];
    });
    for (const frame of frames) {
      expect(frame.height).toBe(0);
      expect(frame.siblingTop).toBeCloseTo(frames[0].siblingTop, 0);
    }
    await expect(panel).toBeHidden();
    await expect
      .poll(() => panel.evaluate((node) => node.getAnimations().length))
      .toBe(0);
  });
}
