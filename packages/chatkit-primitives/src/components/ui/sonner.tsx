import type { CSSProperties } from 'react';
import { Toaster as Sonner, type ToasterProps } from 'sonner';
import { useTheme } from '../../theme';
import {
  CheckCircle2,
  CircleX,
  Info,
  LoaderCircle,
  TriangleAlert,
  X,
} from './icons';

/** shadcn/Sonner surface, using the same theme tokens as the surrounding ChatKit. */
export function Toaster({
  style,
  toastOptions,
  icons,
  ...props
}: ToasterProps) {
  const context = useTheme({ optional: true });
  return (
    <Sonner
      theme={context?.isDarkMode ? 'dark' : 'light'}
      className="toaster group"
      icons={{
        success: <CheckCircle2 className="size-4" />,
        info: <Info className="size-4" />,
        warning: <TriangleAlert className="size-4" />,
        error: <CircleX className="size-4" />,
        loading: <LoaderCircle className="size-4 animate-spin" />,
        close: <X className="size-4" />,
        ...icons,
      }}
      style={
        {
          ...context?.style,
          '--normal-bg': 'var(--popover)',
          '--normal-text': 'var(--popover-foreground)',
          '--normal-border': 'var(--border)',
          '--border-radius': 'var(--chat-panel-radius, var(--radius))',
          ...style,
        } as CSSProperties
      }
      toastOptions={{
        ...toastOptions,
        style: {
          fontFamily: 'inherit',
          fontSize: '0.875rem',
          padding: 'calc(1rem * var(--chat-density-scale, 1))',
          gap: 'calc(0.5rem * var(--chat-density-scale, 1))',
          ...toastOptions?.style,
        },
      }}
      {...props}
    />
  );
}
