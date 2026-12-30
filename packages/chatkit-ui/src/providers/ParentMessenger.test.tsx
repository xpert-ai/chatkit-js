import React from 'react';
import { act, render, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { isTrustedChatKitMessageEvent } from '@xpert-ai/chatkit-web-shared';
import type { ChatKitOptions } from '@xpert-ai/chatkit-types';

const mocks = vi.hoisted(() => ({
  stream: {
    isLoading: false,
    selectedModelId: null as string | null,
    submit: vi.fn(),
    threadId: 'thread-1' as string | null,
    reset: vi.fn(),
    loadThread: vi.fn(),
  },
}));

vi.mock('../hooks/useStream', () => ({
  useStreamManager: () => ({
    streamRef: {
      current: mocks.stream,
    },
  }),
}));

import { ParentMessengerProvider } from './ParentMessenger';
import { useParentMessenger } from '../hooks/useParentMessenger';

function PetEnabledProbe({
  onSetPetEnabled,
}: {
  onSetPetEnabled: (enabled: boolean) => void;
}) {
  useParentMessenger({ onSetPetEnabled });
  return null;
}

function RuntimeCapabilitiesProbe({
  onSetRuntimeCapabilities,
}: {
  onSetRuntimeCapabilities?: (selection: unknown) => void;
}) {
  useParentMessenger({ onSetRuntimeCapabilities });
  return null;
}

function ComposerValueProbe({
  onSetComposerValue,
}: {
  onSetComposerValue: (payload: unknown) => void;
}) {
  useParentMessenger({ onSetComposerValue });
  return null;
}

function ChatMinimizeEventProbe() {
  const parentMessenger = useParentMessenger();

  React.useEffect(() => {
    parentMessenger.sendEvent('chat_minimize_change', { minimized: true });
  }, [parentMessenger]);

  return null;
}

describe('ParentMessengerProvider', () => {
  let originalParent: Window['parent'];
  let parentWindow: { postMessage: ReturnType<typeof vi.fn> };

  beforeEach(() => {
    mocks.stream.submit.mockClear();
    mocks.stream.isLoading = false;
    mocks.stream.threadId = 'thread-1';
    mocks.stream.reset.mockReset();
    mocks.stream.loadThread.mockReset();
    mocks.stream.selectedModelId = null;
    parentWindow = {
      postMessage: vi.fn(),
    };
    originalParent = window.parent;
    Object.defineProperty(window, 'parent', {
      configurable: true,
      value: parentWindow,
    });
  });

  afterEach(() => {
    Object.defineProperty(window, 'parent', {
      configurable: true,
      value: originalParent,
    });
  });

  function selectThread(nonce: string, threadId = 'thread-1') {
    const event = new MessageEvent('message', {
      data: {
        __xpaiChatKit: true,
        type: 'command',
        command: 'onSetThreadId',
        nonce,
        data: { threadId },
      },
      origin: 'https://example.com',
    });
    Object.defineProperty(event, 'source', { value: parentWindow });
    window.dispatchEvent(event);
  }

  it.each([false, true])(
    'holds early thread commands until mount and drops them after runtime replacement (%s)',
    async (replace) => {
      let ready: (() => void) | undefined;
      function Probe() {
        ready = useParentMessenger().markSurfaceReady;
        return null;
      }
      render(
        <ParentMessengerProvider initialOptions={null}>
          <Probe />
        </ParentMessengerProvider>,
      );
      selectThread('early', 'other-thread');
      expect(mocks.stream.reset).not.toHaveBeenCalled();
      if (replace) {
        const event = new MessageEvent('message', {
          origin: 'https://example.com',
          data: {
            __xpaiChatKit: true,
            type: 'command',
            command: 'onSetOptions',
            nonce: 'replace',
            data: { api: { apiUrl: '/api', xpertId: 'another' } },
          },
        });
        Object.defineProperty(event, 'source', { value: parentWindow });
        window.dispatchEvent(event);
      }
      act(() => {
        ready?.();
        ready?.();
      });
      await waitFor(() =>
        expect(parentWindow.postMessage).toHaveBeenCalledWith(
          expect.objectContaining({
            nonce: 'early',
            ...(replace
              ? { error: expect.any(Error) }
              : { response: { ok: true } }),
          }),
          expect.any(String),
        ),
      );
      expect(mocks.stream.loadThread).toHaveBeenCalledTimes(replace ? 0 : 1);
    },
  );

  it('blocks an embedding host thread change when the Workbench cannot save', async () => {
    const prepare = vi.fn(async () => false);
    function Probe() {
      useParentMessenger({ onPrepareLeave: prepare });
      return null;
    }
    render(
      <ParentMessengerProvider>
        <Probe />
      </ParentMessengerProvider>,
    );
    selectThread('blocked', 'other-thread');
    await waitFor(() => expect(prepare).toHaveBeenCalledOnce());
    expect(mocks.stream.reset).not.toHaveBeenCalled();
    await waitFor(() =>
      expect(parentWindow.postMessage).toHaveBeenCalledWith(
        expect.objectContaining({ nonce: 'blocked', error: expect.any(Error) }),
        expect.any(String),
      ),
    );
    prepare.mockResolvedValue(true);
    selectThread('ready', 'other-thread');
    await waitFor(() =>
      expect(mocks.stream.reset).toHaveBeenCalledWith(
        'other-thread',
        undefined,
        { suppressThreadChange: true },
      ),
    );
  });

  it.each([
    ['session', { sessionKey: 'new-session' }],
    ['group', { group: { id: 'new-group' } }],
  ] satisfies [string, Partial<ChatKitOptions>][])(
    'saves before replacing the host %s identity',
    async (_name, change) => {
      const prepare = vi.fn(async () => true);
      const onSetOptions = vi.fn();
      function Probe() {
        useParentMessenger({ onPrepareLeave: prepare, onSetOptions });
        return null;
      }
      render(
        <ParentMessengerProvider>
          <Probe />
        </ParentMessengerProvider>,
      );
      const options: ChatKitOptions = {
        api: {
          apiUrl: 'https://api.example.com',
          getClientSecret: async () => 'secret',
        },
        sessionKey: 'session',
        group: { id: 'group' },
      };
      const send = (nonce: string, data: ChatKitOptions) => {
        const event = new MessageEvent('message', {
          origin: 'https://example.com',
          data: {
            __xpaiChatKit: true,
            type: 'command',
            command: 'onSetOptions',
            nonce,
            data,
          },
        });
        Object.defineProperty(event, 'source', { value: parentWindow });
        act(() => window.dispatchEvent(event));
      };
      send('initial', options);
      await waitFor(() => expect(onSetOptions).toHaveBeenCalledWith(options));
      prepare.mockClear().mockResolvedValue(false);
      onSetOptions.mockClear();
      const next = { ...options, ...change };
      send('blocked-identity', next);
      await waitFor(() =>
        expect(parentWindow.postMessage).toHaveBeenCalledWith(
          expect.objectContaining({
            nonce: 'blocked-identity',
            error: expect.any(Error),
          }),
          expect.any(String),
        ),
      );
      expect(prepare).toHaveBeenCalledOnce();
      expect(onSetOptions).not.toHaveBeenCalled();
      prepare.mockResolvedValue(true);
      send('saved-identity', next);
      await waitFor(() => expect(onSetOptions).toHaveBeenCalledWith(next));
      expect(prepare).toHaveBeenCalledTimes(2);
      prepare.mockClear();
      send('theme-only', { ...next, theme: { density: 'compact' } });
      await waitFor(() => expect(onSetOptions).toHaveBeenCalledTimes(2));
      expect(prepare).not.toHaveBeenCalled();
    },
  );

  it('answers the generic prepareLeave handshake using only the mounted Workbench', async () => {
    const prepare = vi.fn(async () => false);
    function Probe() {
      useParentMessenger({ onPrepareLeave: prepare });
      return null;
    }
    render(
      <ParentMessengerProvider>
        <Probe />
      </ParentMessengerProvider>,
    );
    const event = new MessageEvent('message', {
      origin: 'https://example.com',
      data: {
        __xpaiChatKit: true,
        type: 'command',
        command: 'onPrepareLeave',
        nonce: 'leave',
        data: null,
      },
    });
    Object.defineProperty(event, 'source', { value: parentWindow });
    window.dispatchEvent(event);
    await waitFor(() =>
      expect(parentWindow.postMessage).toHaveBeenCalledWith(
        expect.objectContaining({ nonce: 'leave', response: false }),
        expect.any(String),
      ),
    );
  });

  it('acknowledges precise message focus only after completion without resetting the thread', async () => {
    let finish!: (result: { success: true; status: 'opened' }) => void;
    const onFocusMessage = vi.fn(
      () =>
        new Promise<{ success: true; status: 'opened' }>((resolve) => {
          finish = resolve;
        }),
    );
    function Probe() {
      useParentMessenger({ onFocusMessage });
      return null;
    }
    render(
      <ParentMessengerProvider>
        <Probe />
      </ParentMessengerProvider>,
    );
    const event = new MessageEvent('message', {
      source: window.parent,
      data: {
        __xpaiChatKit: true,
        type: 'command',
        command: 'onFocusMessage',
        nonce: 'focus',
        data: {
          conversationId: 'conversation',
          threadId: 'side',
          messageId: 'old',
        },
      },
    });
    act(() => window.dispatchEvent(event));
    await waitFor(() =>
      expect(onFocusMessage).toHaveBeenCalledWith({
        conversationId: 'conversation',
        threadId: 'side',
        messageId: 'old',
      }),
    );
    expect(
      parentWindow.postMessage.mock.calls.some(
        ([value]) => value.nonce === 'focus',
      ),
    ).toBe(false);
    await act(async () => {
      finish({ success: true, status: 'opened' });
    });
    await waitFor(() =>
      expect(parentWindow.postMessage).toHaveBeenCalledWith(
        expect.objectContaining({
          nonce: 'focus',
          response: { success: true, status: 'opened' },
        }),
        expect.any(String),
      ),
    );
    expect(mocks.stream.reset).not.toHaveBeenCalled();
    expect(mocks.stream.submit).not.toHaveBeenCalled();
  });

  it('dispatches local composer changes without requiring a parent window', async () => {
    Object.defineProperty(window, 'parent', {
      configurable: true,
      value: window,
    });
    const onSetComposerValue = vi.fn();
    const onFocusComposer = vi.fn();
    let messenger: ReturnType<typeof useParentMessenger> | undefined;
    function LocalComposer() {
      messenger = useParentMessenger({ onSetComposerValue, onFocusComposer });
      return null;
    }
    render(
      <ParentMessengerProvider>
        <LocalComposer />
      </ParentMessengerProvider>,
    );
    const payload = {
      appendReferences: true,
      references: [{ id: 'quote', type: 'quote' as const, text: 'Evidence' }],
    };
    await act(async () => {
      await messenger?.updateComposer(payload);
      await messenger?.focusComposer();
    });
    expect(onSetComposerValue).toHaveBeenCalledWith(payload);
    expect(onFocusComposer).toHaveBeenCalledOnce();
    expect(parentWindow.postMessage).not.toHaveBeenCalled();
  });

  it('reloads the same thread and acknowledges only after its history is loaded', async () => {
    let finish!: () => void;
    mocks.stream.loadThread.mockReturnValue(
      new Promise<void>((resolve) => {
        finish = resolve;
      }),
    );
    render(
      <ParentMessengerProvider>
        <div />
      </ParentMessengerProvider>,
    );
    selectThread('history-retry');
    await waitFor(() =>
      expect(mocks.stream.loadThread).toHaveBeenCalledWith('thread-1'),
    );
    expect(mocks.stream.reset).not.toHaveBeenCalled();
    expect(
      parentWindow.postMessage.mock.calls.some(
        ([value]) => value.nonce === 'history-retry',
      ),
    ).toBe(false);
    finish();
    await waitFor(() =>
      expect(parentWindow.postMessage).toHaveBeenCalledWith(
        expect.objectContaining({
          nonce: 'history-retry',
          response: { ok: true },
        }),
        expect.any(String),
      ),
    );
  });

  it('returns a failed history load to the host rather than reporting success', async () => {
    const error = new Error('history unavailable');
    mocks.stream.loadThread.mockRejectedValue(error);
    render(
      <ParentMessengerProvider>
        <div />
      </ParentMessengerProvider>,
    );
    selectThread('history-failed', 'thread-2');
    await waitFor(() =>
      expect(parentWindow.postMessage).toHaveBeenCalledWith(
        expect.objectContaining({
          nonce: 'history-failed',
          error,
          response: undefined,
        }),
        expect.any(String),
      ),
    );
    expect(mocks.stream.reset).toHaveBeenCalledWith('thread-2', undefined, {
      suppressThreadChange: true,
    });
  });

  it('does not let a matching channel bypass the expected origin', () => {
    const event = new MessageEvent('message', {
      data: {
        __xpaiChatKit: true,
        channelId: 'matching-channel',
      },
      origin: 'https://untrusted.example.com',
    });
    Object.defineProperty(event, 'source', {
      configurable: true,
      value: { postMessage: vi.fn() },
    });

    expect(
      isTrustedChatKitMessageEvent(event, {
        channelId: 'matching-channel',
        expectedOrigin: 'https://trusted.example.com',
        expectedSource: window,
      }),
    ).toBe(false);
  });

  it('waits for the new chat to mount before accepting commands after a display-only view', async () => {
    let ready: (() => void) | undefined;
    function Probe() {
      ready = useParentMessenger().markSurfaceReady;
      return null;
    }
    const api = { apiUrl: '/api', xpertId: 'agent', getClientSecret: vi.fn() };
    render(
      <ParentMessengerProvider
        initialOptions={{
          api: { ...api, projectId: 'project' },
          workbench: { readOnly: true },
        }}
      >
        <Probe />
      </ParentMessengerProvider>,
    );
    ready?.();
    function send(command: string, nonce: string, data: object) {
      const event = new MessageEvent('message', {
        origin: 'https://example.com',
        data: { __xpaiChatKit: true, type: 'command', command, nonce, data },
      });
      Object.defineProperty(event, 'source', { value: parentWindow });
      window.dispatchEvent(event);
    }
    send('onSetOptions', 'leave-display', { api });
    send('onSendUserMessage', 'early-send', { text: 'After display' });
    expect(mocks.stream.submit).not.toHaveBeenCalled();
    expect(parentWindow.postMessage).not.toHaveBeenCalledWith(
      expect.objectContaining({ nonce: 'early-send' }),
      expect.any(String),
    );
    act(() => ready?.());
    await waitFor(() => expect(mocks.stream.submit).toHaveBeenCalledOnce());
    expect(parentWindow.postMessage).toHaveBeenCalledWith(
      expect.objectContaining({ nonce: 'early-send', response: { ok: true } }),
      expect.any(String),
    );
  });

  it('rejects parent send and thread commands before and after a read-only project mounts', async () => {
    function Ready() {
      const { markSurfaceReady } = useParentMessenger();
      React.useEffect(() => markSurfaceReady?.(), [markSurfaceReady]);
      return null;
    }
    const options: ChatKitOptions = {
      api: {
        apiUrl: '/api',
        xpertId: 'agent',
        projectId: 'project',
        getClientSecret: vi.fn(),
      },
      workbench: { enabled: true, readOnly: true },
    };
    const tree = (ready: boolean) => (
      <ParentMessengerProvider initialOptions={options}>
        {ready && <Ready />}
      </ParentMessengerProvider>
    );
    const { rerender } = render(tree(false));
    selectThread('early-thread', 'private');
    rerender(tree(true));
    const event = new MessageEvent('message', {
      data: {
        __xpaiChatKit: true,
        type: 'command',
        command: 'onSendUserMessage',
        nonce: 'no-message',
        data: { text: 'message' },
      },
      origin: 'https://example.com',
    });
    Object.defineProperty(event, 'source', { value: parentWindow });
    window.dispatchEvent(event);
    for (const nonce of ['early-thread', 'no-message']) {
      await waitFor(() =>
        expect(parentWindow.postMessage).toHaveBeenCalledWith(
          expect.objectContaining({
            nonce,
            type: 'response',
            error: expect.any(Error),
          }),
          expect.any(String),
        ),
      );
    }
    expect(mocks.stream.submit).not.toHaveBeenCalled();
    expect(mocks.stream.loadThread).not.toHaveBeenCalled();
    expect(mocks.stream.reset).not.toHaveBeenCalled();
  });

  it('passes planMode through sendUserMessage input and state', async () => {
    render(
      <ParentMessengerProvider>
        <div />
      </ParentMessengerProvider>,
    );

    const event = new MessageEvent('message', {
      data: {
        __xpaiChatKit: true,
        type: 'command',
        command: 'onSendUserMessage',
        nonce: 'plan-mode-test',
        data: {
          text: 'Plan this change',
          planMode: true,
        },
      },
      origin: 'https://example.com',
    });
    Object.defineProperty(event, 'source', {
      configurable: true,
      value: parentWindow,
    });

    window.dispatchEvent(event);

    await waitFor(() => expect(mocks.stream.submit).toHaveBeenCalledTimes(1));
    expect(mocks.stream.submit).toHaveBeenCalledWith(
      expect.objectContaining({
        input: {
          input: 'Plan this change',
          planMode: true,
        },
        state: {
          human: {
            input: 'Plan this change',
            planMode: true,
          },
        },
      }),
      expect.any(Object),
    );
  });

  it('passes runtimeCapabilities through sendUserMessage input and state', async () => {
    render(
      <ParentMessengerProvider>
        <div />
      </ParentMessengerProvider>,
    );

    const runtimeCapabilities = {
      mode: 'allowlist' as const,
      skills: { workspaceId: 'workspace-1', ids: ['skill-1'] },
      plugins: { nodeKeys: ['middleware-1'] },
    };
    const event = new MessageEvent('message', {
      data: {
        __xpaiChatKit: true,
        type: 'command',
        command: 'onSendUserMessage',
        nonce: 'runtime-capabilities-test',
        data: {
          text: 'Use this capability',
          runtimeCapabilities,
        },
      },
      origin: 'https://example.com',
    });
    Object.defineProperty(event, 'source', {
      configurable: true,
      value: parentWindow,
    });

    window.dispatchEvent(event);

    await waitFor(() => expect(mocks.stream.submit).toHaveBeenCalledTimes(1));
    expect(mocks.stream.submit).toHaveBeenCalledWith(
      expect.objectContaining({
        input: {
          input: 'Use this capability',
          runtimeCapabilities,
        },
        state: {
          human: {
            input: 'Use this capability',
            runtimeCapabilities,
          },
        },
      }),
      expect.any(Object),
    );
  });

  it('uses an explicit model and otherwise carries the composer selection', async () => {
    render(
      <ParentMessengerProvider>
        <div />
      </ParentMessengerProvider>,
    );

    const dispatch = (nonce: string, model?: string) => {
      const event = new MessageEvent('message', {
        data: {
          __xpaiChatKit: true,
          type: 'command',
          command: 'onSendUserMessage',
          nonce,
          data: { text: nonce, ...(model ? { model } : {}) },
        },
        origin: 'https://example.com',
      });
      Object.defineProperty(event, 'source', {
        configurable: true,
        value: parentWindow,
      });
      window.dispatchEvent(event);
    };

    dispatch('explicit-model', 'mdl_explicit');
    await waitFor(() => expect(mocks.stream.submit).toHaveBeenCalledTimes(1));
    expect(mocks.stream.submit.mock.calls[0]?.[0]).toMatchObject({
      input: { input: 'explicit-model', model: 'mdl_explicit' },
    });

    mocks.stream.selectedModelId = 'mdl_default';
    dispatch('selected-model');
    await waitFor(() => expect(mocks.stream.submit).toHaveBeenCalledTimes(2));
    expect(mocks.stream.submit.mock.calls[1]?.[0]).toMatchObject({
      input: { input: 'selected-model', model: 'mdl_default' },
    });
  });

  it('queues parent sendUserMessage commands while the stream is loading', async () => {
    mocks.stream.isLoading = true;

    render(
      <ParentMessengerProvider>
        <div />
      </ParentMessengerProvider>,
    );

    const event = new MessageEvent('message', {
      data: {
        __xpaiChatKit: true,
        type: 'command',
        command: 'onSendUserMessage',
        nonce: 'queued-follow-up-test',
        data: {
          text: 'Send after the current run',
        },
      },
      origin: 'https://example.com',
    });
    Object.defineProperty(event, 'source', {
      configurable: true,
      value: parentWindow,
    });

    window.dispatchEvent(event);

    await waitFor(() => expect(mocks.stream.submit).toHaveBeenCalledTimes(1));
    const [, submitOptions] = mocks.stream.submit.mock.calls[0];
    expect(submitOptions).toMatchObject({
      followUpMode: 'queue',
    });
    expect(submitOptions).not.toHaveProperty('optimisticValues');
  });

  it('dispatches setPetEnabled commands to registered handlers', async () => {
    const onSetPetEnabled = vi.fn();
    render(
      <ParentMessengerProvider>
        <PetEnabledProbe onSetPetEnabled={onSetPetEnabled} />
      </ParentMessengerProvider>,
    );

    const event = new MessageEvent('message', {
      data: {
        __xpaiChatKit: true,
        type: 'command',
        command: 'onSetPetEnabled',
        nonce: 'pet-enabled-test',
        data: {
          enabled: false,
        },
      },
      origin: 'https://example.com',
    });
    Object.defineProperty(event, 'source', {
      configurable: true,
      value: parentWindow,
    });

    window.dispatchEvent(event);

    await waitFor(() => expect(onSetPetEnabled).toHaveBeenCalledWith(false));
    expect(parentWindow.postMessage).toHaveBeenCalledWith(
      expect.objectContaining({
        __xpaiChatKit: true,
        type: 'response',
        nonce: 'pet-enabled-test',
        response: { ok: true },
      }),
      '*',
    );
  });

  it('dispatches setRuntimeCapabilities commands to registered handlers', async () => {
    const onSetRuntimeCapabilities = vi.fn();
    const runtimeCapabilities = {
      mode: 'allowlist' as const,
      skills: { workspaceId: 'workspace-1', ids: ['skill-1'] },
      plugins: { nodeKeys: [] },
      subAgents: { nodeKeys: [] },
    };

    render(
      <ParentMessengerProvider>
        <RuntimeCapabilitiesProbe
          onSetRuntimeCapabilities={onSetRuntimeCapabilities}
        />
      </ParentMessengerProvider>,
    );

    const event = new MessageEvent('message', {
      data: {
        __xpaiChatKit: true,
        type: 'command',
        command: 'onSetRuntimeCapabilities',
        nonce: 'runtime-capabilities-command-test',
        data: runtimeCapabilities,
      },
      origin: 'https://example.com',
    });
    Object.defineProperty(event, 'source', {
      configurable: true,
      value: parentWindow,
    });

    window.dispatchEvent(event);

    await waitFor(() =>
      expect(onSetRuntimeCapabilities).toHaveBeenCalledWith(
        runtimeCapabilities,
      ),
    );
    expect(parentWindow.postMessage).toHaveBeenCalledWith(
      expect.objectContaining({
        __xpaiChatKit: true,
        type: 'response',
        nonce: 'runtime-capabilities-command-test',
        response: { ok: true },
      }),
      '*',
    );
  });

  it('dispatches setComposerValue runtime capability insert payloads to registered handlers', async () => {
    const onSetComposerValue = vi.fn();
    const runtimeCapabilities = {
      mode: 'allowlist' as const,
      skills: { workspaceId: 'workspace-1', ids: ['skill-1'] },
      plugins: { nodeKeys: [] },
      subAgents: { nodeKeys: [] },
    };

    render(
      <ParentMessengerProvider>
        <ComposerValueProbe onSetComposerValue={onSetComposerValue} />
      </ParentMessengerProvider>,
    );

    const event = new MessageEvent('message', {
      data: {
        __xpaiChatKit: true,
        type: 'command',
        command: 'onSetComposerValue',
        nonce: 'runtime-capabilities-insert-command-test',
        data: {
          runtimeCapabilities,
          insertRuntimeCapabilities: true,
        },
      },
      origin: 'https://example.com',
    });
    Object.defineProperty(event, 'source', {
      configurable: true,
      value: parentWindow,
    });

    window.dispatchEvent(event);

    await waitFor(() =>
      expect(onSetComposerValue).toHaveBeenCalledWith({
        runtimeCapabilities,
        insertRuntimeCapabilities: true,
      }),
    );
    expect(parentWindow.postMessage).toHaveBeenCalledWith(
      expect.objectContaining({
        __xpaiChatKit: true,
        type: 'response',
        nonce: 'runtime-capabilities-insert-command-test',
        response: { ok: true },
      }),
      '*',
    );
  });

  it('accepts a matching channel when a WebView exposes a different parent source proxy', async () => {
    const onSetComposerValue = vi.fn();
    render(
      <ParentMessengerProvider channelId="dingtalk-channel">
        <ComposerValueProbe onSetComposerValue={onSetComposerValue} />
      </ParentMessengerProvider>,
    );

    const data = {
      __xpaiChatKit: true,
      channelId: 'dingtalk-channel',
      type: 'command',
      command: 'onSetComposerValue',
      nonce: 'dingtalk-source-proxy-test',
      data: {
        text: 'Bridge restored',
      },
    };
    const event = new MessageEvent('message', {
      data,
      origin: 'https://example.com',
    });
    Object.defineProperty(event, 'source', {
      configurable: true,
      value: { postMessage: vi.fn() },
    });

    window.dispatchEvent(event);

    await waitFor(() =>
      expect(onSetComposerValue).toHaveBeenCalledWith({
        text: 'Bridge restored',
      }),
    );
    expect(parentWindow.postMessage).toHaveBeenCalledWith(
      expect.objectContaining({
        __xpaiChatKit: true,
        channelId: 'dingtalk-channel',
        type: 'response',
        nonce: 'dingtalk-source-proxy-test',
        response: { ok: true },
      }),
      '*',
    );
  });

  it('rejects an incorrect channel when the parent source also differs', async () => {
    const onSetComposerValue = vi.fn();
    render(
      <ParentMessengerProvider channelId="expected-channel">
        <ComposerValueProbe onSetComposerValue={onSetComposerValue} />
      </ParentMessengerProvider>,
    );

    const event = new MessageEvent('message', {
      data: {
        __xpaiChatKit: true,
        channelId: 'wrong-channel',
        type: 'command',
        command: 'onSetComposerValue',
        nonce: 'wrong-channel-test',
        data: {
          text: 'Do not accept this',
        },
      },
      origin: 'https://example.com',
    });
    Object.defineProperty(event, 'source', {
      configurable: true,
      value: { postMessage: vi.fn() },
    });

    window.dispatchEvent(event);
    await Promise.resolve();

    expect(onSetComposerValue).not.toHaveBeenCalled();
    expect(parentWindow.postMessage).not.toHaveBeenCalled();
  });

  it('sends chat minimize events to the parent frame', () => {
    render(
      <ParentMessengerProvider>
        <ChatMinimizeEventProbe />
      </ParentMessengerProvider>,
    );

    expect(parentWindow.postMessage).toHaveBeenCalledWith(
      expect.objectContaining({
        __xpaiChatKit: true,
        type: 'event',
        event: 'chat_minimize_change',
        data: { minimized: true },
      }),
      '*',
      undefined,
    );
  });
});
