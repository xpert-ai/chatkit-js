import { describe, expect, it } from 'vitest';
import { createRemoteTheme, withInitialRemoteTheme } from './remote-theme';

describe('remote initial theme', () => {
  it('keeps the original markup and seeds custom surface colors before the app starts', () => {
    const start = '<!DOCTYPE html><html lang="en"><head>';
    const app = '<script>start()</script></head><body></body></html>';
    const html = withInitialRemoteTheme(start + app, {
      mode: 'dark',
      tokens: {
        colorBackground: '#112233',
        colorForeground: '#fff',
        colorCard: '#223344',
        colorCardForeground: '#eee',
      },
    });
    expect(html.startsWith(start + '<style>')).toBe(true);
    expect(html.endsWith('</style>' + app)).toBe(true);
    expect(html).toContain('--xui-color-background:rgb(17, 34, 51)');
    expect(html).toContain('--xui-color-card:rgb(34, 51, 68)');
  });

  it('does not interpolate markup or extra CSS declarations from theme values', () => {
    const html = withInitialRemoteTheme('<main>View</main>', {
      mode: 'light',
      tokens: {
        colorBackground: '</style><p>unexpected</p>',
        colorCard: 'red;display:none',
      },
    });
    expect(html).not.toContain('unexpected');
    expect(html).not.toContain('display:none');
    expect(html).toContain('<main>View</main>');
  });
});

describe('remote warning color', () => {
  it.each([
    { dark: false, radius: 'sharp' as const, expected: '#b45309' },
    { dark: true, radius: 'round' as const, expected: '#fbbf24' },
  ])(
    'keeps a semantic warning when the host has no token: $dark',
    ({ dark, radius, expected }) => {
      const surface = document.createElement('div');
      surface.style.setProperty('--primary', '#18181b');
      document.body.append(surface);
      try {
        const theme = createRemoteTheme(surface, dark, radius);
        expect(theme.tokens.colorWarning).toBe(expected);
        expect(theme.tokens.colorWarning).not.toBe(theme.tokens.colorPrimary);
      } finally {
        surface.remove();
      }
    },
  );

  it('inherits custom warning colors when the host theme changes', () => {
    const surface = document.createElement('div');
    document.body.append(surface);
    try {
      surface.style.setProperty('--warning', '#8a5800');
      expect(
        createRemoteTheme(surface, false, 'soft').tokens.colorWarning,
      ).toBe('#8a5800');
      surface.style.setProperty('--warning', '#ffd060');
      expect(
        createRemoteTheme(surface, true, 'round').tokens.colorWarning,
      ).toBe('#ffd060');
    } finally {
      surface.remove();
    }
  });
});
