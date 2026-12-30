import { createServer, type Server } from 'node:http';
import { readFile } from 'node:fs/promises';
import { dirname, extname, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { expect, test as base } from '@playwright/test';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
let origin: string;
const host = `<!doctype html><html><body style="margin:0;height:100vh">
<script src="/web-component.js"></script><script>
const element = document.createElement('xpertai-chatkit');
element.style.cssText='display:block;width:100vw;height:100vh';
const query = new URLSearchParams(location.search);
element.setOptions({ frameUrl:location.origin+'/index.html', initialThread:query.get('thread')||'branch-a',
 api:{apiUrl:location.origin+'/api/ai',xpertId:'assistant',getClientSecret:async()=>({secret:'fixture-secret',organizationId:query.get('org')||'org'})},
 theme:{colorScheme:query.get('dark')?'dark':'light',radius:query.get('dark')?'sharp':'round',density:query.get('dark')?'compact':'spacious'},
 pet:false, history:{enabled:false}, workbench:{enabled:false}
});document.body.append(element);
</script></body></html>`;

const test = base.extend({
  page: async ({ page }, providePage) => {
    await page.route('**/*', async (route) => {
      const url = new URL(route.request().url());
      if (url.origin !== origin) return route.abort();
      if (url.pathname === '/host' || url.pathname === '/index.html')
        return route.continue();
      if (url.pathname === '/web-component.js')
        return route.fulfill({
          contentType: 'application/javascript',
          body: await readFile(
            resolve(root, '../web-component/dist/xpert-chatkit.js'),
          ),
        });
      if (/\/threads\/branch-[ab]\/stream$/.test(url.pathname))
        return route.continue();
      if (url.pathname.startsWith('/api/')) {
        if (url.pathname.endsWith('/runs/stream')) {
          return route.fulfill({
            status: 400,
            json: { message: 'Rejected for fixture' },
          });
        }
        if (url.pathname.endsWith('/public-conversations')) {
          const project = url.pathname.split('/').at(-2);
          return route.fulfill({
            json: {
              projectName: project,
              assistantName: 'Public assistant',
              historyAvailable: true,
              items: [
                {
                  id: project,
                  title: 'Project ' + project,
                  kind: 'conversation',
                  updatedAt: '2026-12-29T08:00:00Z',
                },
              ],
            },
          });
        }
        if (url.pathname.includes('/public-conversations/')) {
          const project = url.pathname.split('/').at(-2);
          return route.fulfill({
            json: { messages: [{ role: 'ai', text: 'Read only ' + project }] },
          });
        }
        const controlBranch = url.pathname.match(
          /\/threads\/(branch-[ab])\/control-view$/,
        )?.[1];
        if (controlBranch)
          return route.fulfill({
            json: {
              version: 1,
              threadId: controlBranch,
              runId: null,
              revision: '1',
              state: 'idle',
              actions: {
                canSend: true,
                canQueue: false,
                canPause: false,
                canResume: false,
                canTerminate: false,
                canRetry: false,
                canRespond: false,
              },
            },
          });
        if (url.pathname.endsWith('/threads'))
          return route.fulfill({ json: [] });
        const branch = url.pathname.match(/\/threads\/(branch-[ab])$/)?.[1];
        if (branch)
          return route.fulfill({
            json: {
              thread_id: branch,
              status: 'idle',
              metadata: { id: 'conversation' },
              conversation: {
                id: 'conversation',
                threadId: branch,
                xpertId: 'assistant',
                status: 'idle',
                projectId: null,
              },
            },
          });
        if (url.pathname.endsWith('/assistants/assistant'))
          return route.fulfill({
            json: { assistant_id: 'assistant', name: 'Draft test', config: {} },
          });
        if (url.pathname.endsWith('/conversations/conversation'))
          return route.fulfill({
            json: {
              id: 'conversation',
              threadId: 'branch-a',
              xpertId: 'assistant',
              status: 'idle',
              projectId: null,
            },
          });
        if (url.pathname.endsWith('/runs') || url.pathname.endsWith('/views'))
          return route.fulfill({ json: [] });
        if (url.pathname.endsWith('/models'))
          return route.fulfill({ json: { models: [], selectedModelId: null } });
        return route.fulfill({
          json: { items: [], total: 0, data: [], skills: [], plugins: [] },
        });
      }
      const file = resolve(
        root,
        'dist/app',
        `.${decodeURIComponent(url.pathname)}`,
      );
      if (!file.startsWith(resolve(root, 'dist/app') + sep))
        return route.abort();
      try {
        const mime: Record<string, string> = {
          '.html': 'text/html',
          '.js': 'application/javascript',
          '.css': 'text/css',
          '.woff2': 'font/woff2',
          '.svg': 'image/svg+xml',
        };
        return route.fulfill({
          contentType: mime[extname(file)] ?? 'application/octet-stream',
          body: await readFile(file),
        });
      } catch {
        return route.fulfill({ status: 404, body: 'Missing fixture asset' });
      }
    });
    await providePage(page);
  },
});

let activityServer: Server;
test.beforeAll(async () => {
  activityServer = createServer(async (request, response) => {
    if (request.url?.startsWith('/host')) {
      response.writeHead(200, { 'Content-Type': 'text/html' });
      response.end(host);
      return;
    }
    if (request.url?.startsWith('/index.html')) {
      response.writeHead(200, { 'Content-Type': 'text/html' });
      response.end(await readFile(resolve(root, 'dist/app/index.html')));
      return;
    }
    response.writeHead(200, {
      'Content-Type': 'text/event-stream',
      'Cache-Control': 'no-cache',
      'Access-Control-Allow-Origin': '*',
    });
    const threadId =
      request.url?.match(/threads\/(branch-[ab])/)?.[1] ?? 'branch-a';
    response.write(
      `event: thread.snapshot\ndata: ${JSON.stringify({ version: 1, threadId, runs: [], cards: [] })}\n\n`,
    );
  });
  await new Promise<void>((resolve) =>
    activityServer.listen(0, '127.0.0.1', resolve),
  );
  const address = activityServer.address();
  if (!address || typeof address === 'string')
    throw new Error('Missing fixture address');
  origin = `http://127.0.0.1:${address.port}`;
});
test.afterAll(async () => {
  activityServer.closeAllConnections();
  await new Promise<void>((resolve) => activityServer.close(() => resolve()));
});

test('keeps only the selected display project across iframe reloads', async ({
  page,
}) => {
  const shell = page.frameLocator('xpertai-chatkit iframe');
  const editor = shell.getByRole('textbox');
  const chatRequests: string[] = [];
  await page.goto(origin + '/host');
  await expect(editor).toBeEditable();
  for (const project of ['alpha', 'beta']) {
    const directory = () =>
      page.waitForRequest((request) =>
        new URL(request.url()).pathname.endsWith(
          '/slots/agent.workbench/views',
        ),
      );
    const opened = directory();
    await page.locator('xpertai-chatkit').evaluate((element, id) => {
      if (
        !('setOptions' in element) ||
        typeof element.setOptions !== 'function'
      )
        throw new Error('Missing host');
      element.setOptions({
        initialThread: 'private',
        api: {
          apiUrl: location.origin + '/api/ai',
          xpertId: 'assistant',
          projectId: id,
          getClientSecret: async () => ({
            secret: 'display',
            organizationId: 'org',
          }),
        },
        workbench: { readOnly: true },
      });
    }, project);
    expect((await opened).headers()['x-xpert-view-project-id']).toBe(project);
    await expect(editor).toBeDisabled();
    await expect(shell.getByText('Read only ' + project)).toBeVisible();
    const frame = page
      .frames()
      .find((item) => item.parentFrame() === page.mainFrame());
    if (!frame) throw new Error('Missing hosted ChatKit frame');
    const encoded = new URL(frame.url()).hash.slice(1);
    const decoded = JSON.parse(
      Buffer.from(encoded, 'base64url').toString('utf8'),
    );
    expect(decoded.options.api.projectId).toBe(project);
    expect(decoded.options.workbench).toEqual({ readOnly: true });
    expect(decoded.options.initialThread).toBeUndefined();
    expect(JSON.stringify(decoded)).not.toContain('fixture-secret');
    const watch = (request: import('@playwright/test').Request) => {
      if (
        /\/(threads|assistants|conversations|runs)\b/.test(
          new URL(request.url()).pathname,
        )
      )
        chatRequests.push(request.method());
    };
    page.on('request', watch);
    const reloaded = directory();
    await frame.evaluate(() => window.location.reload());
    expect((await reloaded).headers()['x-xpert-view-project-id']).toBe(project);
    await expect(shell.getByRole('alert')).toBeVisible();
    await expect(editor).toBeDisabled();
    await expect(shell.getByText('Read only ' + project)).toBeVisible();
    page.off('request', watch);
    expect(chatRequests).toEqual([]);
  }
});

for (const dark of [false, true]) {
  test(`restores drafts without extra host configuration and isolates organizations and branches (${dark ? 'dark' : 'light'})`, async ({
    page,
  }) => {
    const errors: string[] = [];
    let sends = 0;
    page.on('pageerror', (error) => errors.push(error.message));
    page.on('request', (request) => {
      if (new URL(request.url()).pathname.endsWith('/runs/stream')) sends++;
    });
    const surface = page.frameLocator('xpertai-chatkit iframe');
    const input = surface.getByRole('textbox');
    const url = `${origin}/host?${dark ? 'dark=1&' : ''}`;
    const text = 'Draft protection\n\n  第二行 with spaces\nLast line';
    await page.goto(url);
    await expect(input).toBeEditable();
    await input.fill(text);
    await page.reload();
    await expect.poll(() => input.textContent()).toBe(text);
    await expect(input).toBeEditable();
    expect(sends).toBe(0);
    await page.goto(url + 'thread=branch-b');
    await expect(input).toBeEmpty();
    await input.fill('Branch B');
    await page.goto(url + 'org=other');
    await expect(input).toBeEmpty();
    await input.fill('Other organization draft');
    await page.goto(url);
    await expect.poll(() => input.textContent()).toBe(text);
    await surface
      .locator('[data-slot="composer-send-button"][type="submit"]')
      .click();
    await expect.poll(() => sends).toBe(1);
    await expect.poll(() => input.textContent()).toBe(text);
    await page.reload();
    await expect.poll(() => input.textContent()).toBe(text);
    await input.fill('');
    await page.reload();
    await expect(input).toBeEmpty();
    expect(errors).toEqual([]);
    expect(sends).toBe(1);
  });
}

test('a recovered draft remains editable while reading older messages', async ({
  page,
}) => {
  await page.setViewportSize({ width: 520, height: 640 });
  const items = Array.from({ length: 16 }, (_, index) => ({
    id: String(index),
    role: index % 2 ? 'ai' : 'human',
    content: `Message ${index}`,
  }));
  await page.route('**/conversations/conversation/messages/search', (route) =>
    route.fulfill({ json: { items, total: items.length } }),
  );
  const surface = page.frameLocator('xpertai-chatkit iframe');
  const input = surface.getByRole('textbox');
  await page.goto(origin + '/host');
  await input.fill('Unsent draft');
  await page.reload();
  await expect(input).toHaveText('Unsent draft');
  await expect(
    surface.locator('[data-slot="composer-before-editor"]'),
  ).toBeVisible();
  await page.mouse.move(260, 210);
  await page.mouse.wheel(0, -600);
  await expect(
    surface.locator('[data-slot="composer-input-shell"]'),
  ).toHaveAttribute('data-layout', 'compact');
  await expect(input).toBeVisible();
  await input.click();
  await input.press('End');
  await page.keyboard.insertText(' edited');
  await expect(input).toHaveText('Unsent draft edited');
});

const read = 'sandbox.service.read';
const stop = 'sandbox.service.stop';
const service = {
  id: 'service-1',
  conversationId: 'conversation',
  provider: 'local-shell-sandbox',
  workingDirectory: '/workspace',
  name: 'Preview service',
  command: 'preview',
  status: 'running',
};

for (const { role, allowedActions } of [
  { role: 'visitor', allowedActions: [] },
  { role: 'reader', allowedActions: [read] },
  { role: 'editor', allowedActions: [read, stop] },
]) {
  test(`applies ${role} sandbox grants to the hosted thread`, async ({
    page,
  }) => {
    const requests: string[] = [];
    const listPath = '/api/ai/sandbox/threads/branch-a/services';
    const stopPath = listPath + '/service-1/stop';
    let stopped = false;
    await page.route('**/sandbox/**', async (route) => {
      const request = route.request();
      const { pathname } = new URL(request.url());
      requests.push(`${request.method()} ${pathname}`);
      if (pathname === stopPath && request.method() === 'POST') {
        stopped = true;
        return route.fulfill({ json: { ...service, status: 'stopped' } });
      }
      return route.fulfill({ json: stopped ? [] : [service] });
    });
    // Keep the grant response pending while the thread and composer load.
    let release!: () => void;
    const pending = new Promise<void>((resolve) => {
      release = resolve;
    });
    const capabilities = '**/assistants/assistant/runtime-capabilities*';
    await page.route(capabilities, async (route) => {
      await pending;
      return route.fulfill({
        json: { skills: [], plugins: [], allowedActions },
      });
    });
    await page.route('**/runs/stream*', (route) =>
      route.fulfill({
        contentType: 'text/event-stream',
        body: 'event: messages\ndata: "Hosted reply"\n\n',
      }),
    );
    const surface = page.frameLocator('xpertai-chatkit iframe');
    const input = surface.getByRole('textbox');
    await page.goto(origin + '/host' + (role === 'editor' ? '?dark=1' : ''));
    await expect(input).toBeEditable();
    expect(requests).toEqual([]);
    const response = page.waitForResponse(capabilities);
    release();
    await response;
    const button = surface.getByRole('button', { name: 'Stop service' });
    if (role === 'visitor') {
      await input.fill('Hello');
      await surface
        .locator('[data-slot="composer-send-button"][type="submit"]')
        .click();
      await expect(
        surface.getByText('Hosted reply', { exact: true }),
      ).toBeVisible();
      await expect(button).toHaveCount(0);
      expect(requests).toEqual([]);
      return;
    }
    await expect(
      surface.getByText(service.name, { exact: true }),
    ).toBeVisible();
    expect(requests).toEqual([`GET ${listPath}`]);
    if (role === 'reader') {
      await expect(button).toBeDisabled();
      return;
    }
    await button.click();
    await expect(button).toHaveCount(0);
    expect(requests).toEqual([
      `GET ${listPath}`,
      `POST ${stopPath}`,
      `GET ${listPath}`,
    ]);
  });
}
