import { useLayoutEffect, useRef, type RefObject } from 'react';
import type { FloatingChatMode } from './context';

type Options = {
  active: boolean;
  mode: FloatingChatMode;
  surfaceRef: RefObject<HTMLDivElement | null>;
  boundsRef: RefObject<HTMLDivElement | null>;
  launcherRef: RefObject<HTMLButtonElement | null>;
  measure: () => void;
  measureLauncher: () => void;
};

function retainExit(node: HTMLElement) {
  node.dataset.floatingChatExit = '';
  // Tailwind's layered [hidden] !important rule outranks unlayered CSS.
  // Retain only the visual box; React still owns inert/aria-hidden and focus.
  node.style.setProperty('display', 'flex', 'important');
}

/** Animate real geometry: text and controls never stretch during a resize. */
export function useFloatingChatMotion({
  active,
  mode,
  surfaceRef,
  boundsRef,
  launcherRef,
  measure,
  measureLauncher,
}: Options) {
  const previous = useRef<DOMRect | null>(null);
  const previousLauncher = useRef<DOMRect | null>(null);
  const previousMode = useRef(mode);
  const animation = useRef<Animation | null>(null);
  const launcherAnimation = useRef<Animation | null>(null);
  const pending = useRef<number | null>(null);
  const stop = useRef<(() => void) | null>(null);

  useLayoutEffect(() => {
    const surface = surfaceRef.current;
    const bounds = boundsRef.current;
    const launcher = launcherRef.current;
    if (!surface || !bounds || !launcher) return;
    const minimizing = mode === 'minimized';
    const restoring = previousMode.current === 'minimized' && !minimizing;
    // React has already hidden the panel. Restore only its visual layer before
    // sampling an unfinished animation; it stays inert and aria-hidden.
    if (minimizing && animation.current) retainExit(surface);
    const from = animation.current
      ? surface.getBoundingClientRect()
      : restoring
        ? previousLauncher.current
        : previous.current;
    const opacity = animation.current
      ? getComputedStyle(surface).opacity
      : restoring
        ? 0
        : 1;
    const launcherOpacity = launcherAnimation.current
      ? getComputedStyle(launcher).opacity
      : minimizing
        ? 0
        : 1;
    const changed = previousMode.current !== mode;
    previousMode.current = mode;
    stop.current?.();
    const media = window.matchMedia?.('(prefers-reduced-motion: reduce)');
    if (
      !active ||
      !changed ||
      !from?.width ||
      !surface.animate ||
      media?.matches
    ) {
      return;
    }

    // Position/width hooks commit their new anchors in layout effects. Read
    // that settled destination before paint, then interpolate from the last
    // visible frame (including when reversing an unfinished transition).
    if (minimizing) {
      measureLauncher();
      retainExit(surface);
    } else {
      measure();
      if (restoring) retainExit(launcher);
    }
    surface.dataset.floatingChatAnimating = '';
    const dragStart = (event: PointerEvent) => {
      const target = event.target;
      if (!(target instanceof Element)) return;
      if (
        target.closest('.chatkit-floating-chat-resize') ||
        (target.closest('.chatkit-floating-chat-header') &&
          !target.closest('[data-header-control]'))
      )
        finish();
    };
    const cleanup = () => {
      if (pending.current !== null) cancelAnimationFrame(pending.current);
      pending.current = null;
      if (animation.current) {
        animation.current.onfinish = null;
        animation.current.cancel();
      }
      launcherAnimation.current?.cancel();
      launcherAnimation.current = null;
      animation.current = null;
      delete surface.dataset.floatingChatExit;
      delete launcher.dataset.floatingChatExit;
      surface.style.removeProperty('display');
      launcher.style.removeProperty('display');
      delete surface.dataset.floatingChatAnimating;
      media?.removeEventListener('change', finish);
      surface.removeEventListener('pointerdown', dragStart, true);
      stop.current = null;
    };
    const finish = () => {
      cleanup();
      if (minimizing) {
        measureLauncher();
        previousLauncher.current = launcher.getBoundingClientRect();
      } else {
        measure();
        previous.current = surface.getBoundingClientRect();
      }
    };
    // Cancelling for a different mode must not constrain that mode using the
    // previous mode's saved anchor. Only a completed animation measures again.
    stop.current = cleanup;
    media?.addEventListener('change', finish);
    surface.addEventListener('pointerdown', dragStart, true);
    pending.current = requestAnimationFrame(() => {
      pending.current = null;
      const to = (minimizing ? launcher : surface).getBoundingClientRect();
      const origin = bounds.getBoundingClientRect();
      const geometry = (rect: DOMRect) => ({
        width: `${rect.width}px`,
        height: `${rect.height}px`,
        left: `${rect.left - origin.left}px`,
        top: `${rect.top - origin.top}px`,
        bottom: 'auto',
      });
      animation.current = surface.animate(
        [
          { ...geometry(from), opacity },
          { ...geometry(to), opacity: minimizing ? 0 : 1 },
        ],
        {
          duration: 260,
          easing: 'cubic-bezier(0.2, 0.8, 0.2, 1)',
          fill: 'both',
        },
      );
      if (minimizing || restoring) {
        launcherAnimation.current = launcher.animate(
          [{ opacity: launcherOpacity }, { opacity: minimizing ? 1 : 0 }],
          { duration: 200, easing: 'ease-out', fill: 'both' },
        );
      }
      animation.current.onfinish = finish;
    });
  }, [
    active,
    mode,
    surfaceRef,
    boundsRef,
    launcherRef,
    measure,
    measureLauncher,
  ]);

  useLayoutEffect(() => {
    if (!active) return;
    const surface = surfaceRef.current;
    const bounds = boundsRef.current;
    const launcher = launcherRef.current;
    if (!surface || !bounds || !launcher) return;
    const remember = () => {
      if (stop.current) return;
      if (mode === 'minimized')
        previousLauncher.current = launcher.getBoundingClientRect();
      else previous.current = surface.getBoundingClientRect();
    };
    remember();
    if (typeof ResizeObserver === 'undefined') return;
    const observer = new ResizeObserver(remember);
    observer.observe(surface);
    observer.observe(launcher);
    const initialBounds = bounds.getBoundingClientRect();
    const boundsObserver = new ResizeObserver(() => {
      // Resizing the Workbench takes precedence over an in-flight morph.
      const current = bounds.getBoundingClientRect();
      if (
        current.width !== initialBounds.width ||
        current.height !== initialBounds.height
      ) {
        stop.current?.();
        if (mode === 'minimized') measureLauncher();
        else measure();
      }
      remember();
    });
    boundsObserver.observe(bounds);
    return () => {
      observer.disconnect();
      boundsObserver.disconnect();
    };
  }, [
    active,
    mode,
    surfaceRef,
    boundsRef,
    launcherRef,
    measure,
    measureLauncher,
  ]);

  useLayoutEffect(() => {
    // Dragging changes position without resizing, so ResizeObserver alone
    // cannot capture the origin of the next mode transition.
    if (active && mode !== 'minimized' && !stop.current && surfaceRef.current)
      previous.current = surfaceRef.current.getBoundingClientRect();
    if (active && mode === 'minimized' && !stop.current && launcherRef.current)
      previousLauncher.current = launcherRef.current.getBoundingClientRect();
  });

  useLayoutEffect(() => () => stop.current?.(), []);
}
