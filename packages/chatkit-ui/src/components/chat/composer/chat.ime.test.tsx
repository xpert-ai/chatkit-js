import {
  act,
  cleanup,
  fireEvent,
  screen,
  waitFor,
} from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  getComposerSelectionOffset,
  setComposerSelectionOffset,
} from '../../../lib/composer-parts';
import { mocks, renderChat, setupChatTest } from '../testing/chat-fixture';

const restoreSpies: Array<() => void> = [];

function controlAnimationFrames() {
  let id = 0;
  const callbacks = new Map<number, FrameRequestCallback>();
  const request = vi
    .spyOn(window, 'requestAnimationFrame')
    .mockImplementation((callback) => {
      callbacks.set(++id, callback);
      return id;
    });
  const cancel = vi
    .spyOn(window, 'cancelAnimationFrame')
    .mockImplementation((frame) => {
      callbacks.delete(frame);
    });
  restoreSpies.push(
    () => request.mockRestore(),
    () => cancel.mockRestore(),
  );
  return () => {
    const pending = [...callbacks.values()];
    callbacks.clear();
    act(() => pending.forEach((callback) => callback(performance.now())));
  };
}

function clickEmptySpace() {
  const body = screen
    .getByRole('textbox')
    .closest('[data-slot="composer-body"]');
  if (!body) throw new Error('Missing composer body');
  fireEvent.click(body);
}

// jsdom does not edit contenteditable or maintain its native IME selection.
function browserText(input: HTMLElement, text: string) {
  input.textContent = text;
  setComposerSelectionOffset(input, text.length);
}

describe('Chat composer IME selection', () => {
  setupChatTest();
  afterEach(() => {
    cleanup();
    restoreSpies.splice(0).forEach((restore) => restore());
  });

  it.each(['during composition', 'after composition'])(
    'does not apply an empty-input focus request %s when entering the first Chinese character',
    async (flushAt) => {
      renderChat();
      await act(async () => {});
      const input = screen.getByRole('textbox');
      const send = screen.getByRole('button', { name: 'send' });
      const flushFrame = controlAnimationFrames();
      clickEmptySpace();

      fireEvent.compositionStart(input);
      browserText(input, 'n');
      fireEvent.input(input, {
        data: 'n',
        inputType: 'insertCompositionText',
        isComposing: true,
      });
      if (flushAt === 'during composition') flushFrame();
      expect(getComposerSelectionOffset(input)).toBe(1);
      expect(screen.getByRole('textbox')).toBe(input);
      expect(send).toBeDisabled();

      browserText(input, 'ni');
      fireEvent.input(input, {
        data: 'ni',
        inputType: 'insertCompositionText',
        isComposing: true,
      });
      expect(
        fireEvent.keyDown(input, {
          key: 'Enter',
          isComposing: true,
          keyCode: 229,
        }),
      ).toBe(true);
      expect(mocks.stream.submit).not.toHaveBeenCalled();

      browserText(input, '你');
      fireEvent.compositionEnd(input, { data: '你' });
      fireEvent.input(input, {
        data: '你',
        inputType: 'insertText',
        isComposing: false,
      });
      flushFrame();
      expect(screen.getByRole('textbox')).toBe(input);
      expect(input).toHaveTextContent('你');
      expect(getComposerSelectionOffset(input)).toBe(1);
      await waitFor(() => expect(send).not.toBeDisabled());
      fireEvent.click(send);
      await waitFor(() => expect(mocks.stream.submit).toHaveBeenCalledOnce());
      expect(mocks.stream.submit.mock.calls[0][0].input).toEqual({
        input: '你',
      });
    },
  );

  it('ignores new focus requests while the first character is composing', async () => {
    renderChat();
    await act(async () => {});
    const input = screen.getByRole('textbox');
    const flushFrame = controlAnimationFrames();
    fireEvent.compositionStart(input);
    browserText(input, 'n');
    fireEvent.input(input, {
      isComposing: true,
      inputType: 'insertCompositionText',
    });
    clickEmptySpace();
    flushFrame();
    expect(getComposerSelectionOffset(input)).toBe(1);
    expect(screen.getByRole('textbox')).toBe(input);
    expect(screen.getByRole('button', { name: 'send' })).toBeDisabled();
  });

  it('honors native composing input even before a compositionstart handler ran', async () => {
    renderChat();
    await act(async () => {});
    const input = screen.getByRole('textbox');
    const flushFrame = controlAnimationFrames();
    clickEmptySpace();
    browserText(input, 'n');
    fireEvent.input(input, {
      data: 'n',
      inputType: 'insertCompositionText',
      isComposing: true,
    });
    flushFrame();
    expect(getComposerSelectionOffset(input)).toBe(1);
    expect(screen.getByRole('button', { name: 'send' })).toBeDisabled();

    browserText(input, '你');
    fireEvent.compositionEnd(input, { data: '你' });
    await waitFor(() =>
      expect(screen.getByRole('button', { name: 'send' })).not.toBeDisabled(),
    );
    expect(getComposerSelectionOffset(input)).toBe(1);
  });

  it('leaves the browser selection untouched when synchronizing ordinary input', async () => {
    renderChat();
    await act(async () => {});
    const input = screen.getByRole('textbox');
    browserText(input, 'hello');
    setComposerSelectionOffset(input, 2);
    const selection = window.getSelection();
    if (!selection) throw new Error('Missing browser selection');
    const reset = vi.spyOn(selection, 'removeAllRanges');
    restoreSpies.push(() => reset.mockRestore());
    fireEvent.input(input, { inputType: 'insertText', isComposing: false });
    expect(reset).not.toHaveBeenCalled();
    expect(getComposerSelectionOffset(input)).toBe(2);
    expect(screen.getByRole('button', { name: 'send' })).not.toBeDisabled();
  });

  it('does not submit on the IME confirmation key reported with keyCode 229', async () => {
    renderChat();
    await act(async () => {});
    const input = screen.getByRole('textbox');
    fireEvent.compositionStart(input);
    browserText(input, '你');
    fireEvent.compositionEnd(input, { data: '你' });
    expect(
      fireEvent.keyDown(input, {
        key: 'Enter',
        keyCode: 229,
        isComposing: false,
      }),
    ).toBe(true);
    expect(mocks.stream.submit).not.toHaveBeenCalled();
    expect(input).toHaveTextContent('你');
  });
});
