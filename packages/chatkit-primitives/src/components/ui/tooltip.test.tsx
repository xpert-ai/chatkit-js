import * as React from 'react';
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { PrimitiveThemeProvider } from '../../theme';
import { Tooltip, TooltipContent, TooltipTrigger } from './tooltip';

afterEach(cleanup);

function ThemedTooltip({
  dark = false,
  style,
}: {
  dark?: boolean;
  style?: React.CSSProperties;
}) {
  const rootRef = React.useRef<HTMLDivElement>(null);
  const theme = React.useMemo(
    () =>
      ({
        colorScheme: dark ? 'dark' : 'light',
        radius: dark ? 'round' : 'sharp',
        density: dark ? 'spacious' : 'compact',
      }) as const,
    [dark],
  );
  return (
    <div
      ref={rootRef}
      style={
        {
          color: dark ? 'white' : 'black',
          '--primary': dark ? '#fbbf24' : '#be123c',
          '--primary-foreground': dark ? '#111111' : '#ffffff',
        } as React.CSSProperties
      }
    >
      {/* jsdom does not resolve CSS variables; exercise the color cascade. */}
      <style>{`
        .text-primary-foreground { color: rgb(255, 255, 255); }
        .dark .text-primary-foreground { color: rgb(17, 17, 17); }
      `}</style>
      <PrimitiveThemeProvider rootRef={rootRef} theme={theme}>
        <Tooltip open>
          <TooltipTrigger>Context window</TooltipTrigger>
          <TooltipContent data-testid="context-tooltip" style={style}>
            <div>Model: qwen3.6-plus</div>
            <div>30.8k / 1,000k tokens used</div>
          </TooltipContent>
        </Tooltip>
      </PrimitiveThemeProvider>
    </div>
  );
}

describe('tooltip theme colors', () => {
  it('uses the tooltip foreground instead of the body color and updates while open', () => {
    const { container, rerender } = render(<ThemedTooltip />);
    const tooltip = screen.getByTestId('context-tooltip');
    expect(container).not.toContainElement(tooltip);
    expect(getComputedStyle(tooltip).color).toBe('rgb(255, 255, 255)');
    expect(tooltip.style.getPropertyValue('--primary')).toBe('#be123c');
    expect(tooltip.style.getPropertyValue('--primary-foreground')).toBe(
      '#ffffff',
    );
    expect(tooltip.style.getPropertyValue('--chat-item-radius')).toBe('0px');
    expect(tooltip.style.getPropertyValue('--chat-density-scale')).toBe('0.75');

    rerender(<ThemedTooltip dark />);
    expect(screen.getByTestId('context-tooltip')).toBe(tooltip);
    expect(getComputedStyle(tooltip).color).toBe('rgb(17, 17, 17)');
    expect(tooltip.style.getPropertyValue('--primary')).toBe('#fbbf24');
    expect(tooltip.style.getPropertyValue('--primary-foreground')).toBe(
      '#111111',
    );
    expect(tooltip.style.getPropertyValue('--chat-item-radius')).toBe(
      'var(--radius, 0.625rem)',
    );
    expect(tooltip.style.getPropertyValue('--chat-density-scale')).toBe('1.25');
  });

  it('preserves an explicit caller color override', () => {
    render(<ThemedTooltip style={{ color: 'rgb(12, 34, 56)' }} />);
    expect(getComputedStyle(screen.getByTestId('context-tooltip')).color).toBe(
      'rgb(12, 34, 56)',
    );
  });
});
