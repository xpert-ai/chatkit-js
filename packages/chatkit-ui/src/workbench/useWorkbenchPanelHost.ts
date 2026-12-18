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
  const attach = React.useCallback(
    (host: HTMLDivElement | null) => {
      if (!container || !host) return;
      host.appendChild(container);
      return () => {
        // The next chat surface may already have adopted the editor.
        if (container.parentNode === host) container.remove();
      };
    },
    [container],
  );
  return { container, attach };
}
