import * as React from 'react';
import { cleanup, render, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { A2UIProvider } from '../../context/A2UIContext';
import { ThemeProvider, defaultTheme } from '../../context/ThemeContext';
import { useA2UI } from '../../hooks/useA2UI';
import { A2UIRenderer } from '../A2UIRenderer';

afterEach(cleanup);

function Surface({ name }: { name: string }) {
  const { processMessages } = useA2UI();
  React.useEffect(() => {
    processMessages([
      {
        dataModelUpdate: {
          surfaceId: 'icons',
          contents: [{ key: 'name', valueString: name }],
        },
      },
      {
        surfaceUpdate: {
          surfaceId: 'icons',
          components: [
            { id: 'icon', component: { Icon: { name: { path: '/name' } } } },
          ],
        },
      },
      { beginRendering: { surfaceId: 'icons', root: 'icon' } },
    ]);
  }, [name, processMessages]);
  return <A2UIRenderer surfaceId="icons" />;
}

function view(name: string) {
  return (
    <ThemeProvider
      theme={{
        ...defaultTheme,
        components: {
          ...defaultTheme.components,
          Icon: {
            container: { 'icon-container': true },
            element: { 'size-5': true, 'text-primary': true },
          },
        },
      }}
    >
      <A2UIProvider>
        <Surface name={name} />
      </A2UIProvider>
    </ThemeProvider>
  );
}

describe('A2UI rounded icons', () => {
  it.each([
    ['accountCircle', 'UserCircle'],
    ['add', 'Plus'],
    ['arrowBack', 'ArrowLeft'],
    ['attachFile', 'Paperclip'],
    ['event', 'CalendarDays'],
    ['favoriteOff', 'HeartOff'],
    ['notificationsOff', 'BellOff'],
    ['photo', 'Image'],
    ['search', 'Search'],
    ['thumbUp', 'ThumbsUp'],
    ['warning', 'AlertTriangle'],
    ['unknown-icon', 'HelpCircle'],
    ['constructor', 'HelpCircle'],
    ['__proto__', 'HelpCircle'],
  ])('renders protocol name %s with %s', async (name, expected) => {
    const { container } = render(view(name));
    await waitFor(() =>
      expect(container.querySelector('svg')).toHaveAttribute(
        'data-icon-name',
        expected,
      ),
    );
    const svg = container.querySelector('svg');
    expect(svg).toHaveAttribute('data-icon-provider', 'hugeicons');
    expect(svg).toHaveAttribute('stroke-width', '1.5');
    expect(svg).toHaveAttribute('stroke', 'currentColor');
    expect(svg?.children.length).toBeGreaterThan(0);
    expect(svg).toHaveClass('size-5', 'text-primary');
    expect(svg?.parentElement).toHaveClass('icon-container');
  });

  it('updates a bound name without stale providers or losing the theme override', async () => {
    const { container, rerender } = render(view('visibility'));
    await waitFor(() =>
      expect(container.querySelector('svg')).toHaveAttribute(
        'data-icon-name',
        'Eye',
      ),
    );
    rerender(view('visibilityOff'));
    await waitFor(() =>
      expect(container.querySelector('svg')).toHaveAttribute(
        'data-icon-name',
        'EyeOff',
      ),
    );
    expect(container.querySelectorAll('svg')).toHaveLength(1);
    expect(container.querySelector('svg')).toHaveClass(
      'size-5',
      'text-primary',
    );
    expect(container.querySelector('i, img, .lucide')).toBeNull();
  });
});
