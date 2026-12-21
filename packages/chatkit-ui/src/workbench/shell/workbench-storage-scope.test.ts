import { describe, expect, it } from 'vitest';
import type { ChatKitOptions } from '@xpert-ai/chatkit-types';
import type { WorkbenchRuntime } from '../WorkbenchRuntime';
import { workbenchStorageScope } from './workbench-storage-scope';

const runtime = (overrides: Partial<WorkbenchRuntime> = {}) =>
  ({
    apiUrl: '/api/ai',
    organizationId: 'organization-1',
    assistantId: 'assistant-1',
    projectId: 'project-1',
    conversationId: 'conversation-1',
    ...overrides,
  }) as WorkbenchRuntime;

const options = (preferencesKey?: string) =>
  ({
    workbench: preferencesKey ? { preferencesKey } : undefined,
    sessionKey: 'session-1',
  }) as ChatKitOptions;

describe('workbenchStorageScope', () => {
  it('shares launcher preferences across conversations and projects for one user and Assistant', () => {
    const first = workbenchStorageScope(runtime(), options('user-1'));
    const second = workbenchStorageScope(
      runtime({
        projectId: 'project-2',
        conversationId: 'conversation-2',
      }),
      options('user-1'),
    );

    expect(first).toBe(second);
    expect(JSON.parse(first!)).toEqual([
      '/api/ai',
      'organization-1',
      'user-1',
      'assistant-1',
    ]);
  });

  it('isolates different users and Assistants', () => {
    const base = workbenchStorageScope(runtime(), options('user-1'));
    expect(workbenchStorageScope(runtime(), options('user-2'))).not.toBe(base);
    expect(
      workbenchStorageScope(
        runtime({ assistantId: 'assistant-2' }),
        options('user-1'),
      ),
    ).not.toBe(base);
  });

  it('does not fall back to a session or conversation identity', () => {
    expect(workbenchStorageScope(runtime(), options())).toBeUndefined();
  });
});
