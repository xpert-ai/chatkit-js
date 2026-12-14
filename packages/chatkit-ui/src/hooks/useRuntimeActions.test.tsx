import { act, renderHook, waitFor } from '@testing-library/react';
import { Client } from '@xpert-ai/xpert-sdk';
import { describe, expect, it, vi } from 'vitest';
import { useRuntimeCapabilitiesState } from '../components/chat/runtime-capabilities';
import { useRuntimeActivities } from '../providers/runtime-activities';
import { useRuntimeActions } from './useRuntimeActions';

const read = 'sandbox.service.read';
const stop = 'sandbox.service.stop';
const empty = { skills: [], plugins: [] };
const visitor = { ...empty, allowedActions: [] };
const editor = { ...empty, allowedActions: [read, stop] };

function fixture() {
  const fetchMock = vi.fn<typeof fetch>();
  const client = new Client({
    apiUrl: 'https://example.test/api/ai',
    callerOptions: { fetch: fetchMock },
  });
  const capabilities = vi.spyOn(client.assistants, 'getRuntimeCapabilities');
  const list = vi
    .spyOn(client.sandbox, 'listThreadServices')
    .mockResolvedValue([]);
  const stopService = vi.spyOn(client.sandbox, 'stopThreadService');
  return {
    client,
    fetchMock,
    capabilities,
    list,
    stopService,
    assistantId: 'assistant',
    projectId: 'project',
    enabled: true,
  };
}

const getOrganizationId = () => 'org';
const setError = vi.fn();
function useSession({
  client,
  assistantId,
  projectId,
  enabled,
}: ReturnType<typeof fixture>) {
  const can = useRuntimeActions(client, assistantId, projectId, enabled);
  return useRuntimeActivities({
    client,
    threadId: 'thread',
    enabled: can(read),
    canStop: can(stop),
    getOrganizationId,
    setError,
  });
}

describe('runtime action grants', () => {
  it('shares the SDK read with the composer and never infers actions from the configured client', async () => {
    const options = fixture();
    options.capabilities.mockResolvedValue(visitor);
    const hook = renderHook(() => {
      const composer = useRuntimeCapabilitiesState({
        ...options,
        threadId: null,
        disabled: false,
      });
      const activity = useSession(options);
      return { ready: composer.runtimeCapabilitiesReady, activity };
    });
    await waitFor(() => expect(hook.result.current.ready).toBe(true));
    expect(options.capabilities).toHaveBeenCalledTimes(1);
    expect(options.capabilities).toHaveBeenCalledWith(
      'assistant',
      expect.objectContaining({ projectId: 'project' }),
    );
    await act(async () => {
      const activity = hook.result.current.activity;
      await activity.refreshSandboxServices({ force: true });
      activity.handleRuntimeActivityTrigger({
        threadId: 'thread',
        providerId: 'sandbox-services',
        tool: 'sandbox_service_start',
        componentId: 'tool',
        receivedAt: 1,
      });
      await activity.stopRuntimeActivityItem('sandbox-services', 'service');
    });
    expect(options.list).not.toHaveBeenCalled();
    expect(options.stopService).not.toHaveBeenCalled();
  });

  it.each(['legacy', 'malformed', 'failure'])(
    'fails closed for a %s response',
    async (mode) => {
      const options = fixture();
      if (mode === 'failure')
        options.capabilities.mockRejectedValue(new Error('unavailable'));
      else {
        const payload =
          mode === 'legacy' ? empty : { ...empty, allowedActions: [read, 42] };
        // Malformed data arrives on the wire, outside the SDK's typed contract.
        options.fetchMock.mockResolvedValue(Response.json(payload));
      }
      const hook = renderHook(() => useSession(options));
      await waitFor(() =>
        expect(options.capabilities.mock.settledResults[0]?.type).toBe(
          mode === 'failure' ? 'rejected' : 'fulfilled',
        ),
      );
      expect(options.capabilities).toHaveBeenCalledOnce();
      expect(options.list).not.toHaveBeenCalled();
      expect(
        hook.result.current.runtimeActivities.sandboxServices.canStop,
      ).toBe(false);
      expect(setError).not.toHaveBeenCalled();
    },
  );

  it('waits for grants, distinguishes read from stop, and rejects stale thread events', async () => {
    const options = fixture();
    let resolve!: (value: typeof editor) => void;
    options.capabilities.mockReturnValue(
      new Promise((done) => {
        resolve = done;
      }),
    );
    const hook = renderHook(() => useSession(options));
    await act(async () => {});
    expect(options.list).not.toHaveBeenCalled();
    const onTool = hook.result.current.handleRuntimeActivityTrigger;
    await act(async () => resolve({ ...empty, allowedActions: [read] }));
    expect(options.list).toHaveBeenCalledOnce();
    await act(async () => {
      await hook.result.current.stopRuntimeActivityItem(
        'sandbox-services',
        'one',
      );
      await hook.result.current.refreshSandboxServices({
        targetThreadId: 'other',
        force: true,
      });
    });
    expect(options.list).toHaveBeenCalledOnce();
    await act(async () => {
      onTool({
        threadId: 'thread',
        providerId: 'sandbox-services',
        tool: 'sandbox_service_start',
        componentId: 'tool',
        receivedAt: 1,
      });
    });
    expect(options.list).toHaveBeenCalledTimes(2);
    expect(options.stopService).not.toHaveBeenCalled();
    expect(hook.result.current.runtimeActivities.sandboxServices.canStop).toBe(
      false,
    );
  });

  it('keeps service stop and refresh for editors and cancels pending reads on scope change', async () => {
    const options = fixture();
    options.capabilities.mockResolvedValue(editor);
    options.stopService.mockResolvedValue({
      id: 'one',
      name: 'test',
      status: 'stopped',
      provider: 'local',
      conversationId: 'c',
      workingDirectory: '/',
      command: 'test',
    });
    const hook = renderHook(useSession, { initialProps: options });
    await waitFor(() => expect(options.list).toHaveBeenCalledOnce());
    expect(hook.result.current.runtimeActivities.sandboxServices.canStop).toBe(
      true,
    );
    await act(async () =>
      hook.result.current.stopRuntimeActivityItem('sandbox-services', 'one'),
    );
    expect(options.stopService).toHaveBeenCalledWith('thread', 'one', {
      organizationId: 'org',
    });
    expect(options.list).toHaveBeenCalledTimes(2);

    options.list.mockImplementationOnce(() => new Promise(() => {}));
    act(() => {
      void hook.result.current.refreshSandboxServices();
    });
    const signal = options.list.mock.calls.at(-1)?.[1]?.signal;
    const previous = hook.result.current;
    const next = fixture();
    next.capabilities.mockResolvedValue(visitor);
    hook.rerender(next);
    expect(signal?.aborted).toBe(true);
    await act(async () => {
      await previous.refreshSandboxServices({ force: true });
      await previous.stopRuntimeActivityItem('sandbox-services', 'one');
    });
    expect(options.list).toHaveBeenCalledTimes(3);
    expect(options.stopService).toHaveBeenCalledOnce();
    expect(hook.result.current.runtimeActivities.sandboxServices.canStop).toBe(
      false,
    );
    expect(next.list).not.toHaveBeenCalled();
  });

  it('discards late results after assistant and project changes', async () => {
    const options = fixture();
    let resolve!: (value: typeof editor) => void;
    options.capabilities
      .mockReturnValueOnce(
        new Promise((done) => {
          resolve = done;
        }),
      )
      .mockResolvedValue(empty);
    const hook = renderHook(useSession, { initialProps: options });
    await act(async () => {});
    hook.rerender({ ...options, assistantId: 'other' });
    await act(async () => {});
    hook.rerender({ ...options, assistantId: 'other', projectId: 'new' });
    await act(async () => resolve(editor));
    expect(options.capabilities).toHaveBeenCalledTimes(3);
    expect(options.list).not.toHaveBeenCalled();
  });
});
