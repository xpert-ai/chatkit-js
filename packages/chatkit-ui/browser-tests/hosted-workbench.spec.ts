import { readFile } from 'node:fs/promises';
import { dirname, extname, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { expect, test, type Page } from '@playwright/test';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const origin = 'http://localhost';
const key = 'bid.view-provider__bid.studio';
const manifest = {
  key,
  title: 'Bid Studio',
  hostType: 'agent',
  slot: 'agent.workbench',
  source: { provider: 'bid' },
  workbench: { openMode: 'auto' },
  clientCommands: [{ key: 'workbench.navigation.open' }],
  dataSource: { mode: 'platform' },
  view: {
    type: 'remote_component',
    runtime: 'react',
    protocolVersion: 1,
    component: { isolation: 'iframe', entry: 'bid' },
    dataSource: { mode: 'platform' },
  },
};

// Exercise the production Web Component -> ChatKit -> sandboxed Remote View
// protocol. The fixture replaces business data, never the navigation code.
const remote = `<!doctype html><html><body>
<output id="selection"></output><input aria-label="Draft" value="Draft stays mounted">
<button id="create">Create project A</button><button id="open">Open project B</button>
<button id="review">Review</button><output id="receipt"></output>
<script>
let context, sequence=0;
function post(type, data={}) { parent.postMessage({channel:'xpertai.remote_component',protocolVersion:1,type,
  instanceId:context?.instanceId,scopeRevision:context?.scopeRevision,...data},'*'); }
addEventListener('message',event=>{ const msg=event.data;
 if(msg.channel!=='xpertai.remote_component')return;
 if(msg.type==='init'){context=msg;document.querySelector('#selection').textContent=JSON.stringify(msg.initialQuery);}
 if(msg.type==='clientCommandResult')document.querySelector('#receipt').textContent=JSON.stringify(msg);
});
function openProject(id) { post('invokeClientCommand',{ requestId:String(++sequence),commandKey:'workbench.navigation.open',
 payload:{target:'assistant.project',projectId:'workspace-'+id,viewKey:'${key}',selectionId:id,
 parameters:{view:'workflow',projectId:id,mode:'score',section:'authoring',writingMode:'directory'}}}); }
document.querySelector('#create').onclick=()=>openProject('created');
document.querySelector('#open').onclick=()=>openProject('b');
document.querySelector('#review').onclick=()=>post('invokeClientCommand',{requestId:String(++sequence),commandKey:'workbench.navigation.open',
 payload:{target:'workbench.view',viewKey:'${key}',selectionId:context.initialQuery.selectionId,
 parameters:{...context.initialQuery.parameters,section:'review'}}});
post('ready');
</script></body></html>`;

const host = `<!doctype html><html><body style="margin:0;height:100vh">
<script src="/web-component.js"></script><script>
const element=document.createElement('xpertai-chatkit');
const dark=new URLSearchParams(location.search).has('dark');
element.style.cssText='display:block;width:100vw;height:100vh';
let state;
function restore() {
 const query=new URLSearchParams(location.search);
 state={projectId:query.get('project')||'workspace-a',view:{viewKey:'${key}',selectionId:query.get('bid')||'a',
 parameters:{view:'workflow',projectId:query.get('bid')||'a',mode:'score',section:query.get('section')||'authoring',writingMode:'directory'}}};
 if(query.get('layoutField')==='first')state.view={viewKey:state.view.viewKey,layout:'maximized',...state.view};
 if(query.get('layoutField')==='last')state.view.layout='maximized';
 if(query.has('closed'))state.view=null;
 apply();
}
function persist(next) {
 if(JSON.stringify(next)===JSON.stringify(state))return;
 state=next;
 const query=new URLSearchParams({project:next.projectId,bid:next.view?.selectionId||'',section:next.view?.parameters?.section||''});
 if(!next.view)query.set('closed','1');
 history.pushState(null,'','/host?'+query);apply();
}
function apply(isDark=dark) { element.setOptions({frameUrl:location.origin+'/index.html',sessionKey:'navigation-test',
 theme:isDark?{colorScheme:'dark',radius:'sharp',density:'compact'}:{colorScheme:'light',radius:'round',density:'spacious'},
 api:{apiUrl:location.origin+'/api/ai',xpertId:'assistant',projectId:state.projectId,getClientSecret:async()=>({secret:'fixture-secret',organizationId:'fixture-org'})},
 initialThread:null,workbench:{enabled:true,viewRail:{enabled:true},...(new URLSearchParams(location.search).has('local')?{}:{navigation:state,onNavigationChange:persist}),
 onClientCommand:async request=>{ const p=request.payload;
  if(p.target!=='assistant.project')return {success:false,code:'unsupported'};
  persist({projectId:p.projectId,view:{viewKey:p.viewKey,selectionId:p.selectionId,parameters:p.parameters}});
  return {success:true,status:'opened'};
 }}}); }
restore();document.body.append(element);addEventListener('popstate',restore);
</script></body></html>`;

async function installWorkbench(page: Page, withSecondView = false) {
  const second = { ...manifest, key: 'notes', title: 'Notes' };
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  const requests: string[] = [];
  await page.route('**/*', async (route) => {
    const url = new URL(route.request().url());
    if (url.origin !== origin) return route.abort();
    if (url.pathname === '/host')
      return route.fulfill({ contentType: 'text/html', body: host });
    if (url.pathname === '/web-component.js')
      return route.fulfill({
        contentType: 'application/javascript',
        body: await readFile(
          resolve(root, '../web-component/dist/xpert-chatkit.js'),
        ),
      });
    if (url.pathname.includes('/api/')) {
      requests.push(url.pathname);
      if (url.pathname.endsWith('/views'))
        return route.fulfill({
          json: [
            manifest,
            ...(withSecondView ? [second] : []),
            {
              ...manifest,
              key: 'other-plugin',
              title: 'Outer plugin',
              view: { type: 'raw_json' },
              workbench: { openMode: 'auto' },
            },
          ],
        });
      if (url.pathname.endsWith('/manifest'))
        return route.fulfill({
          json: url.pathname.endsWith('/notes/manifest') ? second : manifest,
        });
      if (url.pathname.endsWith('/remote-component/entry'))
        return route.fulfill({ contentType: 'text/html', body: remote });
      if (url.pathname.endsWith('/assistants/assistant'))
        return route.fulfill({
          json: {
            assistant_id: 'assistant',
            name: 'Bid assistant',
            config: {},
          },
        });
      return route.fulfill({ json: { items: [], data: [], total: 0 } });
    }
    const file = resolve(
      root,
      'dist/app',
      `.${decodeURIComponent(url.pathname)}`,
    );
    if (!file.startsWith(resolve(root, 'dist/app') + sep)) return route.abort();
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
      return route.fulfill({
        status: 404,
        body: 'Fixture has no such resource',
      });
    }
  });
  return { errors, requests };
}

test('uses the Workbench surface before init and keeps the draft on theme changes', async ({
  page,
}) => {
  const { errors } = await installWorkbench(page);
  // Match the remote template's light defaults. Measure synchronously before
  // ready/init, since a screenshot taken after load can miss a single white frame.
  await page.route('**/remote-component/entry*', (route) =>
    route.fulfill({
      contentType: 'text/html',
      body: `<!doctype html><html><head><style>
        :root { color-scheme: light; --xui-color-background: #fff }
        body { background: var(--xui-color-background) }
      </style></head><body><input aria-label="Draft"><script>
        const root = document.documentElement;
        root.dataset.firstBackground = getComputedStyle(document.body).backgroundColor;
        root.dataset.firstScheme = getComputedStyle(root).colorScheme;
        addEventListener('message', ({data}) => {
          if (data.type !== 'init') return;
          root.dataset.theme = data.theme.mode;
          root.style.setProperty('--xui-color-background', data.theme.tokens.colorBackground);
        });
        parent.postMessage({channel:'xpertai.remote_component',protocolVersion:1,type:'ready'}, '*');
      </script></body></html>`,
    }),
  );
  await page.goto(origin + '/host?dark');
  const chat = page.frameLocator('xpertai-chatkit iframe');
  const frame = chat.locator('iframe[title="Bid Studio"]');
  const view = frame.contentFrame();
  const root = view.locator('html');
  await expect(root).toHaveAttribute('data-theme', 'dark');
  await expect(root).toHaveAttribute('data-first-scheme', 'dark');
  await expect(root).toHaveAttribute(
    'data-first-background',
    await frame.evaluate((el) => getComputedStyle(el).backgroundColor),
  );
  await view.getByLabel('Draft').fill('Unsaved');
  await page.evaluate('apply(false)');
  await expect(root).toHaveAttribute('data-theme', 'light');
  await expect(view.locator('body')).toHaveCSS(
    'background-color',
    await frame.evaluate((el) => getComputedStyle(el).backgroundColor),
  );
  await expect(view.getByLabel('Draft')).toHaveValue('Unsaved');
  expect(errors).toEqual([]);
});

for (const dark of [false, true]) {
  test(`preserves active and hidden View documents across the breakpoint (${dark ? 'compact dark' : 'spacious light'})`, async ({
    page,
  }) => {
    const { errors, requests } = await installWorkbench(page, true);
    await page.setViewportSize({ width: dark ? 740 : 1280, height: 850 });
    await page.goto(origin + '/host' + (dark ? '?dark' : ''));

    const chat = page.frameLocator('xpertai-chatkit iframe');
    const first = chat
      .frameLocator('iframe[title="Bid Studio"]')
      .getByLabel('Draft');
    const second = chat
      .frameLocator('iframe[title="Notes"]')
      .getByLabel('Draft');
    await first.fill('Unsaved bid');
    await chat.getByRole('tab', { name: 'Notes' }).click();
    await second.fill('Unsaved notes');
    const root = chat.locator('[data-chatkit-workbench-root]');
    const entries = () =>
      requests.filter((path) => path.endsWith('/remote-component/entry'))
        .length;
    expect(entries()).toBe(2);
    const url = page.url();
    const reloads: string[] = [];
    page.on('framenavigated', (frame) => {
      if (frame.url() === 'about:srcdoc') reloads.push(frame.url());
    });
    // srcDoc can reload without fetching an entry or replacing its iframe element.
    // A fresh document cannot preserve these unsaved inputs.
    for (const expanded of [false, true]) {
      if (expanded)
        await chat.getByLabel('Expand panel', { exact: true }).click();
      await second.focus();
      for (const width of [960, 959, 720, 960, 1150]) {
        await page.setViewportSize({ width, height: 850 });
        await expect
          .poll(() => root.evaluate((el) => el.clientWidth))
          .toBe(width);
        await expect(chat.getByRole('dialog', { name: 'Views' })).toHaveCount(
          width < 960 ? 1 : 0,
        );
        await expect(chat.getByRole('tab', { name: 'Notes' })).toHaveAttribute(
          'aria-selected',
          'true',
        );
        await expect(
          chat.getByLabel(expanded ? 'Restore panel' : 'Expand panel', {
            exact: true,
          }),
        ).toBeVisible();
        expect(
          await chat
            .locator('aside')
            .evaluate((el) =>
              getComputedStyle(el)
                .getPropertyValue('--chat-density-scale')
                .trim(),
            ),
        ).toBe(dark ? '0.75' : '1.25');
        await expect(first).toHaveValue('Unsaved bid');
        await expect(second).toHaveValue('Unsaved notes');
        await expect(second).toBeInViewport();
        await expect(second).toBeFocused();
        expect(entries()).toBe(2);
        expect(page.url()).toBe(url);
      }
    }
    await chat.getByRole('tab', { name: 'Bid Studio' }).click();
    await expect(first).toBeVisible();
    await expect(first).toHaveValue('Unsaved bid');
    expect(reloads).toEqual([]);
    expect(errors).toEqual([]);
  });
}

for (const width of [1500, 760]) {
  test(`one embedded Workbench owns create, open, project switching, refresh and history at ${width}px`, async ({
    page,
  }, testInfo) => {
    const { errors, requests } = await installWorkbench(page);
    await page.setViewportSize({ width, height: 950 });
    await page.goto(`${origin}/host`);
    const chatkit = page.frameLocator('xpertai-chatkit iframe');
    const bid = chatkit.frameLocator('iframe[title="Bid Studio"]');
    await expect(
      bid.locator('#selection'),
      JSON.stringify(requests),
    ).toContainText('authoring');
    expect(await page.locator('xpertai-chatkit').count()).toBe(1);
    await bid.getByRole('button', { name: 'Create project A' }).click();
    // Creating a project replaces the previous project's iframe. Start editing
    // only after the new project and its View have finished navigation.
    await expect(page).toHaveURL(/project=workspace-created/);
    await expect(bid.locator('#selection')).toContainText(
      '"selectionId":"created"',
    );
    await bid.getByRole('textbox', { name: 'Draft' }).fill('Keep this draft');
    await bid.getByRole('button', { name: 'Review', exact: true }).click();
    await expect(page).toHaveURL(/section=review/);
    await expect(bid.getByRole('textbox', { name: 'Draft' })).toHaveValue(
      'Keep this draft',
    );
    await bid.getByRole('button', { name: 'Open project B' }).click();
    await expect(page).toHaveURL(/project=workspace-b/);
    await expect(bid.locator('#selection')).toContainText('"selectionId":"b"');
    await page.goBack();
    await expect(page).toHaveURL(/project=workspace-created.*section=review/);
    await expect(bid.locator('#selection')).toContainText('"section":"review"');
    await page.goForward();
    await expect(bid.locator('#selection')).toContainText('"selectionId":"b"');
    await page.reload();
    await expect(bid.locator('#selection')).toContainText('"selectionId":"b"');
    await expect(bid.locator('#selection')).toContainText(
      '"section":"authoring"',
    );
    await expect(chatkit.locator('iframe[title="Bid Studio"]')).toHaveCount(1);
    await expect(chatkit.locator('iframe[title="Outer plugin"]')).toHaveCount(
      0,
    );
    await expect(
      bid.getByRole('button', { name: 'Open project B' }),
    ).toBeInViewport({ ratio: 1 });
    expect(errors).toEqual([]);
    await page.screenshot({
      path: testInfo.outputPath('chatkit-workbench.png'),
      fullPage: true,
    });
  });
}

for (const backward of [false, true]) {
  test(`keeps the composer ${backward ? 'backwards selection' : 'caret'} when a saved maximized layout takes over`, async ({
    page,
  }) => {
    await installWorkbench(page);
    await page.addInitScript(() => {
      const layout =
        'chatkit:workbench:layout:v1:' +
        JSON.stringify(['http://localhost/api/ai', 'fixture-org', 'assistant']);
      localStorage.setItem(
        layout,
        JSON.stringify({
          open: true,
          expanded: true,
          chatWidth: null,
          workbenchSide: 'right',
        }),
      );
    });
    await page.setViewportSize({ width: 740, height: 820 });
    await page.goto(origin + '/host?local');
    const workbench = page.frameLocator('xpertai-chatkit iframe');
    const input = workbench.locator(
      '[data-slot="composer-body"] [role="textbox"]',
    );
    await expect(input).toBeEditable();
    await expect(
      workbench.getByLabel('Open views', { exact: true }),
    ).toBeEnabled();
    await input.click();
    await page.keyboard.type('abcdef');
    const move = backward ? 'Shift+ArrowLeft' : 'ArrowLeft';
    await page.keyboard.press(move);
    await page.keyboard.press(move);
    expect(
      await input.evaluate(() => document.getSelection()?.focusOffset),
    ).toBe(4);
    await page.setViewportSize({ width: 1250, height: 820 });
    await expect(workbench.getByRole('tab').first()).toHaveAttribute(
      'aria-selected',
      'true',
    );
    await expect(input).toBeFocused();
    expect(
      await input.evaluate(() => {
        const selection = document.getSelection();
        return [selection?.anchorOffset, selection?.focusOffset];
      }),
    ).toEqual([backward ? 6 : 4, 4]);
    await page.keyboard.type('Z');
    await expect(input).toHaveText(backward ? 'abcdZ' : 'abcdZef');
  });
}

for (const layoutField of ['first', 'last']) {
  test(
    'stays in Chat after reloading a dismissed resource with layout ' +
      layoutField,
    async ({ page }) => {
      await installWorkbench(page);
      await page.setViewportSize({ width: 1250, height: 820 });
      await page.goto(origin + '/host?bid=selected&layoutField=' + layoutField);
      const workbench = page.frameLocator('xpertai-chatkit iframe');
      await expect(
        workbench.getByRole('tab', { name: 'Bid Studio' }),
      ).toHaveAttribute('aria-selected', 'true');
      await expect(
        workbench.getByLabel('Restore panel', { exact: true }),
      ).toBeVisible();
      const chat = workbench.getByRole('tab').first();
      await chat.click();
      await expect(chat).toHaveAttribute('aria-selected', 'true');
      await expect(page).toHaveURL(/closed=1/);
      await page.reload();
      await expect(
        workbench.locator('[data-chatkit-workbench-root]'),
      ).toHaveAttribute('aria-busy', 'false');
      await expect(
        workbench.locator('[data-slot="composer-body"] [role="textbox"]'),
      ).toBeEditable();
      await expect(workbench.locator('iframe[title="Bid Studio"]')).toHaveCount(
        0,
      );
      await page.goBack();
      await expect(
        workbench.getByRole('tab', { name: 'Bid Studio' }),
      ).toHaveAttribute('aria-selected', 'true');
    },
  );
}
