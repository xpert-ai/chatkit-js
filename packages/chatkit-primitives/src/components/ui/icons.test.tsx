import * as React from 'react';
import Tick02Icon from '@hugeicons/core-free-icons/Tick02Icon';
import { cleanup, fireEvent, render } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import * as icons from './icons';

afterEach(cleanup);

describe('rounded UI icons', () => {
  it.each(Object.entries(icons))(
    'renders %s as a real rounded SVG',
    (name, Icon) => {
      const { container } = render(<Icon />);
      const svg = container.querySelector('svg');
      expect(svg).toHaveAttribute('data-icon-provider', 'hugeicons');
      expect(svg).toHaveAttribute('data-icon-name', name);
      expect(svg).toHaveAttribute('viewBox', '0 0 24 24');
      expect(svg).toHaveAttribute('width', '24');
      expect(svg).toHaveAttribute('height', '24');
      expect(svg).toHaveAttribute('fill', 'none');
      expect(svg).toHaveAttribute('stroke', 'currentColor');
      expect(svg).toHaveAttribute('stroke-width', '1.5');
      expect(svg).toHaveAttribute('aria-hidden', 'true');
      expect(svg?.children.length).toBeGreaterThan(0);
      for (const child of svg?.children ?? []) {
        expect(child).toHaveAttribute('stroke-width', '1.5');
      }
      expect(container.querySelector('i, img, .lucide')).toBeNull();
    },
  );

  it('uses the trusted package geometry, not an empty or substituted glyph', () => {
    const { container } = render(<icons.Check />);
    const svg = container.querySelector('svg');
    expect(svg?.children).toHaveLength(Tick02Icon.length);
    expect(svg?.firstElementChild?.tagName).toBe(Tick02Icon[0][0]);
    expect(svg?.firstElementChild?.getAttribute('d')).toBe(Tick02Icon[0][1].d);
  });

  it('forwards refs, events, accessible names, classes, children and size/stroke overrides', () => {
    const ref = React.createRef<SVGSVGElement>();
    const onClick = vi.fn();
    const { container, rerender } = render(
      <icons.Plus
        ref={ref}
        role="img"
        aria-label="Add"
        size={18}
        strokeWidth={2.25}
        className="size-4 text-primary rotate-90"
        data-state="selected"
        onClick={onClick}
      >
        <title>Add item</title>
      </icons.Plus>,
    );
    const svg = container.querySelector('svg');
    expect(ref.current).toBe(svg);
    expect(svg).not.toHaveAttribute('aria-hidden');
    expect(svg).toHaveAttribute('aria-label', 'Add');
    expect(svg).toHaveAttribute('width', '18');
    expect(svg).toHaveAttribute('stroke-width', '2.25');
    expect(svg?.firstElementChild).toHaveAttribute('stroke-width', '2.25');
    expect(svg).toHaveClass('size-4', 'text-primary', 'rotate-90');
    expect(svg).toHaveAttribute('data-state', 'selected');
    expect(svg?.querySelector('title')).toHaveTextContent('Add item');
    fireEvent.click(ref.current!);
    expect(onClick).toHaveBeenCalledOnce();

    rerender(
      <icons.Plus ref={ref} size={48} strokeWidth={2} absoluteStrokeWidth />,
    );
    expect(ref.current).toHaveAttribute('width', '48');
    expect(ref.current).toHaveAttribute('stroke-width', '1');
    expect(ref.current?.firstElementChild).toHaveAttribute('stroke-width', '1');
    expect(container.querySelectorAll('svg')).toHaveLength(1);
    expect(ref.current?.querySelector('title')).toBeNull();
  });

  it('preserves explicit dimensions, color and accessibility overrides', () => {
    const { container } = render(
      <icons.LoaderCircle
        size={24}
        width="1em"
        height="1em"
        color="var(--primary)"
        aria-labelledby="loading-label"
        aria-hidden={false}
        className="animate-spin"
      />,
    );
    const svg = container.querySelector('svg');
    expect(svg).toHaveAttribute('width', '1em');
    expect(svg).toHaveAttribute('height', '1em');
    expect(svg).toHaveAttribute('color', 'var(--primary)');
    expect(svg).toHaveAttribute('aria-labelledby', 'loading-label');
    expect(svg).toHaveAttribute('aria-hidden', 'false');
    expect(svg).toHaveClass('animate-spin');
  });
});
