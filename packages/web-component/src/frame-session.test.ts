import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { decodeBase64 } from '@xpert-ai/chatkit-web-shared';
import { ChatKitElement, registerChatKitElement } from './ChatKitElement';

registerChatKitElement();
beforeEach(() => {
  vi.stubGlobal(
    'ResizeObserver',
    class {
      observe() {}
      disconnect() {}
    },
  );
});
afterEach(() => {
  document.body.replaceChildren();
  vi.unstubAllGlobals();
});

// Exercise the real command filter and host handlers, including the initial frame URL.
function mount(readOnly = false) {
  const element = document.createElement('xpertai-chatkit') as ChatKitElement;
  const onClientTool = vi.fn(async () => ({ content: 'ok' }));
  const getClientSecret = vi.fn(async () => 'fixture');
  const api = {
    apiUrl: '/api/ai',
    xpertId: 'assistant',
    projectId: 'one',
    getClientSecret,
  };
  element.setOptions({
    frameUrl: '/chatkit/',
    initialThread: 'member-only',
    api,
    workbench: { readOnly },
    onClientTool,
  });
  document.body.append(element);
  const iframe = element.shadowRoot!.querySelector('iframe')!;
  const { channelId, options } = decodeBase64<{
    channelId: string;
    options: { initialThread?: string };
  }>(new URL(iframe.src).hash.slice(1));
  function request(command: string, data: unknown) {
    window.dispatchEvent(
      new MessageEvent('message', {
        origin: window.location.origin,
        source: iframe.contentWindow,
        data: {
          __xpaiChatKit: true,
          channelId,
          type: 'command',
          command,
          data,
          nonce: command,
        },
      }),
    );
  }
  const callTool = () =>
    request('onClientToolCall', { name: 'demo', params: {} });
  return { element, options, api, request, callTool, onClientTool };
}

it('only forwards host tools for an interactive frame', () => {
  const member = mount();
  member.callTool();
  expect(member.onClientTool).toHaveBeenCalledOnce();
  member.element.remove();

  const visitor = mount(true);
  visitor.callTool();
  expect(visitor.onClientTool).not.toHaveBeenCalled();
  visitor.request('onGetClientSecret', null);
  expect(visitor.api.getClientSecret).toHaveBeenCalledWith(null);
  expect(visitor.options).not.toHaveProperty('initialThread');
  expect(visitor.options).toEqual({
    api: { apiUrl: '/api/ai', xpertId: 'assistant', projectId: 'one' },
    workbench: { readOnly: true },
    pet: false,
  });

  // The member callbacks are already installed, but the frame is still a visitor.
  visitor.element.setOptions({
    api: visitor.api,
    onClientTool: visitor.onClientTool,
  });
  visitor.callTool();
  expect(visitor.onClientTool).not.toHaveBeenCalled();
});

it('blocks the previous frame from calling the new resolver before acknowledgement', () => {
  const { element, api, request } = mount();
  const getClientSecret = vi.fn(async () => 'visitor');
  element.setOptions({
    api: { ...api, getClientSecret },
    workbench: { readOnly: true },
  });
  request('onGetClientSecret', 'member-secret');
  expect(getClientSecret).not.toHaveBeenCalled();
});
