import * as React from 'react';

type Viewport = React.RefObject<HTMLDivElement | null>;
const overscan = 6;
const estimate = 60;

/** Both run groups share the transcript's scroll element. Keep its full height for back navigation. */
export function RunWindow({
  scrollRef,
  count,
  children,
}: {
  scrollRef?: Viewport;
  count: number;
  children: (start: number, end: number) => React.ReactNode;
}) {
  const list = React.useRef<HTMLDivElement>(null);
  const [range, setRange] = React.useState({
    start: 0,
    end: 24,
    stride: estimate,
  });
  const enabled = Boolean(scrollRef) && count > 48;
  React.useEffect(() => {
    const viewport = scrollRef?.current;
    const element = list.current;
    if (!enabled || !viewport || !element) return;
    function update() {
      if (!viewport || !element || !viewport.clientHeight) return;
      // Both lines truncate. Measure the actual two-row spacing to follow theme and zoom changes.
      const first = element.firstElementChild;
      const second = first?.nextElementSibling;
      const stride =
        first && second
          ? second.getBoundingClientRect().top -
            first.getBoundingClientRect().top
          : 0;
      if (stride <= 0) return;
      const offset =
        viewport.getBoundingClientRect().top -
        element.getBoundingClientRect().top;
      const start = Math.min(
        count - 2,
        Math.max(0, Math.floor(offset / stride) - overscan),
      );
      const end = Math.min(
        count,
        Math.max(
          start + 2,
          Math.ceil((offset + viewport.clientHeight) / stride) + overscan,
        ),
      );
      setRange((old) =>
        old.start === start && old.end === end && old.stride === stride
          ? old
          : { start, end, stride },
      );
    }
    update();
    viewport.addEventListener('scroll', update, { passive: true });
    const observer =
      typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(update);
    observer?.observe(viewport);
    observer?.observe(element);
    if (element.parentElement?.parentElement)
      observer?.observe(element.parentElement.parentElement);
    return () => {
      viewport.removeEventListener('scroll', update);
      observer?.disconnect();
    };
  }, [count, enabled, scrollRef]);
  const start = enabled ? Math.min(range.start, count - 2) : 0;
  const end = enabled ? Math.min(count, range.end) : count;
  return (
    <div
      ref={list}
      className="space-y-0.5"
      style={
        enabled
          ? {
              paddingTop: start * range.stride,
              paddingBottom: (count - end) * range.stride,
            }
          : undefined
      }
    >
      {children(start, end)}
    </div>
  );
}
