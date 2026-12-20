import { createRef } from 'react';
import { fireEvent, render } from '@testing-library/react';
import { expect, it, vi } from 'vitest';
import { RunWindow } from './RunWindow';

it('bounds the DOM and preserves absolute list positions across scrolling and removals', () => {
  const viewport = createRef<HTMLDivElement>();
  const view = (count: number) => (
    <div ref={viewport}>
      <RunWindow count={count} scrollRef={viewport}>
        {(from, to) =>
          Array.from({ length: to - from }, (_, i) => (
            <button key={from + i}>{from + i}</button>
          ))
        }
      </RunWindow>
    </div>
  );
  const { container, rerender } = render(view(1000));
  const scroll = viewport.current!;
  Object.defineProperty(scroll, 'clientHeight', { value: 600 });
  const list = scroll.firstElementChild!;
  const rect = vi
    .spyOn(Element.prototype, 'getBoundingClientRect')
    .mockImplementation(function (this: Element) {
      const top =
        this === list
          ? -scroll.scrollTop
          : this === scroll
            ? 0
            : Number(this.textContent) * 60;
      return { top } as DOMRect;
    });
  try {
    expect(container.querySelectorAll('button').length).toBeLessThan(40);
    for (const index of [490, 990, 0]) {
      fireEvent.scroll(scroll, { target: { scrollTop: index * 60 } });
      const labels = Array.from(
        container.querySelectorAll('button'),
        (b) => b.textContent,
      );
      expect(labels).toContain(String(index));
      expect(labels).toContain(String(index + 9));
      expect(labels.length).toBeLessThan(40);
    }
    rerender(view(12));
    expect(container.querySelectorAll('button')).toHaveLength(12);
  } finally {
    rect.mockRestore();
  }
});
