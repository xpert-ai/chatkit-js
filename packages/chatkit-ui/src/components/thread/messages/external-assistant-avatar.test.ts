import { describe, expect, it } from 'vitest';
import { resolveExternalAssistantAvatar } from './external-assistant-avatar';

describe('resolveExternalAssistantAvatar', () => {
  it('keeps a configured avatar for a fixed sub-agent', () => {
    const configured = { url: 'data:image/webp;base64,fixed-avatar' };
    expect(
      resolveExternalAssistantAvatar({
        id: 'fixed-run',
        invocationKind: 'sub_agent',
        avatar: configured,
      }),
    ).toBe(configured);
  });

  it('assigns a stable geometric icon to dynamic worker executions', () => {
    const run = {
      id: 'dynamic-run-1',
      invocationKind: 'sub_agent' as const,
      worker: { context: 'task' as const, returnMode: 'async' as const },
    };
    const first = resolveExternalAssistantAvatar(run);
    const second = resolveExternalAssistantAvatar({ ...run });

    expect(first?.url).toMatch(/^data:image\/svg\+xml,/);
    expect(first).toEqual(second);
  });

  it('does not reuse a team avatar for a dynamic worker execution', () => {
    const resolved = resolveExternalAssistantAvatar({
      id: 'dynamic-with-team-avatar',
      invocationKind: 'sub_agent',
      avatar: { url: 'data:image/webp;base64,parent-team-avatar' },
      worker: { context: 'task', returnMode: 'sync' },
    });

    expect(resolved?.url).toMatch(/^data:image\/svg\+xml,/);
    expect(resolved?.url).not.toContain('parent-team-avatar');
  });

  it('keeps dynamic execution icons distinct when their stable slots differ', () => {
    const iconUrls = ['dynamic-1', 'dynamic-2', 'dynamic-3'].map(
      (id) =>
        resolveExternalAssistantAvatar({
          id,
          invocationKind: 'sub_agent',
          worker: { context: 'fork', returnMode: 'sync' },
        })?.url,
    );

    expect(new Set(iconUrls).size).toBe(3);
  });

  it('does not assign a Codex-style fallback to fixed or external runs', () => {
    expect(
      resolveExternalAssistantAvatar({
        id: 'fixed-without-avatar',
        invocationKind: 'sub_agent',
      }),
    ).toBeUndefined();
    expect(
      resolveExternalAssistantAvatar({
        id: 'external-run',
        invocationKind: 'external_assistant',
      }),
    ).toBeUndefined();
  });
});
