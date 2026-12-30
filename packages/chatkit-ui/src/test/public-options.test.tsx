import { renderHook } from '@testing-library/react';
import { expect, it, vi } from 'vitest';
import {
  useChatKit,
  type UseChatKitOptions,
} from '../../../chatkit-react/src/useChatKit';

it('isolates credential callbacks when a React host mutates and resubmits the same options', async () => {
  const member = vi.fn(async () => 'member');
  const visitor = vi.fn(async () => 'visitor');
  const api = {
    apiUrl: '/api',
    xpertId: 'assistant',
    projectId: 'one',
    getClientSecret: member,
  };
  const workbench: NonNullable<UseChatKitOptions['workbench']> = {
    enabled: true,
  };
  const options = { api, workbench };
  const { result, rerender } = renderHook(() => useChatKit(options));
  const before = result.current.control.options;
  workbench.readOnly = true;
  api.getClientSecret = visitor;
  rerender();
  const shown = result.current.control.options;
  expect(shown.workbench?.readOnly).toBe(true);
  expect(before.workbench?.readOnly).toBeUndefined();
  if (!('getClientSecret' in before.api) || !('getClientSecret' in shown.api))
    throw new Error('Hosted API expected');
  await before.api.getClientSecret('member');
  expect(visitor).not.toHaveBeenCalled();
  expect(member).toHaveBeenCalledWith('member');
  const next = vi.fn(async () => 'refreshed');
  api.getClientSecret = next;
  rerender();
  expect(result.current.control.options).toBe(shown);
  await shown.api.getClientSecret(null);
  expect(next).toHaveBeenCalledOnce();
  api.projectId = 'two';
  api.getClientSecret = visitor;
  rerender();
  expect(result.current.control.options.api).toMatchObject({
    projectId: 'two',
  });
  expect(shown.api.projectId).toBe('one');
  await shown.api.getClientSecret('one');
  expect(visitor).not.toHaveBeenCalled();
  delete workbench.readOnly;
  api.getClientSecret = member;
  rerender();
  expect(result.current.control.options.workbench?.readOnly).toBeUndefined();
});
