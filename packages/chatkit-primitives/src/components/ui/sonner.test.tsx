import { act, cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { toast } from 'sonner';
import { Toaster } from './sonner';

afterEach(() => {
  act(() => toast.dismiss());
  cleanup();
});

describe('rounded toast icons', () => {
  it.each([
    ['success', 'CheckCircle2'],
    ['info', 'Info'],
    ['warning', 'TriangleAlert'],
    ['error', 'CircleX'],
    ['loading', 'LoaderCircle'],
  ] as const)('renders the %s state with %s', async (type, name) => {
    render(<Toaster closeButton />);
    act(() => toast[type]('Notification'));
    const text = await screen.findByText('Notification');
    const item = text.closest('[data-sonner-toast]');
    const icon = item?.querySelector(
      '[data-icon] [data-icon-provider="hugeicons"]',
    );
    expect(icon).toHaveAttribute('data-icon-name', name);
    expect(icon).toHaveAttribute('stroke-width', '1.5');
    if (type !== 'loading') {
      expect(item?.querySelector('[data-close-button] svg')).toHaveAttribute(
        'data-icon-name',
        'X',
      );
    }
  });

  it('preserves caller icon overrides while retaining other default glyphs', async () => {
    render(
      <Toaster
        closeButton
        icons={{ success: <span data-testid="custom-icon" /> }}
      />,
    );
    act(() => toast.success('Custom notification'));
    const text = await screen.findByText('Custom notification');
    const item = text.closest('[data-sonner-toast]');
    expect(screen.getByTestId('custom-icon')).toBeInTheDocument();
    expect(item?.querySelector('[data-icon-name="CheckCircle2"]')).toBeNull();
    expect(item?.querySelector('[data-close-button] svg')).toHaveAttribute(
      'data-icon-name',
      'X',
    );
  });
});
