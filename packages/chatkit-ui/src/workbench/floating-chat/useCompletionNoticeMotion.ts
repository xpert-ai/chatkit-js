import { useEffect, useLayoutEffect, useRef } from 'react';
import { usePresence } from 'framer-motion';

/** Keep the departing card mounted but non-interactive until its fade ends. */
export function useCompletionNoticeMotion() {
  const ref = useRef<HTMLDivElement>(null);
  const [present, remove] = usePresence();
  const stop = useRef<(() => void) | null>(null);
  const immediate = useRef(false);
  useLayoutEffect(() => {
    const node = ref.current;
    if (!node) return;
    const current = getComputedStyle(node);
    const from = stop.current
      ? { opacity: current.opacity, transform: current.transform }
      : {
          opacity: present ? 0 : 1,
          transform: `translateY(${present ? 8 : 0}px)`,
        };
    stop.current?.();
    const media = window.matchMedia?.('(prefers-reduced-motion: reduce)');
    immediate.current = !node.animate || !!media?.matches;
    if (immediate.current) return;
    const animation = node.animate(
      [
        from,
        {
          opacity: present ? 1 : 0,
          transform: `translateY(${present ? 0 : 6}px)`,
        },
      ],
      { duration: 180, easing: 'ease-out', fill: 'both' },
    );
    const cleanup = () => {
      animation.onfinish = null;
      animation.cancel();
      media?.removeEventListener('change', finish);
      stop.current = null;
    };
    const finish = () => {
      if (present) cleanup();
      else remove?.();
    };
    animation.onfinish = finish;
    media?.addEventListener('change', finish);
    stop.current = cleanup;
  }, [present, remove]);
  useEffect(() => {
    // Presence bookkeeping commits in layout effects. A synchronous removal
    // there can be lost when motion is disabled or unavailable (e.g. jsdom).
    if (immediate.current && !present) remove?.();
  }, [present, remove]);
  useLayoutEffect(() => () => stop.current?.(), []);
  return { ref, present };
}
