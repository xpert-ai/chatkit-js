import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
} from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createPortal } from 'react-dom';
import { Client } from '@xpert-ai/xpert-sdk';
import { ThemeProvider } from '../../providers/Theme';
import { initI18n } from '../../i18n';
import { useWorkbenchPanelHost } from '../useWorkbenchPanelHost';
import {
  WorkbenchChatProvider,
  usePublishWorkbenchChat,
  type WorkbenchChatMetadata,
} from './context';
import { FloatingChat } from './FloatingChat';

const observers = new Set<() => void>();
const openChat = vi.fn();
const newSideChat = vi.fn();
let conversationMenu: WorkbenchChatMetadata['conversationMenu'];
let activity: Partial<WorkbenchChatMetadata> = {};
function Content() {
  usePublishWorkbenchChat({
    title: 'Review bid',
    running: false,
    ...activity,
    conversationMenu,
  });
  return <input role="textbox" aria-label="Draft" defaultValue="Keep draft" />;
}
function Surface() {
  const host = useWorkbenchPanelHost();
  return (
    <>
      <button>Business page</button>
      <FloatingChat
        active
        host={host.attach}
        onOpenChat={openChat}
        onNewSideChat={newSideChat}
      />
      {host.container && createPortal(<Content />, host.container)}
    </>
  );
}
function Tree({ inSheet = false }: { inSheet?: boolean }) {
  return (
    <ThemeProvider>
      <WorkbenchChatProvider scope="test" floating>
        <div role={inSheet ? 'dialog' : undefined}>
          <Surface />
        </div>
      </WorkbenchChatProvider>
    </ThemeProvider>
  );
}
function setup(inSheet = false) {
  const result = render(<Tree inSheet={inSheet} />);
  const bounds = result.container.querySelector<HTMLElement>(
    '.chatkit-floating-chat-layer',
  );
  const surface = result.container.querySelector<HTMLElement>(
    '.chatkit-floating-chat-surface',
  );
  const header = result.container.querySelector<HTMLElement>(
    '.chatkit-floating-chat-header',
  );
  if (!bounds || !surface || !header) throw new Error('Missing floating chat');
  const area = { width: 1200, height: 800 };
  Object.defineProperties(bounds, {
    clientWidth: { get: () => area.width },
    clientHeight: { get: () => area.height },
    getBoundingClientRect: { value: () => ({ left: 0, top: 0, ...area }) },
  });
  const width = () =>
    Math.min(parseFloat(surface.style.width.slice(4)), area.width - 32);
  const height = () =>
    bounds.dataset.floatingChatMode === 'expanded'
      ? area.height * 0.8
      : header.hidden
        ? 80
        : 128;
  Object.defineProperties(surface, {
    offsetWidth: { get: width },
    offsetHeight: { get: height },
    getBoundingClientRect: {
      value: () => ({
        left: parseFloat(surface.style.left) || 0,
        top:
          surface.style.top === 'auto'
            ? area.height - parseFloat(surface.style.bottom) - height()
            : parseFloat(surface.style.top) || 0,
        width: width(),
        height: height(),
      }),
    },
  });
  for (const element of [
    header,
    ...surface.querySelectorAll('.chatkit-floating-chat-resize'),
  ]) {
    Object.assign(element, {
      setPointerCapture: vi.fn(),
      hasPointerCapture: () => true,
      releasePointerCapture: vi.fn(),
    });
  }
  const measure = () =>
    act(() => {
      observers.forEach((callback) => callback());
    });
  const focus = () => {
    act(() => screen.getByLabelText('Draft').focus());
    measure();
  };
  measure();
  return { ...result, bounds, surface, header, area, measure, focus };
}
function drag(element: Element, dx: number, dy: number) {
  fireEvent.pointerDown(element, {
    button: 0,
    pointerId: 1,
    clientX: 0,
    clientY: 0,
  });
  fireEvent.pointerMove(element, { pointerId: 1, clientX: dx, clientY: dy });
  fireEvent.pointerUp(element, { pointerId: 1 });
  fireEvent.click(element, { detail: 1 });
}

beforeEach(() => {
  void initI18n().changeLanguage('en-US');
  openChat.mockReset();
  newSideChat.mockReset();
  observers.clear();
  conversationMenu = undefined;
  activity = {};
  vi.stubGlobal(
    'PointerEvent',
    class extends MouseEvent {
      pointerId: number;
      constructor(type: string, init: PointerEventInit = {}) {
        super(type, init);
        this.pointerId = init.pointerId ?? 1;
      }
    },
  );
  vi.stubGlobal(
    'ResizeObserver',
    class {
      callback: () => void;
      constructor(callback: () => void) {
        this.callback = callback;
        observers.add(callback);
      }
      observe() {}
      disconnect() {
        observers.delete(this.callback);
      }
    },
  );
});
afterEach(async () => {
  await act(async () => undefined);
  vi.unstubAllGlobals();
});

describe('FloatingChat interactions', () => {
  it('dismisses each completed reply once and acknowledges it when opening messages', async () => {
    activity = { completion: { id: 'run-1', summary: 'Ready for review' } };
    const { bounds, rerender, focus } = setup();
    expect(
      screen.getByRole('status', { name: 'Conversation completed' }),
    ).toHaveTextContent('Ready for review');
    fireEvent.click(
      screen.getByRole('button', { name: 'Dismiss completion notification' }),
    );
    await waitFor(() =>
      expect(screen.queryByTestId('floating-chat-completion')).toBeNull(),
    );
    rerender(<Tree />);
    await waitFor(() =>
      expect(screen.queryByTestId('floating-chat-completion')).toBeNull(),
    );
    activity = { completion: { id: 'run-2', summary: 'Second reply' } };
    rerender(<Tree />);
    fireEvent.click(
      screen.getByRole('button', { name: 'View completed reply: Review bid' }),
    );
    expect(bounds).toHaveAttribute('data-floating-chat-mode', 'expanded');
    await waitFor(() =>
      expect(screen.queryByTestId('floating-chat-completion')).toBeNull(),
    );
    fireEvent.keyDown(screen.getByLabelText('Draft'), { key: 'Escape' });
    await waitFor(() =>
      expect(screen.queryByTestId('floating-chat-completion')).toBeNull(),
    );
    focus();
    activity = { completion: { id: 'run-3', summary: 'Already visible' } };
    rerender(<Tree />);
    fireEvent.keyDown(screen.getByLabelText('Draft'), { key: 'Escape' });
    await waitFor(() =>
      expect(screen.queryByTestId('floating-chat-completion')).toBeNull(),
    );
  });
  it('collapses on outside focus within the containing narrow Workbench Sheet', () => {
    const { bounds, focus } = setup(true);
    focus();
    expect(bounds).toHaveAttribute('data-floating-chat-mode', 'expanded');
    act(() => screen.getByText('Business page').focus());
    expect(bounds).toHaveAttribute('data-floating-chat-mode', 'compact');
  });
  it('publishes live conversation actions without remounting the draft or toggling the card', async () => {
    const client = new Client({ apiUrl: 'https://example.invalid' });
    vi.spyOn(client.conversations, 'get').mockResolvedValue({
      id: 'record',
      threadId: 'thread',
      title: 'Review bid',
      projectId: 'project',
    });
    vi.spyOn(client.conversations, 'searchMessages').mockResolvedValue({
      items: [],
      total: 0,
    });
    const rename = vi.fn().mockResolvedValue(undefined);
    conversationMenu = {
      context: {
        client,
        scopeKey: 'test',
        ready: true,
        running: false,
        activeConversationId: 'record',
        activeThreadId: 'thread',
        branchEnabled: true,
        rename,
        delete: vi.fn(),
        navigate: vi.fn(),
      },
      target: {
        recordId: 'record',
        id: 'thread',
        title: 'Review bid',
        status: 'idle',
        projectId: 'project',
      },
    };
    const { bounds } = setup();
    const draft = screen.getByLabelText('Draft');
    const trigger = screen.getByLabelText('Conversation menu: Review bid');
    fireEvent.keyDown(trigger, { key: 'Enter' });
    await waitFor(() =>
      expect(
        screen.getByRole('menuitem', { name: 'Rename' }),
      ).not.toHaveAttribute('aria-disabled'),
    );
    fireEvent.click(screen.getByRole('menuitem', { name: 'Rename' }));
    fireEvent.change(
      await screen.findByRole('textbox', { name: 'Conversation title' }),
      { target: { value: 'Updated' } },
    );
    fireEvent.click(screen.getByRole('button', { name: 'Save title' }));
    await waitFor(() =>
      expect(rename).toHaveBeenCalledWith(
        expect.objectContaining({ recordId: 'record', id: 'thread' }),
        'Updated',
      ),
    );
    await waitFor(() => expect(trigger).toHaveFocus());
    expect(bounds).toHaveAttribute('data-floating-chat-mode', 'compact');
    expect(screen.getByLabelText('Draft')).toBe(draft);
    expect(draft).toHaveValue('Keep draft');
  });

  it('expands on editor focus and restores the compact position when leaving the surface', () => {
    const { bounds, surface, header, focus, measure } = setup();
    const input = screen.getByLabelText('Draft');
    const compactLeft = surface.style.left;
    focus();
    expect(bounds).toHaveAttribute('data-floating-chat-mode', 'expanded');
    drag(header, -80, -120);
    const expandedTop = surface.style.top;
    for (let i = 0; i < 2; i++) {
      act(() => screen.getByText('Business page').focus());
      measure();
      expect(bounds).toHaveAttribute('data-floating-chat-mode', 'compact');
      expect(surface.style.left).toBe(compactLeft);
      focus();
      expect(bounds).toHaveAttribute('data-floating-chat-mode', 'expanded');
      expect(surface.style.top).toBe(expandedTop);
      expect(screen.getByLabelText('Draft')).toBe(input);
      expect(input).toHaveValue('Keep draft');
    }
    fireEvent.keyDown(input, { key: 'Escape' });
    expect(bounds).toHaveAttribute('data-floating-chat-mode', 'compact');
    expect(surface).toHaveFocus();
    focus();
    fireEvent.pointerDown(screen.getByText('Business page'));
    expect(bounds).toHaveAttribute('data-floating-chat-mode', 'compact');
  });

  it('keeps compact presentation while using its menu and lets the menu own Escape', async () => {
    const { header, bounds } = setup();
    act(() => header.focus());
    fireEvent.blur(window);
    fireEvent.focus(window);
    fireEvent.keyDown(screen.getByLabelText('Conversation menu: Review bid'), {
      key: 'Enter',
    });
    expect(
      await screen.findByRole('menuitem', { name: 'New side chat' }),
    ).toBeVisible();
    fireEvent.keyDown(screen.getByRole('menuitem', { name: 'New side chat' }), {
      key: 'Escape',
    });
    await waitFor(() =>
      expect(screen.queryByRole('menu')).not.toBeInTheDocument(),
    );
    expect(bounds).toHaveAttribute('data-floating-chat-mode', 'compact');
    act(() => screen.getByText('Business page').focus());
    expect(bounds).toHaveAttribute('data-floating-chat-mode', 'compact');
  });

  it('opens the current conversation or starts a side chat without expanding on menu clicks', async () => {
    const { bounds, header } = setup();
    act(() => header.focus());
    fireEvent.keyDown(screen.getByLabelText('Conversation menu: Review bid'), {
      key: 'Enter',
    });
    fireEvent.click(
      await screen.findByRole('menuitem', { name: 'Open conversation tab' }),
    );
    expect(openChat).toHaveBeenCalledOnce();
    await waitFor(() =>
      expect(screen.queryByRole('menu')).not.toBeInTheDocument(),
    );
    act(() => header.focus());
    fireEvent.keyDown(screen.getByLabelText('Conversation menu: Review bid'), {
      key: 'Enter',
    });
    fireEvent.click(
      await screen.findByRole('menuitem', { name: 'New side chat' }),
    );
    expect(newSideChat).toHaveBeenCalledOnce();
    expect(bounds).toHaveAttribute('data-floating-chat-mode', 'compact');
  });

  it('restores the compact position and width after expanding, dragging, and minimizing', () => {
    const { bounds, surface, header, measure } = setup();
    const input = screen.getByLabelText('Draft');
    drag(header, -80, -120);
    expect(bounds).toHaveAttribute('data-floating-chat-mode', 'compact');
    drag(screen.getByLabelText('Resize conversation from right'), 80, 0);
    const compact = {
      left: surface.style.left,
      top: surface.getBoundingClientRect().top,
      width: surface.style.width,
    };
    expect(compact.width).toContain('720px');
    fireEvent.click(header);
    measure();
    expect(bounds).toHaveAttribute('data-floating-chat-mode', 'expanded');
    drag(header, 150, -100);
    drag(screen.getByLabelText('Resize conversation from left'), -50, 0);
    const expanded = {
      left: surface.style.left,
      top: surface.style.top,
      width: surface.style.width,
    };
    fireEvent.click(screen.getByLabelText('Minimize conversation'));
    expect(bounds).toHaveAttribute('data-floating-chat-mode', 'minimized');
    expect(
      screen.getByLabelText('Restore conversation: Review bid'),
    ).toHaveFocus();
    fireEvent.click(screen.getByLabelText('Restore conversation: Review bid'));
    measure();
    expect(bounds).toHaveAttribute('data-floating-chat-mode', 'expanded');
    expect({
      left: surface.style.left,
      top: surface.style.top,
      width: surface.style.width,
    }).toEqual(expanded);
    expect(input).toHaveFocus();
    act(() => screen.getByText('Business page').focus());
    measure();
    expect(bounds).toHaveAttribute('data-floating-chat-mode', 'compact');
    expect({
      left: surface.style.left,
      top: surface.getBoundingClientRect().top,
      width: surface.style.width,
    }).toEqual(compact);
    expect(screen.getByLabelText('Draft')).toBe(input);
    expect(input).toHaveValue('Keep draft');
  });

  it('resizes from both edges with minimum width and workbench boundaries', () => {
    const { surface, area, focus, measure } = setup();
    focus();
    const right = screen.getByLabelText('Resize conversation from right');
    drag(right, 2000, 0);
    expect(surface.offsetWidth + parseFloat(surface.style.left)).toBe(1184);
    drag(right, -2000, 0);
    expect(surface.offsetWidth).toBe(320);
    const beforeRight = parseFloat(surface.style.left) + surface.offsetWidth;
    fireEvent.keyDown(screen.getByLabelText('Resize conversation from left'), {
      key: 'ArrowLeft',
    });
    expect(surface.offsetWidth).toBe(336);
    expect(parseFloat(surface.style.left) + surface.offsetWidth).toBe(
      beforeRight,
    );
    area.width = 300;
    measure();
    expect(surface.offsetWidth).toBe(268);
    expect(surface.style.left).toBe('16px');
  });
});
