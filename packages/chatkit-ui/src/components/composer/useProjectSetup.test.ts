import { createHash, webcrypto } from 'node:crypto';
import { Client } from '@xpert-ai/xpert-sdk';
import { renderHook, act, waitFor } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { useProjectSetup } from './useProjectSetup';

const projectType = { applicationKey: 'example:app', projectTypeKey: 'coding' };
const target = { contributionKey: 'packages', templateRef: 'local@1.0' };
const binding = { binding: { version: 1 }, template: { key: 'local' } };
const hash = createHash('sha256').update(JSON.stringify(binding)).digest('hex');
afterEach(() => vi.unstubAllGlobals());

function setup(variants = [target], disconnect = false) {
  vi.stubGlobal('crypto', webcrypto);
  const written: string[] = [];
  const onReady = vi.fn();
  let valid = false;
  const fetch = vi
    .fn<typeof globalThis.fetch>()
    .mockImplementation(async (url, init) => {
      const path = new URL(String(url)).pathname;
      if (path.endsWith('/preview')) {
        const input = JSON.parse(String(init?.body));
        return Response.json({
          projectId: 'project',
          issues: [],
          scenarios: [
            { sopKey: 'local@1', title: { en_US: 'Local' }, targets: variants },
          ],
          appointmentIds: {},
          ...(input.choice
            ? {
                previewDigest: 'approved',
                initialPipeline: {
                  expectedBindingId: 'binding',
                  expectedConfigurationDigest: hash,
                  settings: { parameters: {} },
                },
              }
            : {}),
        });
      }
      if (path.endsWith('/create')) {
        written.push(String(init?.body));
        if (disconnect) return new Response('{}', { status: 503 });
        return Response.json({
          projectId: 'project',
          pipeline: { status: 'configured', bindingId: 'binding' },
        });
      }
      if (path.endsWith('/project')) return Response.json({ id: 'project' });
      if (path.endsWith('/configurations/binding'))
        return Response.json({
          id: 'binding',
          configuration: valid
            ? binding
            : { ...binding, binding: { version: 2 } },
        });
      return new Response('{}', { status: 404 });
    });
  const client = new Client({
    apiUrl: 'https://example.invalid/api/ai',
    callerOptions: { fetch, maxRetries: 0 },
  });
  const hook = renderHook(
    ({ name }) =>
      useProjectSetup(client, 'entry', projectType, name, true, onReady),
    { initialProps: { name: 'Initial' } },
  );
  return {
    ...hook,
    written,
    onReady,
    verify: () => {
      valid = true;
    },
  };
}

it('binds one explicit submission to the latest name, ignoring a duplicate click', async () => {
  const { result, rerender, written, onReady } = setup();
  await waitFor(() => expect(result.current.ready).toBe(true));
  rerender({ name: 'New' });
  expect(result.current.ready).toBe(false);
  await act(() => result.current.submit());
  expect(written).toHaveLength(0);
  await waitFor(() => expect(result.current.ready).toBe(true));
  await act(async () => {
    await Promise.all([result.current.submit(), result.current.submit()]);
  });
  expect(written).toHaveLength(1);
  expect(JSON.parse(written[0])).toMatchObject({
    name: 'New',
    choice: { sopKey: 'local@1', ...target },
    previewDigest: 'approved',
  });
  expect(onReady).toHaveBeenCalledTimes(1);
});

it('requires an explicit source for variants, and skips setup only on request', async () => {
  const selected = { ...target, contributionKey: 'alternative' };
  const { result, written } = setup([target, selected]);
  await waitFor(() => expect(result.current.preview).toBeDefined());
  expect(result.current.ready).toBe(false);
  act(() => result.current.choose({ ...selected, sopKey: 'local@1' }));
  await waitFor(() => expect(result.current.ready).toBe(true));
  act(() => result.current.choose(null));
  expect(result.current.skip).toBe(true);
  expect(result.current.ready).toBe(false);
  expect(written).toHaveLength(0);
});

it('after an unknown outcome rechecks the exact saved digest without repeating creation', async () => {
  const { result, written, onReady, verify } = setup([target], true);
  await waitFor(() => expect(result.current.ready).toBe(true));
  await act(() => result.current.submit());
  expect(result.current.recovery?.status).toBe('unknown');
  await act(() => result.current.check());
  expect(onReady).not.toHaveBeenCalled();
  expect(result.current.recovery?.found).toBe(true);
  await act(() => result.current.submit());
  verify();
  await act(() => result.current.check());
  expect(written).toHaveLength(1);
  expect(onReady).toHaveBeenCalledTimes(1);
});
