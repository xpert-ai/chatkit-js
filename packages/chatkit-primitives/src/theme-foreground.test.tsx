import * as React from 'react';
import { createPortal } from 'react-dom';
import { cleanup, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { PrimitiveThemeProvider, useTheme } from './theme';
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from './components/ui/popover';
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from './components/ui/tooltip';

const colors = {
  light: {
    foreground: 'rgb(10, 10, 10)',
    primary: 'rgb(24, 24, 27)',
    primaryForeground: 'rgb(250, 250, 250)',
    popoverForeground: 'rgb(40, 50, 60)',
  },
  dark: {
    foreground: 'rgb(250, 250, 250)',
    primary: 'rgb(228, 228, 231)',
    primaryForeground: 'rgb(24, 24, 27)',
    popoverForeground: 'rgb(200, 210, 220)',
  },
};

let stylesheet: HTMLStyleElement;
beforeEach(() => {
  stylesheet = document.createElement('style');
  // JSDOM needs literal utility colors to exercise the cascade without CSS variable resolution.
  stylesheet.textContent = Object.entries(colors)
    .map(([scheme, palette]) => {
      const prefix = scheme === 'dark' ? '.dark ' : '';
      return `
        ${prefix}.bg-primary { background-color: ${palette.primary}; }
        ${prefix}.text-primary-foreground { color: ${palette.primaryForeground}; }
        ${prefix}.text-popover-foreground { color: ${palette.popoverForeground}; }
      `;
    })
    .join('\n');
  document.head.append(stylesheet);
});
afterEach(() => {
  cleanup();
  stylesheet.remove();
});

function InheritedText() {
  const context = useTheme();
  return context?.portalContainer
    ? createPortal(
        <span data-testid="inherited-text">Surface text</span>,
        context.portalContainer,
      )
    : null;
}

function Surface({
  scheme,
  tooltipStyle,
}: {
  scheme: keyof typeof colors;
  tooltipStyle?: React.CSSProperties;
}) {
  const ref = React.useRef<HTMLDivElement>(null);
  const theme = React.useMemo(
    () => ({
      colorScheme: scheme,
      radius: 'sharp' as const,
      density: 'compact' as const,
    }),
    [scheme],
  );
  const palette = colors[scheme];
  const surfaceStyle = {
    color: palette.foreground,
    fontFamily: 'monospace',
    '--primary': palette.primary,
    '--primary-foreground': palette.primaryForeground,
    '--popover-foreground': palette.popoverForeground,
  };
  return (
    <div ref={ref} style={surfaceStyle}>
      <PrimitiveThemeProvider theme={theme} rootRef={ref}>
        <Tooltip open>
          <TooltipTrigger>Jump to file</TooltipTrigger>
          <TooltipContent data-testid="tooltip" style={tooltipStyle}>
            Jump to file
          </TooltipContent>
        </Tooltip>
        <Popover open>
          <PopoverTrigger>File options</PopoverTrigger>
          <PopoverContent data-testid="popover">File options</PopoverContent>
        </Popover>
        <InheritedText />
      </PrimitiveThemeProvider>
    </div>
  );
}

describe('portal foreground colors', () => {
  it('keeps component foregrounds and inherited text distinct through live theme changes', async () => {
    const view = render(<Surface scheme="light" />);
    const tooltip = screen.getByTestId('tooltip');
    const popover = screen.getByTestId('popover');

    for (const scheme of ['light', 'dark', 'light'] as const) {
      view.rerender(<Surface scheme={scheme} />);
      const palette = colors[scheme];
      await waitFor(() => {
        expect(getComputedStyle(tooltip).color).toBe(palette.primaryForeground);
        expect(getComputedStyle(tooltip).backgroundColor).toBe(palette.primary);
        expect(getComputedStyle(popover).color).toBe(palette.popoverForeground);
        expect(
          getComputedStyle(screen.getByTestId('inherited-text')).color,
        ).toBe(palette.foreground);
        expect(tooltip.style.getPropertyValue('--primary-foreground')).toBe(
          palette.primaryForeground,
        );
      });
      expect(screen.getByTestId('tooltip')).toBe(tooltip);
      expect(screen.getByTestId('popover')).toBe(popover);
      expect(tooltip.style.fontFamily).toBe('monospace');
      expect(tooltip.style.getPropertyValue('--chat-item-radius')).toBe('0px');
      expect(tooltip.style.getPropertyValue('--chat-density-scale')).toBe(
        '0.75',
      );
    }
  });

  it('preserves an explicit caller foreground across theme updates', async () => {
    const tooltipStyle = { color: 'rgb(120, 40, 80)' };
    const view = render(<Surface scheme="light" tooltipStyle={tooltipStyle} />);
    for (const scheme of ['light', 'dark'] as const) {
      view.rerender(<Surface scheme={scheme} tooltipStyle={tooltipStyle} />);
      await waitFor(() => {
        const tooltip = screen.getByTestId('tooltip');
        expect(tooltip.style.getPropertyValue('--primary')).toBe(
          colors[scheme].primary,
        );
        expect(getComputedStyle(tooltip).color).toBe(tooltipStyle.color);
      });
    }
  });
});
