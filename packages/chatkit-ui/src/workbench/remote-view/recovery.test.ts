import { expect, it } from 'vitest';
import { parseNavigation } from '../client-command-payload';
import { hasViewTarget, recoverViewTarget } from './recovery';

const query = {
  selectionId: 'B',
  parameters: { versionId: 'v2', mode: 'published' },
};
it('retains the exact resource and version through host command parsing', () => {
  const target = recoverViewTarget('P', 'P', 'dashboard', query);
  expect(parseNavigation(target)).toMatchObject({
    projectId: 'P',
    viewKey: 'dashboard',
    query,
  });
});
it('preserves the target on first project selection and treats empty parameters as untargeted', () => {
  expect(
    parseNavigation(recoverViewTarget(null, 'P', 'dashboard', query)),
  ).toMatchObject({
    projectId: 'P',
    viewKey: 'dashboard',
    query,
  });
  expect(hasViewTarget({ parameters: {} })).toBe(false);
});
it('blocks cross-project substitution but permits intentional untargeted navigation', () => {
  expect(recoverViewTarget('P', 'Q', 'dashboard', query)).toBeNull();
  expect(
    recoverViewTarget('P', 'Q', 'dashboard', {
      parameters: { versionId: 'v2' },
    }),
  ).toBeNull();
  expect(recoverViewTarget('P', 'Q', 'dashboard', {})).toEqual({
    target: 'assistant.project',
    projectId: 'Q',
    viewKey: 'dashboard',
  });
});
