import { useEffect, useState, type RefObject } from 'react';
import type { FloatingChatMode } from './context';

/** Chat and its menus are portaled, so observe their DOM rather than React ancestry. */
export function useFloatingChatInteraction({
  active,
  mode,
  surfaceRef,
  setMode,
}: {
  active: boolean;
  mode: FloatingChatMode;
  surfaceRef: RefObject<HTMLDivElement | null>;
  setMode?: (mode: FloatingChatMode) => void;
}) {
  const [overlayActive, setOverlayActive] = useState(false);
  useEffect(() => {
    const surface = surfaceRef.current;
    if (!active || mode === 'minimized' || !surface) {
      setOverlayActive(false);
      return;
    }
    const layer = surface.closest('.chatkit-floating-chat-layer') ?? surface;
    const document = surface.ownerDocument;
    let ownsInteraction = layer.contains(document.activeElement);
    const outside = (target: Element) => {
      if (layer.contains(target)) return false;
      // Menu items, submenus and their dialogs live outside the surface.
      const overlay = target.closest(
        '[data-radix-popper-content-wrapper], [role="dialog"], [role="alertdialog"]',
      );
      // A narrow Workbench Sheet contains both the chat and the business page.
      return !overlay || overlay.contains(layer);
    };
    const focus = (event: FocusEvent) => {
      const target = event.target;
      if (!(target instanceof Element)) return;
      if (layer.contains(target)) {
        ownsInteraction = true;
        setOverlayActive(false);
      } else if (!outside(target) && ownsInteraction) {
        // Keep the return-focus target visible while an owned menu/dialog is open.
        setOverlayActive(true);
      } else if (outside(target)) {
        ownsInteraction = false;
        setOverlayActive(false);
      }
      if (surface.contains(target) && target.matches('[role="textbox"]')) {
        setMode?.('expanded');
      } else if (mode === 'expanded' && outside(target)) {
        setMode?.('compact');
      }
    };
    const dismiss = (event: PointerEvent) => {
      if (!(event.target instanceof Element)) return;
      if (layer.contains(event.target)) ownsInteraction = true;
      else if (outside(event.target)) {
        ownsInteraction = false;
        setOverlayActive(false);
        if (mode === 'expanded') setMode?.('compact');
      }
    };
    document.addEventListener('focusin', focus);
    document.addEventListener('pointerdown', dismiss, true);
    return () => {
      document.removeEventListener('focusin', focus);
      document.removeEventListener('pointerdown', dismiss, true);
    };
  }, [active, mode, setMode, surfaceRef]);
  return overlayActive;
}
