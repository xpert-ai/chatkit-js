import * as React from 'react';

/**
 * Move the chat editor between the split, floating surface and chat tab.
 * Never move the View panel this way: detaching a live iframe reloads it.
 */
export function useWorkbenchPanelHost() {
  const [container] = React.useState(() => {
    if (typeof document === 'undefined') return null;
    const element = document.createElement('div');
    element.className = 'contents';
    return element;
  });
  const focused = React.useRef<HTMLElement | null>(null);
  const attach = React.useCallback(
    (host: HTMLDivElement | null) => {
      if (!container || !host) return;
      host.appendChild(container);
      // Reparenting the chat portal during layout restoration blurs its editor.
      // Restore only focus lost to the document, never a new focus choice.
      const previous = focused.current;
      focused.current = null;
      if (
        previous &&
        container.contains(previous) &&
        host.ownerDocument.activeElement === host.ownerDocument.body &&
        !previous.closest('[hidden], [inert]')
      ) {
        previous.focus({ preventScroll: true });
      }
      return () => {
        // The next chat surface may already have adopted the editor.
        if (container.parentNode !== host) return;
        const active = host.ownerDocument.activeElement;
        focused.current =
          active instanceof HTMLElement && container.contains(active)
            ? active
            : null;
        container.remove();
      };
    },
    [container],
  );
  return { container, attach };
}
