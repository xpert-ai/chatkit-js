import { renderHook } from '@testing-library/react';
import { expect, it, vi } from 'vitest';
import {
  useChatKit,
  type UseChatKitOptions,
} from '../../../chatkit-react/src/useChatKit';

it('isolates credential callbacks when a React host mutates and resubmits the same options', async () => {
  const member = vi.fn(async () => 'member');
  const visitor = vi.fn(async () => 'visitor');
  const api = { apiUrl: '/api', xpertId: 'assistant', getClientSecret: member };
  const workbench: NonNullable<UseChatKitOptions['workbench']> = {
    enabled: true,
  };
  const options = { api, workbench };
  const { result, rerender } = renderHook(() => useChatKit(options));
  const before = result.current.control.options;
  workbench.publicProjectId = 'one';
  api.getClientSecret = visitor;
  rerender();
  const shown = result.current.control.options;
  expect(shown.workbench?.publicProjectId).toBe('one');
  expect(before.workbench?.publicProjectId).toBeUndefined();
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
  workbench.publicProjectId = 'two';
  api.getClientSecret = visitor;
  rerender();
  expect(result.current.control.options.workbench?.publicProjectId).toBe('two');
  await shown.api.getClientSecret('one');
  expect(visitor).not.toHaveBeenCalled();
  delete workbench.publicProjectId;
  api.getClientSecret = member;
  rerender();
  expect(
    result.current.control.options.workbench?.publicProjectId,
  ).toBeUndefined();
});
