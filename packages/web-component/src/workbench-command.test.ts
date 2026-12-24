import { describe, expect, it, vi } from 'vitest';
import type {
  ChatKitWorkbenchClientCommandRequest,
  ChatKitWorkbenchNavigation,
  HostProjectCreation,
} from '@xpert-ai/chatkit-types';
const bridge = vi.hoisted(() => ({
  handlers: {} as {
    onProjectCreation: HostProjectCreation;
    onWorkbenchNavigationChange: (
      navigation: ChatKitWorkbenchNavigation,
    ) => Promise<void>;
    onWorkbenchClientCommand: (
      request: ChatKitWorkbenchClientCommandRequest,
    ) => Promise<unknown>;
  },
}));
vi.mock('./ChatFrameMessenger', () => ({
  ChatFrameMessenger: class {
    constructor(options: { handlers: typeof bridge.handlers }) {
      bridge.handlers = options.handlers;
    }
    disconnect() {}
  },
}));
import { registerChatKitElement, ChatKitElement } from './ChatKitElement';
registerChatKitElement();
const request: ChatKitWorkbenchClientCommandRequest = {
  commandKey: 'workbench.navigation.open',
  payload: { target: 'unknown' },
  hostType: 'agent',
  hostId: 'assistant',
  viewKey: 'view',
  resourceCard: { messageId: 'persisted-message', id:'published-card' },
};

describe('Workbench host bridge', () => {
  it('routes manual Project requests only to the currently configured host', async () => {
    const element = document.createElement('xpertai-chatkit') as ChatKitElement;
    const api = {
      apiUrl: 'https://example.org/api/ai',
      xpertId: 'main',
      getClientSecret: async () => 'secret',
    };
    const payload = {
      assistantId: 'main',
      name: 'Case B',
      projectType: { applicationKey: 'app', projectTypeKey: 'case' },
      kind: 'application' as const,
      xpertIds: ['main'],
    };
    const hostCreation = vi.fn().mockResolvedValue({ id: 'B' });
    element.setOptions({ api, composer: { projects: { enabled: true, hostCreation } } });
    const request = { ...payload, action: 'create' as const };
    await expect(bridge.handlers.onProjectCreation(request)).resolves.toEqual({ id: 'B' });
    expect(hostCreation).toHaveBeenCalledWith(request);
    element.setOptions({ api });
    await expect(bridge.handlers.onProjectCreation(request)).rejects.toThrow();
    expect(hostCreation).toHaveBeenCalledOnce();
  });

  it('forwards the complete routed View state to the embedder', async () => {
    const element = document.createElement('xpertai-chatkit') as ChatKitElement;
    const onNavigationChange = vi.fn();
    const navigation = {
      projectId: 'project-a',
      view: {
        viewKey: 'bid.studio',
        selectionId: 'bid-a',
        parameters: { section: 'authoring' },
      },
    };
    element.setOptions({
      api: {
        apiUrl: 'https://example.org/api/ai',
        getClientSecret: async () => 'secret',
      },
      workbench: { navigation, onNavigationChange },
    });
    await bridge.handlers.onWorkbenchNavigationChange(navigation);
    expect(onNavigationChange).toHaveBeenCalledWith(navigation);
  });
  it('returns unsupported without emitting a global ChatKit error when no handler is registered', async () => {
    const element = document.createElement('xpertai-chatkit');
    const onError = vi.fn();
    element.addEventListener('chatkit.error', onError);
    expect(await bridge.handlers.onWorkbenchClientCommand(request)).toEqual({
      success: false,
      code: 'unsupported',
      commandKey: request.commandKey,
    });
    expect(onError).not.toHaveBeenCalled();
  });
  it('passes a registered host result back to the ChatKit frame', async () => {
    const element = document.createElement('xpertai-chatkit') as ChatKitElement;
    const onClientCommand = vi
      .fn()
      .mockResolvedValue({ success: true, status: 'opened' });
    element.setOptions({
      api: {
        apiUrl: 'https://example.org/api/ai',
        getClientSecret: async () => 'secret',
      },
      workbench: { onClientCommand },
    });
    expect(await bridge.handlers.onWorkbenchClientCommand(request)).toEqual({
      success: true,
      status: 'opened',
    });
    expect(onClientCommand).toHaveBeenCalledWith(request);
  });

  it.each([true, false, undefined])(
    'preserves shell activation (%s) independently of the command payload',
    async (userActivated) => {
      const element = document.createElement(
        'xpertai-chatkit',
      ) as ChatKitElement;
      const onClientCommand = vi.fn(
        async (command: ChatKitWorkbenchClientCommandRequest) => ({
          success: command.userActivated === true,
        }),
      );
      element.setOptions({
        api: {
          apiUrl: 'https://example.org/api/ai',
          getClientSecret: async () => 'secret',
        },
        workbench: { onClientCommand },
      });
      const command = {
        ...request,
        commandKey: 'platform.example.run',
        // A payload field must never substitute for the trusted shell's activation.
        payload: { input: 'example', userActivated: true },
        ...(userActivated !== undefined ? { userActivated } : {}),
      };
      expect(await bridge.handlers.onWorkbenchClientCommand(command)).toEqual({
        success: userActivated === true,
      });
      expect(onClientCommand.mock.calls[0][0].userActivated).toBe(
        userActivated,
      );
    },
  );
});
