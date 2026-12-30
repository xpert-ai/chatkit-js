import type { ChatKitOptions } from '@xpert-ai/chatkit-types';
import { decodeBase64 } from '@xpert-ai/chatkit-web-shared';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ChatKitElement, registerChatKitElement } from './ChatKitElement';

const frame = vi.hoisted(() => ({
  update: vi.fn(),
  send: vi.fn(),
  select: vi.fn(),
  getSecret: (_value: string | null): Promise<unknown> => Promise.resolve(null),
  sendEvent: (_payload: [string, unknown]) => {},
  sendPetOptions: (_payload: { pet: ChatKitOptions['pet'] | null }) => {},
}));
vi.mock('./ChatFrameMessenger', () => ({
  ChatFrameMessenger: class {
    constructor({
      handlers,
    }: {
      handlers: { onGetClientSecret: typeof frame.getSecret };
    }) {
      frame.getSecret = handlers.onGetClientSecret;
    }
    commands = {
      setOptions: frame.update,
      setPetEnabled: vi.fn(),
      sendUserMessage: frame.send,
      setThreadId: frame.select,
    };
    on(event: 'public_event', handler: typeof frame.sendEvent): void;
    on(event: string, handler: typeof frame.sendPetOptions): void;
    on(
      event: string,
      handler: typeof frame.sendEvent & typeof frame.sendPetOptions,
    ) {
      if (event === 'public_event') frame.sendEvent = handler;
      if (event === 'pet_options_change') frame.sendPetOptions = handler;
    }
    connect() {}
    disconnect() {}
    setTargetOrigin() {}
  },
}));
registerChatKitElement();

const defaults = {
  displayMode: 'pet',
  api: {
    apiUrl: '/api/ai',
    xpertId: 'assistant',
    getClientSecret: async () => 'fixture',
  },
  sessionKey: 'hosted-session-1',
} satisfies ChatKitOptions;
function readOnlyProject(projectId: string) {
  return {
    ...defaults,
    api: { ...defaults.api, projectId },
    workbench: { enabled: true, readOnly: true },
  };
}
function mount(options: ChatKitOptions = defaults, id = '') {
  const element = document.createElement('xpertai-chatkit') as ChatKitElement;
  element.id = id;
  element.setOptions({ frameUrl: '/chatkit/', ...options });
  document.body.append(element);
  return element;
}
function pet(element: ChatKitElement) {
  return element.shadowRoot!.querySelector<HTMLElement>(
    '[data-chatkit-host-pet]',
  );
}
function clickClose(element: ChatKitElement) {
  pet(element)!.dispatchEvent(new MouseEvent('contextmenu', { bubbles: true }));
  element
    .shadowRoot!.querySelector<HTMLButtonElement>('[role="menuitem"]')!
    .click();
}
function reopenButton(element: ChatKitElement) {
  return Array.from(element.shadowRoot!.querySelectorAll('button')).find(
    (button) => ['Show pet', '显示宠物'].includes(button.textContent ?? ''),
  );
}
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
  vi.restoreAllMocks();
  vi.clearAllMocks();
});

describe('pet launcher dismissal', () => {
  it('clears private summaries and drafts on display mode and ignores late pet events', () => {
    const chat: ChatKitOptions = {
      ...defaults,
      displayMode: 'chat',
      locale: 'en',
    };
    const element = mount(chat);
    const root = element.shadowRoot!;
    const emit = () =>
      frame.sendEvent([
        'log',
        {
          name: 'thread.summary',
          data: {
            title: 'Private',
            message: 'Private text',
            threadId: 'private',
            status: 'completed',
          },
        },
      ]);
    frame.sendPetOptions({ pet: true });
    emit();
    expect(root.textContent).toContain('Private text');
    root
      .querySelector('[data-chatkit-pet-summary]')!
      .dispatchEvent(new Event('pointerenter'));
    Array.from(root.querySelectorAll('button'))
      .find((b) => b.textContent === 'Reply')!
      .click();
    const input = root.querySelector('input')!;
    input.value = 'Private reply';
    input.dispatchEvent(new Event('input'));
    const log = vi.fn();
    element.addEventListener('chatkit.log', log);
    const project = readOnlyProject('project');
    element.setOptions({ ...project, displayMode: 'chat' });
    expect(pet(element)).toBeNull();
    expect(root.querySelector('input')).toBeNull();
    expect(root.textContent).not.toContain('Private text');
    element.setOptions(project);
    expect(element.dataset.displayMode).toBe('chat');
    frame.sendPetOptions({ pet: true });
    emit();
    expect(log).not.toHaveBeenCalled();
    expect(pet(element)).toBeNull();
    expect(reopenButton(element)).toBeUndefined();
    element.setOptions(chat);
    expect(pet(element)).toBeNull();
    element.setOptions({ ...chat, pet: true });
    expect(pet(element)).toBeTruthy();
    expect(root.textContent).not.toContain('Private text');
    expect(root.querySelector('input')).toBeNull();
  });

  it('conceals the old editor when changing to display mode is refused', async () => {
    const element = mount({ ...defaults, displayMode: 'chat' });
    const iframe = element.shadowRoot!.querySelector('iframe')!;
    iframe.dispatchEvent(new Event('load'));
    const error = vi.fn();
    element.addEventListener('chatkit.error', error);
    const resolver = vi.fn(async () => 'visitor');
    frame.update.mockRejectedValueOnce(new Error('Unsaved changes'));
    element.setOptions({
      ...defaults,
      api: { ...defaults.api, projectId: 'project', getClientSecret: resolver },
      workbench: { readOnly: true },
    });
    expect(iframe.style.visibility).toBe('hidden');
    await vi.waitFor(() => expect(error).toHaveBeenCalledOnce());
    expect(iframe.style.visibility).toBe('hidden');
    await expect(frame.getSecret('private')).rejects.toThrow();
    expect(resolver).not.toHaveBeenCalled();
    await expect(
      element.sendUserMessage({ text: 'must not send' }),
    ).rejects.toThrow();
    await expect(element.setThreadId('private')).rejects.toThrow();
    expect(frame.send).not.toHaveBeenCalled();
    expect(frame.select).not.toHaveBeenCalled();
    element.setOptions({ ...defaults, displayMode: 'chat' });
    await vi.waitFor(() => expect(iframe.style.visibility).toBe(''));
  });

  it('does not deliver a late credential to a replacement session', async () => {
    let finish!: (value: string) => void;
    const response = new Promise<string>((resolve) => {
      finish = resolve;
    });
    const element = mount({
      ...defaults,
      api: {
        ...defaults.api,
        projectId: 'one',
        getClientSecret: () => response,
      },
      workbench: { readOnly: true },
      initialThread: 'member-thread',
    });
    const iframe = element.shadowRoot!.querySelector('iframe')!;
    iframe.dispatchEvent(new Event('load'));
    const pending = frame.getSecret(null);
    element.setOptions(readOnlyProject('two'));
    finish('previous');
    await expect(pending).rejects.toThrow('superseded');
    await vi.waitFor(() => expect(frame.update).toHaveBeenCalledOnce());
    const options = frame.update.mock.calls[0][0];
    expect(options).not.toHaveProperty('initialThread');
    expect(options.api).not.toHaveProperty('getClientSecret');
    expect(options.api.projectId).toBe('two');
    expect(options.workbench.readOnly).toBe(true);
  });

  it('rejects a late credential even after switching back to the same project', async () => {
    let finish!: (secret: string) => void;
    const pending = new Promise<string>((resolve) => {
      finish = resolve;
    });
    const first = readOnlyProject('one');
    const element = mount({
      ...first,
      api: { ...first.api, getClientSecret: () => pending },
    });
    const original = frame.getSecret(null);
    element.setOptions(readOnlyProject('two'));
    element.setOptions(first);
    finish('old');
    await expect(original).rejects.toThrow('superseded');
  });

  it('keeps a credential refresh valid when only presentation changes', async () => {
    const options = readOnlyProject('one');
    const element = mount(options);
    const pending = frame.getSecret(null);
    element.setOptions({ ...options, locale: 'en' });
    await expect(pending).resolves.toBe('fixture');
  });

  it('preserves a class-based host credential callback and a project getter', async () => {
    class Api {
      apiUrl = '/api/ai';
      xpertId = 'assistant';
      #identity = 'member';
      async getClientSecret() {
        return this.#identity;
      }
    }
    class Display extends Api {
      get projectId() {
        return 'display';
      }
    }
    const element = mount({ ...defaults, displayMode: 'chat', api: new Api() });
    const iframe = element.shadowRoot!.querySelector('iframe')!;
    iframe.dispatchEvent(new Event('load'));
    await expect(frame.getSecret(null)).resolves.toBe('member');
    element.setOptions({
      ...defaults,
      api: new Display(),
      workbench: { readOnly: true },
    });
    expect(iframe.style.visibility).toBe('hidden');
    await vi.waitFor(() =>
      expect(frame.update).toHaveBeenCalledWith(
        expect.objectContaining({
          api: expect.objectContaining({ projectId: 'display' }),
          workbench: expect.objectContaining({ readOnly: true }),
        }),
      ),
    );
  });

  it('isolates a public binding even when the host mutates and resubmits its options', async () => {
    const workbench: NonNullable<ChatKitOptions['workbench']> = {
      enabled: true,
    };
    const options: ChatKitOptions = {
      ...defaults,
      displayMode: 'chat',
      workbench,
    };
    const element = mount(options);
    const iframe = element.shadowRoot!.querySelector('iframe')!;
    iframe.dispatchEvent(new Event('load'));
    const error = vi.fn();
    element.addEventListener('chatkit.error', error);
    frame.update.mockRejectedValueOnce(new Error('Unsaved changes'));
    workbench.readOnly = true;
    options.api = {
      ...defaults.api,
      projectId: 'public',
      getClientSecret: async () => 'visitor',
    };
    element.setOptions(options);
    expect(iframe.style.visibility).toBe('hidden');
    delete workbench.readOnly;
    options.api.projectId = 'changed';
    await vi.waitFor(() => expect(error).toHaveBeenCalledOnce());
    expect(frame.update).toHaveBeenCalledWith(
      expect.objectContaining({
        api: expect.objectContaining({ projectId: 'public' }),
        workbench: expect.objectContaining({ readOnly: true }),
      }),
    );
    expect(iframe.style.visibility).toBe('hidden');
    await expect(
      element.sendUserMessage({ text: 'do not send' }),
    ).rejects.toThrow();
    expect(frame.send).not.toHaveBeenCalled();
  });

  it('rejects a command invoked in display mode even when immediately returning to chat', async () => {
    const element = mount();
    const iframe = element.shadowRoot!.querySelector('iframe')!;
    iframe.dispatchEvent(new Event('load'));
    element.setOptions(readOnlyProject('project'));
    const pending = element.sendUserMessage({ text: 'do not replay' });
    element.setOptions(defaults);
    await expect(pending).rejects.toThrow();
    expect(frame.send).not.toHaveBeenCalled();
    await element.sendUserMessage({ text: 'member' });
    expect(frame.send).toHaveBeenCalledOnce();
  });

  it('keeps an uncontrolled dismissal on the element through options and frame updates', () => {
    const element = mount();
    const changes = vi.fn();
    element.addEventListener('chatkit.pet.launcher.visibility.change', changes);
    clickClose(element);
    element.setOptions({ ...defaults, locale: 'zh-CN', theme: 'dark' });
    frame.sendPetOptions({ pet: true });
    expect(pet(element)).toBeNull();
    expect(reopenButton(element)?.textContent).toBe('显示宠物');
    reopenButton(element)!.click();
    expect(pet(element)).toBeTruthy();
    expect(changes.mock.calls.map(([event]) => event.detail)).toEqual([
      { visible: false },
      { visible: true },
    ]);
    clickClose(element);
    expect(pet(mount())).toBeTruthy();
    element.setOptions({ ...defaults, sessionKey: 'another-session' });
    expect(pet(element)).toBeTruthy();
  });

  it('accepts the boolean pet shorthand in launcher mode and keeps chat mode disabled without a restore button', () => {
    const element = mount({ ...defaults, pet: false });
    expect(pet(element)).toBeNull();
    expect(reopenButton(element)).toBeDefined();
    element.setOptions({ ...defaults, pet: true });
    expect(pet(element)).toBeTruthy();
    expect(reopenButton(element)).toBeUndefined();
    element.setOptions({ ...defaults, pet: false, displayMode: 'chat' });
    expect(pet(element)).toBeNull();
    expect(reopenButton(element)).toBeUndefined();
  });

  it.each([true, { enabled: true }])(
    'closes and reopens a fixed %j launcher without a host listener',
    (petOption) => {
      const options = { ...defaults, pet: petOption };
      const element = mount(options);
      clickClose(element);
      element.setOptions({ ...options, theme: 'dark' });
      expect(pet(element)).toBeNull();
      reopenButton(element)!.click();
      expect(pet(element)).toBeTruthy();
    },
  );

  it('closes the panel when the host hides the launcher and retains the same frame on reopen', () => {
    const element = mount({ ...defaults, pet: true });
    const iframe = element.shadowRoot!.querySelector('iframe');
    pet(element)!.click();
    expect(element.dataset.chatOpen).toBe('true');
    element.setOptions({ ...defaults, pet: false });
    expect(element.dataset.chatOpen).toBeUndefined();
    expect(pet(element)).toBeNull();
    reopenButton(element)!.click();
    expect(element.dataset.chatOpen).toBeUndefined();
    pet(element)!.click();
    expect(element.dataset.chatOpen).toBe('true');
    expect(element.shadowRoot!.querySelector('iframe')).toBe(iframe);
  });

  it('applies host visibility changes and sends user changes to both the frame and the host', async () => {
    const options = (enabled: boolean) => ({
      ...defaults,
      pet: { enabled },
    });
    const element = mount(options(false));
    expect(pet(element)).toBeNull();
    const iframe = element.shadowRoot!.querySelector('iframe')!;
    iframe.dispatchEvent(new Event('load'));
    const frameUrl = iframe.src;
    expect(decodeBase64(new URL(frameUrl).hash.slice(1))).toHaveProperty(
      'options.pet',
      { enabled: false },
    );
    const changes = vi.fn();
    element.addEventListener('chatkit.pet.launcher.visibility.change', changes);
    frame.sendPetOptions({ pet: true });
    expect(pet(element)).toBeNull();
    reopenButton(element)!.click();
    await Promise.resolve();
    expect(frame.update).toHaveBeenLastCalledWith(
      expect.objectContaining({ pet: { enabled: true } }),
    );
    expect(pet(element)).toBeTruthy();
    expect(changes).toHaveBeenLastCalledWith(
      expect.objectContaining({ detail: { visible: true } }),
    );
    element.setOptions(options(true));
    expect(pet(element)).toBeTruthy();
    clickClose(element);
    await Promise.resolve();
    expect(pet(element)).toBeNull();
    expect(frame.update).toHaveBeenLastCalledWith(
      expect.objectContaining({ pet: { enabled: false } }),
    );
    expect(changes).toHaveBeenLastCalledWith(
      expect.objectContaining({ detail: { visible: false } }),
    );
    element.setOptions(options(false));
    expect(pet(element)).toBeNull();
    expect(changes).toHaveBeenCalledTimes(2);
  });
});
