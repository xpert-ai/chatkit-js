import { useLayoutEffect, useRef, useState, type ComponentProps } from 'react';
import { cn } from '../../lib/utils';

type AnimatedDisclosureProps = Omit<ComponentProps<'div'>, 'hidden'> & {
  open: boolean;
  keepMounted?: boolean;
};

/** Retain closing content until its height transition finishes. */
export function AnimatedDisclosure({
  open,
  keepMounted = false,
  children,
  className,
  style,
  ...props
}: AnimatedDisclosureProps) {
  const element = useRef<HTMLDivElement>(null);
  const previousOpen = useRef(open);
  const stop = useRef<(() => void) | null>(null);
  const [retained, setRetained] = useState(open);
  const visible = open || retained;

  useLayoutEffect(() => {
    const node = element.current;
    if (!node || previousOpen.current === open) return;
    previousOpen.current = open;

    // Read the in-flight frame before cancelling, so reversing does not jump.
    const height =
      stop.current || !open ? node.getBoundingClientRect().height : 0;
    const opacity =
      stop.current || !open ? getComputedStyle(node).opacity : '0';
    stop.current?.();
    const motion = window.matchMedia?.('(prefers-reduced-motion: reduce)');
    if (!node.animate || motion?.matches) {
      setRetained(open);
      return;
    }

    setRetained(true);
    node.style.overflow = 'hidden';
    const animation = node.animate(
      [
        { height: `${height}px`, opacity },
        { height: `${open ? node.scrollHeight : 0}px`, opacity: open ? 1 : 0 },
      ],
      { duration: 180, easing: 'cubic-bezier(0.2, 0, 0, 1)', fill: 'both' },
    );
    const cleanup = () => {
      animation.onfinish = null;
      animation.cancel();
      node.style.overflow = style?.overflow ?? '';
      motion?.removeEventListener('change', finish);
      stop.current = null;
    };
    const finish = () => {
      // Keep the closing frame until React commits display:none. Cancelling
      // first restores natural height and shifts every following message.
      if (open) cleanup();
      setRetained(open);
    };
    animation.onfinish = finish;
    motion?.addEventListener('change', finish);
    stop.current = cleanup;
  }, [open, style?.overflow]);

  useLayoutEffect(() => {
    if (!visible) stop.current?.();
  }, [visible]);

  useLayoutEffect(() => () => stop.current?.(), []);

  return (
    <div
      {...props}
      ref={element}
      data-slot="animated-disclosure"
      data-state={open ? 'open' : 'closed'}
      hidden={!visible}
      inert={!open}
      aria-hidden={!open}
      className={cn('flow-root min-w-0', className)}
      style={{ ...style, ...(!visible ? { display: 'none' } : {}) }}
    >
      {keepMounted || visible ? children : null}
    </div>
  );
}
