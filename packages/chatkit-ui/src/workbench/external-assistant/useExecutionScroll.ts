import * as React from 'react';
import { isNearBottom } from '../../lib/scroll';

type Position = { top: number; follow: boolean };

/** Keep each transcript's reading position local to the mounted thread. */
export function useExecutionScroll(
  threadId: string | null | undefined,
  selectedId: string | null | undefined,
  active: boolean,
) {
  const positions = React.useRef(new Map<string | null, Position>());
  React.useLayoutEffect(() => {
    positions.current.clear();
  }, [threadId]);
  const key = selectedId ?? null;
  const scrollRef = React.useRef<HTMLDivElement>(null);
  const contentRef = React.useRef<HTMLDivElement>(null);
  const followRef = React.useRef(false);
  const restoring = React.useRef<number | null>(null);

  React.useLayoutEffect(() => {
    if (!active) return;
    const element = scrollRef.current;
    if (!element) return;
    const saved = positions.current.get(key);
    followRef.current = saved?.follow ?? key !== null;
    restoring.current = saved?.top ?? 0;
    function restore() {
      if (!element) return;
      if (followRef.current) {
        restoring.current = null;
        element.scrollTop = element.scrollHeight;
      } else if (restoring.current !== null) {
        // The initial transcript can still be loading or paginating.
        element.scrollTop = restoring.current;
        if (element.scrollTop >= restoring.current - 1)
          restoring.current = null;
      }
    }
    restore();
    const observer =
      typeof ResizeObserver === 'undefined'
        ? null
        : new ResizeObserver(restore);
    if (contentRef.current) observer?.observe(contentRef.current);
    const interrupt = () => {
      restoring.current = null;
    };
    element.addEventListener('wheel', interrupt);
    element.addEventListener('touchstart', interrupt);
    return () => {
      observer?.disconnect();
      element.removeEventListener('wheel', interrupt);
      element.removeEventListener('touchstart', interrupt);
    };
  }, [active, key, threadId]);
  const onScroll = () => {
    const element = scrollRef.current;
    if (!active || !element || restoring.current !== null) return;
    followRef.current = key !== null && isNearBottom(element);
    positions.current.set(key, {
      top: element.scrollTop,
      follow: followRef.current,
    });
  };
  return { scrollRef, contentRef, followRef, onScroll };
}
