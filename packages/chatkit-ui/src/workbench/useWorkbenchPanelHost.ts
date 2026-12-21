import * as React from 'react';

function captureFocus(element: HTMLElement) {
  const selection = element.isContentEditable
    ? element.ownerDocument.getSelection()
    : null;
  // A live Range follows the removal of its container. Save both endpoints
  // separately so a backwards selection also survives the move.
  if (
    selection?.anchorNode &&
    selection.focusNode &&
    element.contains(selection.anchorNode) &&
    element.contains(selection.focusNode)
  ) {
    const { anchorNode, anchorOffset, focusNode, focusOffset } = selection;
    return {
      element,
      selection: { anchorNode, anchorOffset, focusNode, focusOffset },
    };
  }
  return { element, selection: null };
}

function validPoint(element: HTMLElement, node: Node, offset: number) {
  return (
    element.contains(node) &&
    offset <=
      (node instanceof CharacterData ? node.length : node.childNodes.length)
  );
}

function restoreFocus({ element, selection }: ReturnType<typeof captureFocus>) {
  element.focus({ preventScroll: true });
  if (!selection || element.ownerDocument.activeElement !== element) return;
  const { anchorNode, anchorOffset, focusNode, focusOffset } = selection;
  if (
    validPoint(element, anchorNode, anchorOffset) &&
    validPoint(element, focusNode, focusOffset)
  ) {
    element.ownerDocument
      .getSelection()
      ?.setBaseAndExtent(anchorNode, anchorOffset, focusNode, focusOffset);
  }
}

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
  const focused = React.useRef<ReturnType<typeof captureFocus> | null>(null);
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
        container.contains(previous.element) &&
        host.ownerDocument.activeElement === host.ownerDocument.body &&
        !previous.element.closest('[hidden], [inert]')
      ) {
        restoreFocus(previous);
      }
      return () => {
        // The next chat surface may already have adopted the editor.
        if (container.parentNode !== host) return;
        const active = host.ownerDocument.activeElement;
        focused.current =
          active instanceof HTMLElement && container.contains(active)
            ? captureFocus(active)
            : null;
        container.remove();
      };
    },
    [container],
  );
  return { container, attach };
}
