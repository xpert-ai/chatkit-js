import { describe, expect, it, vi } from 'vitest';
import {
  executeWorkbenchCommand,
  type WorkbenchCommandHost,
} from './client-commands';
import type { ChatKitWorkbenchClientCommandRequest } from '@xpert-ai/chatkit-types';

function fixture(result: unknown = { success: false, code: 'unsupported' }) {
  const host: WorkbenchCommandHost = {
    apiUrl: 'https://xpert.example/api/ai',
    openView: vi.fn().mockReturnValue(true),
    openPreview: vi.fn(),
    revealChat: vi.fn(),
    updateComposer: vi.fn().mockResolvedValue(undefined),
    focusComposer: vi.fn().mockResolvedValue(undefined),
    navigate: vi.fn(),
    forward: vi.fn().mockResolvedValue(result),
  };
  const execute = (commandKey: string, payload: unknown) =>
    executeWorkbenchCommand(
      {
        commandKey,
        payload,
        hostType: 'agent',
        hostId: 'assistant',
        viewKey: 'source',
      },
      host,
    );
  return { host, execute };
}
describe('Workbench built-in commands', () => {
  it.each([
    {},
    { tool: 'unknown' },
    { tool: 'terminal', command: 'pwd' },
    { tool: 'terminal', conversationId: 'another' },
    { tool: 'terminal', projectId: 'other' },
    { tool: 'terminal', parameters: { input: 'test' } },
  ])(
    'rejects invalid tool navigation without forwarding: %j',
    async (input) => {
      const { host, execute } = fixture();
      host.openTool = vi.fn();
      await expect(
        execute('workbench.navigation.open', {
          target: 'workbench.tool',
          ...input,
        }),
      ).resolves.toEqual({ success: false, code: 'bad_request' });
      expect(host.openTool).not.toHaveBeenCalled();
      expect(host.forward).not.toHaveBeenCalled();
    },
  );
  it('keeps unsupported and restricted tool navigation local', async () => {
    const { host, execute } = fixture();
    const open = () =>
      execute('workbench.navigation.open', {
        target: 'workbench.tool',
        tool: 'terminal',
      });
    await expect(open()).resolves.toMatchObject({
      success: false,
      code: 'unsupported',
    });
    host.openTool = vi
      .fn()
      .mockReturnValue({ success: false, code: 'computer_desktop_required' });
    await expect(open()).resolves.toEqual({
      success: false,
      code: 'computer_desktop_required',
    });
    expect(host.openTool).toHaveBeenCalledWith('terminal');
    expect(host.forward).not.toHaveBeenCalled();
  });
  it('locates public group history without resolving or leaving the private Assistant runtime', async () => {
    const { host, execute } = fixture();
    host.group = { id: 'group', threadId: 'public-thread' };
    host.prepareLeave = vi.fn();
    host.openMessage = vi
      .fn()
      .mockResolvedValue({ success: true, status: 'opened' });
    expect(
      await execute('workbench.navigation.open', {
        target: 'group.message',
        conversationId: 'group',
        threadId: 'public-thread',
        messageId: 'old-message',
      }),
    ).toEqual({ success: true, status: 'opened' });
    expect(host.openMessage).toHaveBeenCalledWith({
      conversationId: 'group',
      threadId: 'public-thread',
      messageId: 'old-message',
    });
    expect(host.forward).not.toHaveBeenCalled();
    expect(host.prepareLeave).not.toHaveBeenCalled();
  });
  it.each([
    { conversationId: 'other-group' },
    { threadId: 'private-runtime' },
    { messageId: undefined },
    { executionId: 'private-execution' },
  ])(
    'rejects foreign or private group message navigation: %j',
    async (patch) => {
      const { host, execute } = fixture();
      host.group = { id: 'group', threadId: 'public-thread' };
      host.openMessage = vi.fn();
      expect(
        await execute('workbench.navigation.open', {
          target: 'group.message',
          conversationId: 'group',
          threadId: 'public-thread',
          messageId: 'message',
          ...patch,
        }),
      ).toMatchObject({ success: false, code: 'bad_request' });
      expect(host.openMessage).not.toHaveBeenCalled();
      expect(host.forward).not.toHaveBeenCalled();
    },
  );
  it('opens authenticated pages externally only through an explicit host target', async () => {
    const { host, execute } = fixture();
    host.openExternal = vi.fn().mockReturnValue(true);
    expect(
      await execute('workbench.browser.open', {
        url: '/artifacts/library/reference',
        target: 'external',
      }),
    ).toMatchObject({
      success: true,
      url: 'https://xpert.example/artifacts/library/reference',
    });
    expect(host.openPreview).not.toHaveBeenCalled();
    expect(host.forward).not.toHaveBeenCalled();
    host.openExternal = vi.fn().mockReturnValue(false);
    expect(
      await execute('workbench.browser.open', {
        url: 'https://example.test',
        target: 'external',
      }),
    ).toEqual({ success: false, code: 'popup_blocked' });
  });
  it.each([
    'javascript:alert(1)',
    'file:///etc/passwd',
    'data:text/html,hello',
    'https://user:password@example.org',
  ])('rejects unsafe external URLs %s', async (url) => {
    const { host, execute } = fixture();
    host.openExternal = vi.fn();
    expect(
      await execute('workbench.browser.open', { url, target: 'external' }),
    ).toMatchObject({ code: 'bad_request' });
    expect(host.openExternal).not.toHaveBeenCalled();
  });
  it('copies existing URLs through the host clipboard without forwarding a server mutation', async () => {
    const { host, execute } = fixture();
    host.copyText = vi.fn().mockResolvedValue(true);
    expect(
      await execute('workbench.clipboard.write', {
        text: 'https://example.test/s/existing',
      }),
    ).toEqual({ success: true });
    expect(host.copyText).toHaveBeenCalledWith(
      'https://example.test/s/existing',
    );
    expect(host.forward).not.toHaveBeenCalled();
    expect(await execute('workbench.clipboard.write', { text: {} })).toEqual({
      success: false,
      code: 'bad_request',
    });
  });

  it('discards a navigation authorization that completes after the context changes', async () => {
    const { host, execute } = fixture();
    let current = true;
    let complete!: (result: unknown) => void;
    host.isCurrent = () => current;
    host.forward = vi.fn(
      () =>
        new Promise((resolve) => {
          complete = resolve;
        }),
    );
    const pending = execute('workbench.navigation.open', {
      target: 'assistant.conversation',
      conversationId: 'old',
    });
    current = false;
    complete({ success: true, status: 'opened' });
    expect(await pending).toEqual({ success: false, code: 'stale_context' });
    expect(host.navigate).not.toHaveBeenCalled();
  });
  it.each(['assistant.execution', 'assistant.conversation'])(
    'opens %s execution anchors internally without a host navigator',
    async (target) => {
      const { host, execute } = fixture();
      host.navigate = undefined;
      host.openExecution = vi
        .fn()
        .mockResolvedValue({ success: true, status: 'opened' });
      expect(
        await execute('workbench.navigation.open', {
          target,
          conversationId: 'conversation',
          threadId: 'thread',
          executionId: 'attempt-2',
          projectId: 'project',
        }),
      ).toEqual({ success: true, status: 'opened' });
      expect(host.openExecution).toHaveBeenCalledWith({
        conversationId: 'conversation',
        threadId: 'thread',
        executionId: 'attempt-2',
        projectId: 'project',
      });
      expect(host.forward).not.toHaveBeenCalled();
    },
  );
  it.each([
    'forbidden',
    'execution_unavailable',
    'execution_load_failed',
    'stale_context',
  ])(
    'does not fall back to host navigation after a local %s failure',
    async (code) => {
      const { host, execute } = fixture();
      host.openExecution = vi.fn().mockResolvedValue({ success: false, code });
      expect(
        await execute('workbench.navigation.open', {
          target: 'assistant.execution',
          conversationId: 'conversation',
          executionId: 'attempt',
        }),
      ).toEqual({ success: false, code });
      expect(host.forward).not.toHaveBeenCalled();
    },
  );
  it('falls back once using the compatible host contract for a different conversation', async () => {
    const { host, execute } = fixture({ success: true, status: 'opened' });
    host.openExecution = vi
      .fn()
      .mockResolvedValue({ success: false, code: 'unsupported' });
    await execute('workbench.navigation.open', {
      target: 'assistant.execution',
      conversationId: 'other',
      threadId: 'branch',
      executionId: 'attempt',
    });
    expect(host.openExecution).toHaveBeenCalledOnce();
    expect(host.forward).toHaveBeenCalledExactlyOnceWith(
      expect.objectContaining({
        payload: expect.objectContaining({
          target: 'assistant.conversation',
          conversationId: 'other',
          threadId: 'branch',
          executionId: 'attempt',
        }),
      }),
    );
  });
  it('keeps plain conversation navigation host-owned and validates execution targets', async () => {
    const { host, execute } = fixture({ success: true, status: 'opened' });
    host.openExecution = vi.fn();
    expect(
      await execute('workbench.navigation.open', {
        target: 'assistant.execution',
        conversationId: 'conversation',
      }),
    ).toMatchObject({ code: 'bad_request' });
    expect(
      await execute('workbench.navigation.open', {
        target: 'assistant.conversation',
        conversationId: 'conversation',
      }),
    ).toMatchObject({ success: true });
    expect(host.openExecution).not.toHaveBeenCalled();
    expect(host.forward).toHaveBeenCalledOnce();
  });
  it('opens a registered view with sanitized selection and parameters without forwarding', async () => {
    const { host, execute } = fixture();
    expect(
      await execute('workbench.navigation.open', {
        target: 'workbench.view',
        viewKey: 'target',
        selectionId: 'item',
        parameters: { year: 2026, ids: ['a'], invalid: {} },
      }),
    ).toMatchObject({ success: true, status: 'opened' });
    expect(host.openView).toHaveBeenCalledWith('target', {
      selectionId: 'item',
      parameters: { year: 2026, ids: ['a'] },
    });
    expect(host.forward).not.toHaveBeenCalled();
    vi.mocked(host.openView).mockReturnValue(false);
    expect(
      await execute('workbench.navigation.open', {
        target: 'workbench.view',
        viewKey: 'missing',
      }),
    ).toMatchObject({ code: 'view_unavailable' });
  });
  it('opens the current Project view without requesting a replacement session', async () => {
    const { host, execute } = fixture();
    host.projectId = 'project';
    host.navigate = undefined;
    const payload = {
      target: 'assistant.project',
      projectId: 'project',
      viewKey: 'target',
      selectionId: 'task',
      parameters: { section: 'timeline' },
    };
    expect(await execute('workbench.navigation.open', payload)).toMatchObject({
      success: true,
      status: 'opened',
      target: 'assistant.project',
    });
    expect(host.openView).toHaveBeenCalledWith('target', {
      selectionId: 'task',
      parameters: { section: 'timeline' },
    });
    expect(host.forward).not.toHaveBeenCalled();
    vi.mocked(host.openView).mockReturnValue(false);
    expect(await execute('workbench.navigation.open', payload)).toMatchObject({
      code: 'view_unavailable',
    });
    expect(host.forward).not.toHaveBeenCalled();
  });
  it.each([
    { projectId: 'other', viewKey: 'target' },
    { projectId: 'project' },
    { projectId: 'project', viewKey: 'target', xpertId: 'other-assistant' },
    { projectId: 'project', viewKey: 'target', threadId: 'thread' },
    { projectId: 'project', viewKey: 'target', conversationId: 'conversation' },
  ])('keeps explicit scope navigation host-owned: %j', async (payload) => {
    const { host, execute } = fixture({ success: true, status: 'opened' });
    host.projectId = 'project';
    await execute('workbench.navigation.open', {
      target: 'assistant.project',
      ...payload,
    });
    expect(host.openView).not.toHaveBeenCalled();
    expect(host.forward).toHaveBeenCalledOnce();
  });
  it('does not infer the current Project from a navigation payload', async () => {
    const { host, execute } = fixture({ success: true, status: 'opened' });
    await execute('workbench.navigation.open', {
      target: 'assistant.project',
      projectId: 'project',
      viewKey: 'target',
    });
    expect(host.openView).not.toHaveBeenCalled();
    expect(host.forward).toHaveBeenCalledOnce();
  });
  it('appends references without replacing composer text and tolerates focus failures', async () => {
    const { host, execute } = fixture();
    vi.mocked(host.focusComposer).mockRejectedValue(new Error('hidden'));
    expect(
      await execute('assistant.composer.append_references', {
        references: [{ type: 'quote', text: 'Evidence' }],
      }),
    ).toEqual({ success: true, status: 'appended', focused: false });
    expect(host.updateComposer).toHaveBeenCalledWith({
      appendReferences: true,
      references: [
        expect.objectContaining({ type: 'quote', text: 'Evidence' }),
      ],
    });
    expect(host.revealChat).toHaveBeenCalledOnce();
    expect(
      await execute('assistant.composer.append_references', {
        references: [{ type: 'unknown' }],
      }),
    ).toMatchObject({ code: 'bad_request' });
    expect(host.updateComposer).toHaveBeenCalledOnce();
  });
  it('opens a file with evidence, stable identity and a relative signed preview URL', async () => {
    const { host, execute } = fixture();
    await execute('workbench.file.open', {
      fileAssetId: 'asset',
      name: 'Evidence.pdf',
      url: '/preview/report.pdf?grant=short',
      evidence: {
        text: 'Excerpt',
        locator: { page: 7, box: { x: 1, y: 2, width: 3, height: 4 } },
      },
    });
    expect(host.openPreview).toHaveBeenCalledWith(
      expect.objectContaining({
        key: 'chatkit.preview.file:asset',
        url: 'https://xpert.example/preview/report.pdf?grant=short',
        file: expect.objectContaining({
          evidence: expect.objectContaining({
            text: 'Excerpt',
            locator: expect.objectContaining({ page: 7 }),
          }),
        }),
      }),
    );
    await execute('workbench.browser.open', {
      deploymentUrl: 'https://preview.example/app',
      title: 'App',
    });
    expect(host.openPreview).toHaveBeenLastCalledWith(
      expect.objectContaining({
        kind: 'browser',
        title: 'App',
        url: 'https://preview.example/app',
      }),
    );
  });
  it.each([
    'javascript:alert(1)',
    'file:///etc/passwd',
    'data:text/html,hello',
    'https://user:password@example.org',
  ])('rejects unsafe preview URL %s', async (url) => {
    const { host, execute } = fixture();
    expect(await execute('workbench.file.open', { url })).toMatchObject({
      code: 'bad_request',
    });
    expect(host.openPreview).not.toHaveBeenCalled();
  });
  it('consumes authorized navigation credentials without exposing them to the remote view', async () => {
    const session = {
      assistantId: 'canonical',
      projectId: null,
      conversationId: 'conversation',
      threadId: 'thread',
      secret: 'never-return-to-plugin',
      organizationId: 'org',
    };
    const { host, execute } = fixture({ success: true, session });
    const result = await execute('workbench.navigation.open', {
      target: 'assistant.conversation',
      conversationId: 'conversation',
      xpertId: 'untrusted',
    });
    expect(result).toEqual({
      success: true,
      status: 'opened',
      target: 'assistant.conversation',
      conversationId: 'conversation',
      threadId: 'thread',
      xpertId: 'canonical',
      projectId: null,
    });
    expect(host.navigate).toHaveBeenCalledWith(session, expect.any(Object));
    expect(JSON.stringify(result)).not.toContain(session.secret);
    expect(
      await execute('workbench.navigation.open', {
        target: 'assistant.conversation',
        conversationId: 'different',
      }),
    ).toMatchObject({ code: 'navigation_mismatch' });
    expect(host.navigate).toHaveBeenCalledOnce();
  });
  it('waits for exact message focus after host authorization and surfaces focus failures', async () => {
    const { host, execute } = fixture({ success: true, status: 'opened' });
    host.openMessage = vi
      .fn()
      .mockResolvedValue({ success: false, code: 'message_unavailable' });
    const payload = {
      target: 'assistant.conversation',
      conversationId: 'conversation',
      threadId: 'side',
      messageId: 'old-message',
      preserveView: true,
    };
    expect(await execute('workbench.navigation.open', payload)).toEqual({
      success: false,
      code: 'message_unavailable',
    });
    expect(host.openMessage).toHaveBeenCalledWith({
      conversationId: 'conversation',
      threadId: 'side',
      messageId: 'old-message',
    });
    vi.mocked(host.forward).mockResolvedValue({
      success: false,
      code: 'forbidden',
    });
    await execute('workbench.navigation.open', payload);
    expect(host.openMessage).toHaveBeenCalledTimes(1);
    expect(host.updateComposer).not.toHaveBeenCalled();
  });
  it('keeps host-owned navigation compatible and rejects incomplete credentials', async () => {
    const { host, execute } = fixture({ success: true, status: 'opened' });
    const payload = { target: 'assistant.project', projectId: 'project' };
    expect(await execute('workbench.navigation.open', payload)).toMatchObject({
      success: true,
    });
    expect(host.navigate).not.toHaveBeenCalled();
    vi.mocked(host.forward).mockResolvedValue({
      success: true,
      session: { secret: 'private' },
    });
    expect(await execute('workbench.navigation.open', payload)).toEqual({
      success: false,
      code: 'invalid_session',
    });
  });
  it('preserves a host navigation failure so a view can display why it did not open', async () => {
    const failure = {
      success: false,
      code: 'forbidden',
      message: 'This execution is not accessible.',
    };
    const { host, execute } = fixture(failure);
    expect(
      await execute('workbench.navigation.open', {
        target: 'assistant.conversation',
        conversationId: 'conversation',
      }),
    ).toEqual(failure);
    expect(host.navigate).not.toHaveBeenCalled();
  });
  it('forwards platform commands unchanged', async () => {
    const { host, execute } = fixture({
      success: true,
      status: 'created',
      dataSourceId: 'source',
    });
    expect(await execute('platform.data-source.create', {})).toMatchObject({
      status: 'created',
      dataSourceId: 'source',
    });
    expect(host.forward).toHaveBeenCalledWith(
      expect.objectContaining<Partial<ChatKitWorkbenchClientCommandRequest>>({
        commandKey: 'platform.data-source.create',
      }),
    );
  });

  it.each([true, false, undefined])(
    'leaves custom command policy and payload validation to the host with activation %s',
    async (userActivated) => {
      const result = { success: false, code: 'host_defined_policy' };
      const { host } = fixture(result);
      const request: ChatKitWorkbenchClientCommandRequest = {
        commandKey: 'platform.example.run',
        payload: { input: ['opaque', 'values'], userActivated: true },
        userActivated,
        hostType: 'agent',
        hostId: 'assistant',
        viewKey: 'source',
      };
      expect(await executeWorkbenchCommand(request, host)).toBe(result);
      expect(host.forward).toHaveBeenCalledExactlyOnceWith(request);
    },
  );

  it('discards a custom command result after its originating context changes', async () => {
    const { host, execute } = fixture();
    let current = true;
    let complete!: (result: unknown) => void;
    host.isCurrent = () => current;
    host.forward = vi.fn(
      () =>
        new Promise((resolve) => {
          complete = resolve;
        }),
    );
    const pending = execute('platform.example.run', { input: 'example' });
    current = false;
    complete({ success: true, value: 'previous context' });
    expect(await pending).toEqual({ success: false, code: 'stale_context' });
    expect(host.forward).toHaveBeenCalledOnce();
  });

  it('does not forward a custom command from an already stale context', async () => {
    const { host, execute } = fixture();
    host.isCurrent = () => false;
    expect(await execute('platform.example.run', {})).toEqual({
      success: false,
      code: 'stale_context',
    });
    expect(host.forward).not.toHaveBeenCalled();
  });
});
